import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { clean } from './clean.js'
import { addBox, setKeep, setRole } from './edit.js'
import { finish } from './measure.js'
import { pixelCanvas } from './testing.js'

const W = 800, H = 480, NAME = [100, 100, 300, 140], ICON = [100, 200, 150, 250], CODE = [500, 200, 700, 400]
const INK = [15, 30, 50], PAPER = [235, 240, 245]
let side
const thing = ([x0, y0, x1, y1], role, more) => ({ x0, y0, x1, y1, kind: 'art', text: '', role, keep: !role, ...more })
// the colour in the middle of a box on the clean design
const middle = ([x0, y0, x1, y1]) => {
  clean(side)
  return [...side.clean.getContext().getImageData((x0 + x1) / 2, (y0 + y1) / 2, 1, 1).data].slice(0, 3)
}

beforeAll(() => vi.stubGlobal('document', { createElement: () => pixelCanvas() }))
beforeEach(() => {
  const base = pixelCanvas(W, H), ctx = base.getContext()
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = INK
  for (const [x0, y0, x1, y1] of [NAME, ICON, CODE]) ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
  side = { key: 'front', base, items: [thing(NAME, 'name', { kind: 'text', text: 'Mona' }), thing(ICON, '')], qr: { x: 1, y: 1 }, hasQr: false }
  side.items.forEach((i) => finish(side, i, 'x'))
})

it('removes what is replaced and keeps what is kept', () => {
  const [name, icon] = side.items
  expect([middle(NAME), middle(ICON), middle(CODE)]).toEqual([PAPER, INK, INK])
  setKeep(side, name, true)
  expect(middle(NAME)).toEqual(INK)
  setKeep(side, name, false)
  expect([name.role, middle(NAME)]).toEqual(['name', PAPER])
  // an object without a role is removed when it is not kept
  setKeep(side, icon, false)
  expect([icon.role, middle(ICON)]).toEqual(['erase', PAPER])
})

it('adds a missed box from any corner, and puts the QR code where the user says it is', () => {
  expect(addBox(side, { x: CODE[2], y: CODE[3] }, { x: CODE[0], y: CODE[1] }, 'x')).toBe(true)
  const box = side.items.at(-1)
  expect(box).toMatchObject({ x0: 500, y0: 200, x1: 700, y1: 400, role: 'erase', keep: false })
  expect(middle(CODE)).toEqual(PAPER)
  setRole(side, box, 'qr')
  expect([side.qr, side.hasQr]).toEqual([{ x: 600, y: 300 }, true])
})

it('ignores a click and keeps a box inside the card', () => {
  expect(addBox(side, { x: 50, y: 50 }, { x: 60, y: 52 }, 'x')).toBe(false)
  expect(side.items).toHaveLength(2)
  expect(addBox(side, { x: 700, y: 400 }, { x: 2000, y: -90 }, 'x')).toBe(true)
  expect(side.items.at(-1)).toMatchObject({ x0: 700, y0: 0, x1: W, y1: 400 })
})

it('joins a company to the logo beside it, unless the user keeps it', () => {
  const [, icon] = side.items, company = thing([160, 200, 260, 250], 'company', { keep: true })
  side.items.push(company)
  icon.keep = false
  setRole(side, icon, 'logo')
  expect(side.items).toContain(company)
  company.keep = false
  setRole(side, icon, 'logo')
  expect(side.items).not.toContain(company)
  expect(icon).toMatchObject({ role: 'logo', x0: 100, x1: 260 })
})
