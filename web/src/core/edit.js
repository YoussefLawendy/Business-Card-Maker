import { joinLogo } from './analyse.js'
import { role } from './card.js'
import { guessRole } from './guess.js'
import { layout } from './layout.js'
import { finish } from './measure.js'

// What the user changes in step 2. The clean design is not made here, as it takes a moment: call clean(side) afterwards.

function apply(side, it) {
  layout(side)
  if (role(it) === 'qr') {
    side.qr = { x: (it.x0 + it.x1) / 2, y: (it.y0 + it.y1) / 2 }
    side.hasQr = true
  }
}

// keep an object on the design, or let it be replaced
export function setKeep(side, it, keep) {
  it.keep = keep
  if (!keep && !it.role) it.role = guessRole(side, it)
  apply(side, it)
}

export function setRole(side, it, name) {
  it.role = name
  if (name === 'logo') joinLogo(side)
  apply(side, it)
}

// A box drawn over something that was missed, from corner a to corner b. Returns false when it is too small to be meant.
export function addBox(side, a, b, font) {
  const W = side.base.width, H = side.base.height, inX = (x) => Math.min(W, Math.max(0, x)), inY = (y) => Math.min(H, Math.max(0, y))
  const it = {
    x0: inX(Math.min(a.x, b.x)), y0: inY(Math.min(a.y, b.y)), x1: inX(Math.max(a.x, b.x)), y1: inY(Math.max(a.y, b.y)),
    kind: 'text', text: '', role: 'erase', keep: false,
  }
  if (it.x1 - it.x0 <= 30 || it.y1 - it.y0 <= 16) return false
  finish(side, it, font)
  side.items.push(it)
  return true
}
