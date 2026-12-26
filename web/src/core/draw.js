import { SAFE, role } from './card.js'
import { lightDots } from './colours.js'
import { canvas, pen } from './detect.js'
import { place, room } from './layout.js'
import { dissolve, paintQR, qrPlace, showsQr } from './qr.js'
import { weightFor } from './sizes.js'

export function drawSlot(ctx, cx, cy, w, h) {
  ctx.save()
  ctx.fillStyle = 'rgba(255,255,255,.75)'
  ctx.fillRect(cx - w / 2, cy - h / 2, w, h)
  ctx.strokeStyle = '#0a6db0'
  ctx.lineWidth = 4
  ctx.setLineDash([18, 12])
  ctx.strokeRect(cx - w / 2, cy - h / 2, w, h)
  ctx.fillStyle = '#0a6db0'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `700 ${Math.min(56, h * 0.3)}px system-ui`
  ctx.fillText('LOGO POSITION', cx, cy, w * 0.9)
  ctx.restore()
}

// the template with a numbered box around every object, and the box being drawn
export function drawFound(c, side, drag) {
  c.width = side.base.width
  c.height = side.base.height
  const ctx = c.getContext('2d')
  ctx.drawImage(side.base, 0, 0)
  // the picture is shown much smaller than it is: keep the numbers about 13 px high on the screen
  const shrink = c.clientWidth ? c.width / c.clientWidth : 1, size = Math.max(40, Math.round(13 * shrink))
  ctx.lineWidth = Math.max(5, 1.5 * shrink)
  ctx.font = `700 ${size}px system-ui`
  side.items.forEach((it, i) => {
    ctx.strokeStyle = ctx.fillStyle = role(it) ? '#e8590c' : '#6b7785'
    ctx.strokeRect(it.x0 - 6, it.y0 - 6, it.x1 - it.x0 + 12, it.y1 - it.y0 + 12)
    const n = String(i + 1), w = ctx.measureText(n).width
    // at the right edge of the card the number goes on the other side of its box
    ctx.fillText(n, it.x1 + 12 + w > c.width ? Math.max(4, it.x0 - 12 - w) : it.x1 + 12, it.y0 + size * 0.75)
  })
  if (!drag) return
  ctx.strokeStyle = '#e8590c'
  ctx.strokeRect(drag.a.x, drag.a.y, drag.b.x - drag.a.x, drag.b.y - drag.a.y)
}

export function drawClean(c, side) {
  c.width = side.base.width
  c.height = side.base.height
  const ctx = c.getContext('2d')
  ctx.drawImage(side.clean, 0, 0)
  for (const it of side.items) if (it.slot && !it.keep) drawSlot(ctx, (it.x0 + it.x1) / 2, (it.y0 + it.y1) / 2, it.x1 - it.x0, it.y1 - it.y0)
}

// The clean design with the ground under the code. Making it is slow, so it is kept until something it shows changes.
export function groundOf(card, side) {
  const { D } = qrPlace(card, side), { bg, fill, match, wash, shape } = card.qr
  const key = JSON.stringify([D, side.qr.x, side.qr.y, side.panel, lightDots(card.qr), bg, fill, match, wash, shape])
  if (side.ground?.key !== key || side.ground.clean !== side.clean) {
    const c = canvas(side.base.width, side.base.height), ctx = pen(c)
    ctx.drawImage(side.clean, 0, 0)
    dissolve(ctx, card.qr, side.panel, side.qr.x, side.qr.y, D)
    side.ground = { key, clean: side.clean, c }
  }
  return side.ground.c
}

// The code is over a thousand shapes, so it is painted once on a canvas of its own. That canvas keeps the code's place
// between two pixels, so drawing it at a whole pixel gives the same picture as painting the code there.
function drawPainted(ctx, card, side, X, Y, D) {
  const left = Math.floor(X), top = Math.floor(Y), key = JSON.stringify([X - left, Y - top, D, card.qr])
  if (side.painted?.key !== key || side.painted.code !== card.code) {
    const c = canvas(Math.ceil(D) + 1, Math.ceil(D) + 1)
    paintQR(c.getContext('2d'), card.code, card.qr, X - left, Y - top, D)
    side.painted = { key, code: card.code, c }
  }
  ctx.drawImage(side.painted.c, left, top)
}

// One side of the finished card, the same for the screen and for export. guides: the safe margin and empty logo positions;
// selected: the items to outline; code: false leaves the QR code out, as the PDF draws it as vectors; moving: the code is being dragged, so its ground waits.
// Returns the boxes that place gives, to find what the pointer is on.
export function drawCard(c, card, side, { guides = false, code = true, moving = false, selected = [], boxed = '' } = {}) {
  const W = (c.width = side.base.width), H = (c.height = side.base.height), ctx = c.getContext('2d')
  ctx.drawImage(showsQr(card, side) && !moving ? groundOf(card, side) : side.clean, 0, 0)
  const boxes = place(ctx, card, side, guides)
  for (const { it, r, lines, x, y, gap, size } of boxes) {
    if (it === 'qr') {
      if (code) drawPainted(ctx, card, side, r[0], r[1], r[2])
    } else if (!lines) {
      if (card.logo) ctx.drawImage(card.logo, ...r)
      else drawSlot(ctx, it.mx, it.my, r[2], r[3])
    } else {
      ctx.fillStyle = ctx.strokeStyle = it.color
      ctx.textAlign = it.center ? 'center' : it.align || 'left'
      ctx.font = `${weightFor(it)} ${size}px ${card.font}`
      ctx.lineWidth = it.bold || 0
      ctx.lineJoin = 'round'
      lines.forEach((l, i) => {
        ctx.fillText(l, x, y + i * gap)
        if (it.bold) ctx.strokeText(l, x, y + i * gap)
      })
    }
  }
  if (guides) {
    ctx.save()
    ctx.strokeStyle = '#e8590c'
    ctx.lineWidth = 2
    ctx.setLineDash([12, 12])
    ctx.strokeRect(SAFE, SAFE, W - 2 * SAFE, H - 2 * SAFE)
    ctx.setLineDash([])
    // blue on white, to show on any design
    for (const { r: [x, y, w, h] } of boxes.filter((b) => selected.includes(b.it)))
      for (const [colour, wide] of [['#fff', 10], ['#0a6db0', 5]]) {
        ctx.strokeStyle = colour
        ctx.lineWidth = wide
        ctx.strokeRect(x - 10, y - 10, w + 20, h + 20)
      }
    ctx.restore()
  }
  // the box of the field being adjusted, on the screen only
  if (guides && boxed)
    for (const { it, lines, x, r } of boxes)
      if (lines && role(it) === boxed && it.wrap) {
        ctx.save()
        ctx.strokeStyle = '#0a6db0'
        ctx.lineWidth = 3
        ctx.setLineDash([10, 8])
        const width = Math.min(it.wrap, room(side, it))
        ctx.strokeRect(it.center ? x - width / 2 : it.align === 'right' ? x - width : x, r[1], width, r[3])
        ctx.restore()
      }
  return boxes
}

// a close look at the code on the card, on a square canvas
export function drawCode(c, card, side) {
  const ctx = c.getContext('2d'), S = c.width, D = S / 1.5
  ctx.clearRect(0, 0, S, S)
  if (!card.code) return
  const ground = groundOf(card, side), F = qrPlace(card, side).D * 1.5
  ctx.drawImage(ground, side.qr.x - F / 2, side.qr.y - F / 2, F, F, 0, 0, S, S)
  paintQR(ctx, card.code, card.qr, (S - D) / 2, (S - D) / 2, D)
}
