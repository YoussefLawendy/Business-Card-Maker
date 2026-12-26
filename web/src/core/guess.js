// The field a line most likely is, for the menu when the user stops keeping a line the reader gave no role.
import { holds } from './detect.js'
import { iconRole } from './glyph.js'
import { beside, isIcon } from './icons.js'

// The owner's patterns for mobile, email and website. Each must match the whole line, and they win over the model.
const SHAPES = [
  ['email', [/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/]],
  ['phone', [/^(?:\+20|0020|0)?1[0125][0-9]{8}$/, /^\+?[0-9\s\-\(\)]{7,20}$/, /^\+[1-9]\d{6,14}$/]],
  ['web', [/^(https?:\/\/)?(www\.)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/[^\s]*)?$/, /^https?:\/\/(www\.)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/[^\s]*)?$/]],
]

export function roleByShape(text) {
  // the reader can see a mark of the icon in front of the text
  const t = (text ?? '').replace(/^[^\p{L}\p{N}+(]+/u, '').trim()
  return SHAPES.find(([, patterns]) => patterns.some((p) => p.test(t)))?.[0] ?? ''
}

const PATTERNS = [
  ['email', /@/],
  ['web', /(www\.|https?:|\.(com|net|org|io|eg)\b)/i],
  ['phone', /^\D{0,8}(\d[\s().-]*){7,}$/],
  ['address', /\b(street|st\.|road|rd\.|building|floor|settlement|district|square|tower|zone|area|cairo|giza|alexandria|egypt)\b/i],
  ['title', /\b(engineer|developer|designer|manager|coordinator|director|consultant|officer|specialist|analyst|accountant|lead|head|president|founder|ceo|cto|executive|supervisor|representative|assistant|architect|sales|marketing)\b/i],
  ['company', /\b(solutions|systems|company|technologies|ltd|llc|inc|group)\b/i],
]

export function guessRole(side, it) {
  if (it.kind !== 'text') return 'erase'
  const text = (it.text || (side.lines ?? []).filter(({ box: [x, y, w, h] }) => holds(it, { x0: x, y0: y, x1: x + w, y1: y + h })).map((l) => l.text).join(' ')).trim()
  if (text) {
    const shape = roleByShape(text)
    if (shape) return shape
    const found = PATTERNS.find(([, p]) => p.test(text))
    if (found) return found[0]
    if (/^\p{L}[\p{L}'.-]*( ?\p{L}[\p{L}'.-]*){0,3}$/u.test(text)) return side.items.some((o) => o !== it && !o.keep && o.role === 'name') ? 'title' : 'name'
    return 'erase'
  }
  // nothing was read: an icon row of two lines is an address, one line takes its field from the icon; the biggest text without an icon is the name, the one under it the position
  const icons = side.items.filter(isIcon), withIcon = (t) => icons.some((i) => beside(i, t))
  const icon = icons.find((i) => beside(i, it))
  if (icon) return (it.lines ?? 1) > 1 ? 'address' : side.base ? iconRole(side.base, icon) : 'erase'
  const heads = side.items.filter((t) => t.kind === 'text' && !withIcon(t))
  const name = heads.reduce((a, b) => (b.y1 - b.y0 > a.y1 - a.y0 ? b : a), heads[0])
  if (it === name) return 'name'
  const title = heads.filter((t) => t.y0 >= name.y1 - 10).sort((a, b) => a.y0 - b.y0)[0]
  return it === title ? 'title' : 'erase'
}
