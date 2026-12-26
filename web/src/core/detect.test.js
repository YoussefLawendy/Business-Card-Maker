// Finding and cleaning must give the same boxes and the same pixels as legacy/index.html.
import { readFileSync } from 'node:fs'
import qrcode from 'qrcode-generator'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { addSlot, analyse, joinLogo } from './analyse.js'
import { clean, panel } from './clean.js'
import { changed, cover, detect, difference } from './detect.js'
import { matchLines } from './lines.js'
import { pixelCanvas } from './testing.js'

const W = 1200, H = 720
beforeAll(() => vi.stubGlobal('document', { createElement: () => pixelCanvas() }))

const script = readFileSync(new URL('../../../legacy/index.html', import.meta.url), 'utf8').split('<script>')[1].split('</script>')[0]
const el = () => ({ value: '', style: {}, dataset: {}, setAttribute() {}, removeAttribute() {} })
const els = {}
const old = new Function('document', 'window', script + '\nreturn { findObjects, detect, difference, changed, cover, clean, panel, joinLogo, addSlot }')(
  { getElementById: (id) => (els[id] ??= el()), querySelectorAll: () => [], createElement: () => pixelCanvas() }, {})

let seed
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
const int = (a, b) => Math.floor(a + random() * (b - a + 1))

// letters are small shapes in a row, close enough to be read as a line
function word(ctx, x, y, size, n) {
  for (let i = 0; i < n; i++) {
    const w = int(size * 0.4, size * 0.7)
    ctx.fillRect(x, y, w, size)
    x += w + int(4, 7)
  }
  return x
}

function drawCard(n, content) {
  seed = n * 7919
  const c = pixelCanvas(W, H), ctx = c.getContext(), dark = n % 3 === 0, base = dark ? [20, 40, 70] : [235, 240, 245], slope = n % 2 ? 0 : 30
  for (let y = 0; y < H; y += 4) {
    ctx.fillStyle = base.map((v) => v + Math.round((slope * y) / H))
    ctx.fillRect(0, y, W, 4)
  }
  // some cards are printed on grainy paper
  if (n % 3 === 2) {
    const image = ctx.getImageData(0, 0, W, H)
    for (let i = 0; i < image.data.length; i += 4) {
      const g = int(-8, 8)
      for (let j = 0; j < 3; j++) image.data[i + j] += g
    }
    ctx.putImageData(image, 0, 0)
  }
  const ink = dark ? [240, 240, 240] : [15, 30, 50]
  // icons stay on the blank copy
  ctx.fillStyle = [200, 80, 20]
  for (const y of [420, 500]) ctx.fillRect(90, y, 50, 50)
  const spots = { name: [90, int(180, 220)], line1: [160, 428], line2: [160, 508], logo: [int(90, 200), 60], code: [820, 380] }
  if (!content) return c
  ctx.fillStyle = ink
  word(ctx, ...spots.name, int(46, 64), int(8, 12))
  word(ctx, ...spots.line1, 32, int(9, 16))
  word(ctx, ...spots.line2, 32, int(9, 16))
  ctx.fillStyle = [10, 110, 176]
  ctx.fillRect(...spots.logo, 90, 88)
  if (n % 4) {
    ctx.fillStyle = [255, 255, 255]
    ctx.fillRect(spots.code[0] - 20, spots.code[1] - 20, 272, 272)
    const q = qrcode(4, 'L')
    q.addData('BEGIN:VCARD card ' + n)
    q.make()
    ctx.fillStyle = [15, 30, 50]
    for (let i = 0; i < 33; i++) for (let j = 0; j < 33; j++) if (q.isDark(i, j)) ctx.fillRect(spots.code[0] + j * 7, spots.code[1] + i * 7, 7, 7)
  }
  return c
}

const data = (c) => Buffer.from(c.getContext().getImageData(0, 0, c.width, c.height).data)
const samePixels = (a, b) => expect(data(a).equals(data(b))).toBe(true)

describe.each([1, 2, 3, 4, 5, 6])('synthetic card %i', (n) => {
  for (const withBlank of [false, true])
    it(`${withBlank ? 'with' : 'without'} a blank copy matches the legacy page`, () => {
      const image = drawCard(n, true), now = { base: cover(image, W, H) }, before = { base: old.cover(image, W, H) }
      samePixels(now.base, before.base)
      if (withBlank) {
        const blank = drawCard(n, false), a = difference(now.base, blank), b = old.difference(before.base, blank)
        samePixels(a.mask, b.mask)
        expect(a.share).toBe(b.share)
        expect(a.share).toBeGreaterThan(0.01)
        Object.assign(now, { blank, mask: a.mask })
        Object.assign(before, { blank, mask: b.mask })
      }
      now.items = detect(now)
      before.items = old.detect(before)
      expect(now.items).toEqual(before.items)
      expect(now.items.filter((i) => i.kind === 'text').length).toBeGreaterThanOrEqual(3)
      expect(now.items.some((i) => i.role === 'qr')).toBe(n % 4 !== 0)

      for (const side of [now, before])
        side.items.forEach((i, k) => {
          if (withBlank) expect(changed(side.mask, i)).toBe(old.changed(side.mask, i))
          if (!i.role && i.kind === 'text') i.role = k % 3 ? 'name' : 'erase'
          else if (!i.role && i.y1 - i.y0 > 60) i.role = 'logo'
          if (n === 5 && i.role === 'qr') i.round = true
          i.keep = !i.role
        })
      clean(now)
      old.clean(before)
      samePixels(now.clean, before.clean)
      expect(data(now.clean).equals(data(now.base))).toBe(false)
      expect(panel(now.clean, 936, 496)).toBe(old.panel(before.clean, 936, 496))
      addSlot(now)
      old.addSlot(before)
      expect(now.items).toEqual(before.items)
    })
})

const box = (role, x0, y0, x1, y1, more) => ({ role, x0, y0, x1, y1, lh: y1 - y0, kind: 'art', text: '', ...more })

it('joins the company to its logo like the legacy page', () => {
  const items = () => [box('logo', 100, 100, 200, 200), box('company', 220, 120, 500, 160), box('company', 900, 600, 1100, 640), box('name', 100, 210, 300, 260)]
  const now = { items: items() }, before = { items: items() }
  joinLogo(now)
  old.joinLogo(before)
  expect(now).toEqual(before)
  expect(now.items).toHaveLength(3)
})

it('keeps one logo when it is found in two pieces', () => {
  const side = { items: [box('logo', 100, 100, 200, 200), box('logo', 210, 100, 300, 200)] }
  joinLogo(side)
  expect(side.items).toEqual([expect.objectContaining({ role: 'logo', x0: 100, x1: 300 })])
})

const line = (text, role, x, y, w, h = 40, confidence = 0.9) => ({ text, role, box: [x, y, w, h], confidence })
const found = (kind, x0, y0, x1, y1, role = '') => box(role, x0, y0, x1, y1, { kind })

it('joins a name the reader split, and not two fields on one row', () => {
  const read = [line('Adel', 'name', 230, 100, 100, 44, 0.5), line('Mona', 'name', 100, 102, 110), line('+20 100', 'phone', 350, 100, 100)]
  const items = matchLines({}, [], read)
  expect(items.map((i) => [i.role, i.text, i.confidence])).toEqual([['name', 'Mona Adel', 0.5], ['phone', '+20 100', 0.9]])
  expect(items[0]).toMatchObject({ x0: 100, y0: 100, x1: 330, y1: 144, lh: 44 })
})

// what the model service answers for "Esraa Fawky" in bold letters
it('joins a name when the model took one of its words for another field', () => {
  const read = [line('Fawky', 'name', 304, 74, 254, 91, 0.674), line('Esraa', 'company', 72, 84, 221, 68, 0.456), line('Sales Manager', 'title', 70, 194, 216, 31)]
  expect(matchLines({}, [], read).map((i) => [i.role, i.text])).toEqual([['name', 'Esraa Fawky'], ['title', 'Sales Manager']])
  const three = [line('Esraa', 'company', 0, 100, 100, 44, 0.5), line('Mohamed', 'other', 120, 100, 150, 44, 0.4), line('Fawky', 'name', 290, 100, 100, 44, 0.6)]
  expect(matchLines({}, [], three).map((i) => [i.role, i.text])).toEqual([['name', 'Esraa Mohamed Fawky']])
})

it('keeps a sure company, smaller text and text far away out of the name', () => {
  const name = line('Esraa', 'name', 100, 100, 100)
  for (const other of [line('Clouds', 'company', 220, 100, 100), line('Manager', 'title', 220, 110, 100, 20, 0.5), line('Clouds', 'company', 600, 100, 100, 40, 0.5)])
    expect(matchLines({}, [], [name, other])).toHaveLength(2)
})

it('puts the lines over the objects they cover and keeps the rest', () => {
  const code = found('art', 800, 300, 1000, 500, 'qr')
  const objects = [found('art', 40, 95, 90, 145), found('text', 100, 100, 400, 140), found('text', 100, 400, 500, 440), found('art', 100, 500, 300, 640), code]
  const read = [line('mona@example.com', 'email', 98, 98, 304), line('inside the code', 'title', 850, 380, 90), line('Think beyond', 'other', 100, 400, 400)]
  const items = matchLines({}, objects, read)
  expect(items.map((i) => [i.kind, i.role, i.text])).toEqual([
    ['art', '', ''], ['text', 'email', 'mona@example.com'], ['art', 'qr', ''], ['text', '', ''], ['art', 'logo', ''],
  ])
})

it('makes one box of an address on two lines', () => {
  const read = [line('10 Sample Street', 'address', 100, 100, 300), line('Dokki, Cairo', 'address', 100, 150, 220)]
  expect(matchLines({}, [], read)).toEqual([expect.objectContaining({ text: '10 Sample Street Dokki, Cairo', y0: 100, y1: 190, lh: 40 })])
})

it('still finds the shapes when the reader is down, and says so', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { side, note } = await analyse({ key: 'front', img: drawCard(1, true), W, H, font: 'x', read: () => Promise.reject(new Error('down')) })
  expect(note).toMatch(/could not be read/)
  expect(side.items.length).toBeGreaterThan(4)
  expect(side.hasQr).toBe(true)
  expect(quiet).toHaveBeenCalledOnce()
  quiet.mockRestore()
})

// the reader took the right half of a cloud for the letter o, so its box starts in the middle of the drawing
it('takes the whole logo when the company text runs into its drawing', () => {
  const objects = [found('art', 577, 432, 1059, 679), found('art', 1080, 438, 1115, 674), found('text', 576, 704, 1586, 777)]
  const side = { items: matchLines({}, objects, [line('oClouds', 'company', 719, 385, 929, 348), line('Integrated Solutions', 'other', 572, 700, 1020, 76)]) }
  expect(side.items.map((i) => i.text)).toContain('oClouds')
  joinLogo(side)
  expect(side.items).toEqual([expect.objectContaining({ role: 'logo', x0: 576, y0: 385, x1: 1648, y1: 777 })])
})

it('leaves a frame around the company, and a thin line under it, on the design', () => {
  const objects = [found('art', 100, 100, 900, 500), found('art', 280, 335, 800, 345)]
  expect(matchLines({}, objects, [line('Clouds', 'company', 300, 280, 400, 60)]).map((i) => i.role)).toEqual(['company'])
})
