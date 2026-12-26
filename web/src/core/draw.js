import { role } from './card.js'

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
  ctx.lineWidth = 5
  ctx.font = '700 40px system-ui'
  side.items.forEach((it, i) => {
    ctx.strokeStyle = ctx.fillStyle = role(it) ? '#e8590c' : '#6b7785'
    ctx.strokeRect(it.x0 - 6, it.y0 - 6, it.x1 - it.x0 + 12, it.y1 - it.y0 + 12)
    ctx.fillText(i + 1, it.x1 + 12, it.y0 + 30)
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
