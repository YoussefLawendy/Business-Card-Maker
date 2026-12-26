// What stands beside an icon (phone, globe, envelope, pin) is one text, even when the finder saw several pieces of it.
import { grow } from './detect.js'

const w = (b) => b.x1 - b.x0
const h = (b) => b.y1 - b.y0
const overlap = (a, b) => Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)

export const isIcon = (o) =>
  o.kind === 'art' && (!o.role || o.same) && w(o) <= 220 && h(o) >= 40 && h(o) <= 220 && w(o) / h(o) > 0.7 && w(o) / h(o) < 1.4

// text starts just right of the icon and is level with it
export const beside = (icon, t) =>
  t.kind === 'text' && t.x0 >= icon.x1 - 8 && t.x0 - icon.x1 < w(icon) * 1.5 && overlap(icon, t) > Math.min(h(t), h(icon)) * 0.4

export function joinByIcon(items) {
  const icons = items.filter(isIcon), gone = new Set()
  // a line that stands beside an icon of its own is never part of another one's text
  const owner = new Map()
  for (const t of items) {
    const mine = icons.filter((i) => beside(i, t)).sort((a, b) => overlap(b, t) - overlap(a, t))[0]
    if (mine) owner.set(t, mine)
  }
  for (const icon of icons) {
    const own = [...owner].filter(([, i]) => i === icon).map(([t]) => t).sort((a, b) => a.x0 - b.x0 || a.y0 - b.y0)
    if (!own.length) continue
    const main = own[0], lh = Math.max(...own.map(h).filter((v) => v < h(icon)), 1), members = [main]
    const free = (t) => t.kind === 'text' && !members.includes(t) && !gone.has(t) && (!owner.has(t) || owner.get(t) === icon)
    for (let again = true; again; ) {
      again = false
      for (const t of items.filter(free)) {
        const sameRow = members.some((m) => overlap(m, t) > Math.min(h(m), h(t)) * 0.5 && t.x0 - m.x1 < lh * 1.2 && m.x0 - t.x1 < lh * 0.3)
        // the next line of an address: same left edge, close under, and still within reach of the icon
        const nextRow = Math.abs(t.x0 - main.x0) < lh * 0.6 && members.some((m) => t.y0 - m.y1 < lh * 0.6 && m.y0 - t.y1 < lh * 0.6) &&
          Math.abs((t.y0 + t.y1) / 2 - (icon.y0 + icon.y1) / 2) < h(icon) * 1.1 && (!t.role || !main.role || t.role === main.role)
        if (sameRow || nextRow) {
          members.push(t)
          again = true
        }
      }
    }
    if (members.length === 1) continue
    // in reading order: by row, then from the left
    members.sort((a, b) => (Math.abs(a.y0 - b.y0) < lh * 0.5 ? a.x0 - b.x0 : a.y0 - b.y0))
    const rows = members.reduce((n, m, i) => n + (i && m.y0 - members[i - 1].y0 >= lh * 0.5 ? 1 : 0), 1)
    const text = members.map((m) => m.text).filter(Boolean).reduce((all, s) => all + (all && !/^[.@]/.test(s) && !/[.@]$/.test(all) ? ' ' : '') + s, '')
    const role = main.role || members.find((m) => m.role)?.role || ''
    for (const m of members.slice()) if (m !== main) {
      grow(main, m)
      gone.add(m)
    }
    // lh is one line's height, so that the size and the number of lines come out right
    Object.assign(main, { text, role, lh: rows > 1 ? Math.min(lh, (main.y1 - main.y0) / (rows * 1.15)) : lh })
  }
  return items.filter((t) => !gone.has(t))
}
