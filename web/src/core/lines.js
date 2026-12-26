import { changed, grow, holds } from './detect.js'
import { roleByShape } from './guess.js'

const overlap = (a, b) => Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)

// One word of a name says little on its own, so the model can take it for a company or a position. Beside a name, in letters
// of the same size and without being sure, it is part of that name.
const WORDS = /^\p{L}[\p{L}\p{M}'’. -]*$/u
const sameName = (a, b) =>
  (a.role === 'name' ? b.role === 'name' || b.confidence < 0.7 : b.role === 'name' && a.confidence < 0.7) &&
  WORDS.test(a.text) && WORDS.test(b.text) && Math.max(a.lh, b.lh) < Math.min(a.lh, b.lh) * 1.6

// the reader can split a line at a wide space: pieces of one field on one row are one line
function joinRows(lines) {
  const out = []
  for (const l of [...lines].sort((a, b) => a.x0 - b.x0)) {
    const row = out.find((o) => (o.role === l.role || sameName(o, l)) && overlap(o, l) > Math.min(o.lh, l.lh) * 0.5 && l.x0 - o.x1 < Math.max(o.lh, l.lh))
    if (!row) {
      out.push(l)
      continue
    }
    if (row.role !== l.role) row.role = 'name'
    row.text += ' ' + l.text
    row.confidence = Math.min(row.confidence, l.confidence)
    grow(row, l)
    row.lh = row.y1 - row.y0
  }
  // a piece that became a name can take in the one before it
  return out.length < lines.length ? joinRows(out) : out.sort((a, b) => a.y0 - b.y0)
}

// a field written on two lines becomes one box
function merge(lines) {
  for (let i = 0; i < lines.length; i++) {
    const a = lines[i]
    if (a.role !== 'address' && a.role !== 'company') continue
    for (let j = lines.length - 1; j > i; j--) {
      const n = lines[j]
      if (n.role !== a.role || n.y0 - a.y1 > a.lh * 1.5) continue
      a.text = (a.text + ' ' + n.text).trim()
      a.confidence = Math.min(a.confidence, n.confidence)
      grow(a, n)
      lines.splice(j, 1)
    }
  }
}

// Puts the lines from the model service over the objects found on the card: a line with a role replaces the objects
// it covers, everything else stays as found.
export function matchLines(side, found, read) {
  const codes = found.filter((f) => f.role === 'qr')
  const boxes = read.map(({ text, box: [x, y, w, h], role, confidence }) =>
    ({ text, x0: x, y0: y, x1: x + w, y1: y + h, lh: h, kind: 'text', role: roleByShape(text) || (role === 'other' ? '' : role), confidence }))
  const lines = joinRows(boxes).filter((l) => l.role && !codes.some((q) => holds(q, l)) && !(side.mask && changed(side.mask, l) < 0.03))
  merge(lines)
  for (const l of lines)
    for (const r of found) {
      const w = r.x1 - r.x0, h = r.y1 - r.y0
      if (r.kind !== 'art' || h >= 200 || w / h <= 0.85 || w / h >= 1.18) continue
      // an icon read as the first letter of the line
      if (r.x0 < l.x0 + 20 && r.x1 > l.x0 && r.x1 < l.x0 + w * 1.5 && overlap(r, l) > h * 0.4) {
        const text = found.find((f) => f.kind === 'text' && f.x0 >= r.x1 && f.y0 < l.y1 && f.y1 > l.y0)
        if (text) {
          l.x0 = text.x0
          l.text = l.text.replace(/^[^\p{L}\p{N}+]*\S{0,2}[\])|}]\s*/u, '')
        }
      }
    }
  // the second line of an address
  for (const l of lines.filter((l) => l.role === 'address'))
    for (const f of found)
      if (f.kind === 'text' && Math.abs(f.x0 - l.x0) < l.lh * 0.5 && f.y0 > l.y0 + l.lh * 0.6 && f.y0 - l.y1 < l.lh) {
        l.y1 = Math.max(l.y1, f.y1)
        l.x1 = Math.max(l.x1, f.x1)
      }
  const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
  const rest = found.filter((f) => !lines.some((l) => hit(f, l)))
  // company text can run into the drawing of its logo: keep that drawing for joinLogo, and take in the small text it touches.
  // Unlike legacy, which dropped both and left half a logo on the design.
  for (const l of lines.filter((l) => l.role === 'company')) {
    const own = found.filter((f) => !f.role && hit(f, l) && !lines.some((o) => o !== l && hit(f, o)))
    const drawings = own.filter((f) =>
      f.kind === 'art' && !holds(f, l) && f.y1 - f.y0 >= l.lh * 0.5 && Math.max(l.x0 - f.x0, f.x1 - l.x1, l.y0 - f.y0, f.y1 - l.y1) > 20)
    if (!drawings.length) continue
    for (const f of drawings) f.role = 'logo'
    rest.push(...drawings)
    for (const f of own) if (f.kind === 'text') grow(l, f)
  }
  for (const r of rest) {
    const w = r.x1 - r.x0, h = r.y1 - r.y0
    if (!r.role && r.kind === 'art' && h >= 130) r.role = w / h > 0.9 && w / h < 1.1 && h > 300 ? 'qr' : 'logo'
  }
  return [...lines, ...rest].sort((a, b) => a.y0 - b.y0)
}
