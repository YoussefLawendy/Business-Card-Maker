// The new core must behave like legacy/index.html, so its own script runs here beside it on the same random cards.
import { readFileSync } from 'node:fs'
import qrcode from 'qrcode-generator'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { FIELDS, cardSize } from './card.js'
import { drawCard, drawSlot } from './draw.js'
import { choose, weightOf, weights } from './fonts.js'
import { colourWarning, matchColour } from './colours.js'
import { fit, layout, place, setLinked, smallestPt } from './layout.js'
import { finish, remeasure } from './measure.js'
import { finalNote } from './note.js'
import { makePDF } from './pdf.js'
import { dissolve, makeQR, paintQR, qrPlace, updateCode, vcard } from './qr.js'
import { csvRows, phoneFix, toPeople } from './sheet.js'
import { resetSizes, setSize } from './sizes.js'
import { fakeCanvas, fakeContext } from './testing.js'

const script = readFileSync(new URL('../../../legacy/index.html', import.meta.url), 'utf8').split('<script>')[1].split('</script>')[0]
  .replace('const refresh=()=>{', 'const refresh=()=>{return;') // this test has no page to redraw

// a canvas whose ink depends on the weight, size and lines drawn on it, so that weights can be told apart
function inkCanvas() {
  const c = fakeCanvas(1, 1), ctx = c.getContext()
  let drawn = 0
  ctx.fillText = (text, x, y) => (drawn += text.length * 13 + x + y)
  ctx.getImageData = (x, y, w, h) => {
    const [, weight, size] = ctx.font.match(/^(\d+) ([\d.]+)px/), data = new Uint8ClampedArray(w * h * 4)
    data.fill(255, 0, Math.floor(w * h * (((+weight + size * 7 + drawn) % 1000) / 1000)) * 4)
    return { data }
  }
  return c
}

function openLegacy(createElement = inkCanvas) {
  const els = {}, radios = {}
  const el = () => ({ value: '', style: {}, dataset: {}, children: [], classList: { toggle() {} }, setAttribute() {}, removeAttribute() {}, append() {} })
  const document = {
    getElementById: (id) => (els[id] ??= id === 'qr' ? Object.assign(fakeCanvas(160, 160), el()) : el()),
    querySelectorAll: () => [],
    querySelector: (s) => ({ value: radios[s.match(/name=(\w+)/)[1]] }),
    createElement,
  }
  const run = new Function('document', 'window', 'qrcode', script + `
    return { finish, setFont, drawSlot, layout, fit, render, vcard, makeQR, matchColour, dissolve, paintQR, qrPlace, colorWarn, setSize, smallest, choose, weightOf, weights, size,
      relink: $('link'), reset: $('resetsize'), under: () => [under, wash], code: () => qrEl, limiter: () => limiter, scale: () => userScale, skipDissolve() { dissolve = () => {} },
      note, makePDF, csvRows, phoneFix, readSheet: $('sheet'), sheet: () => sheet, useRow, rows(r) { sheet = r },
      set(c, f) { sides.front = c.sides[0]; sides.back = c.sides[1] ?? null; userScale = c.userScale; linked = c.linked; logo = c.logo; faces = f ?? [] } }`)
  const api = run(document, {}, qrcode)
  return { ...api, els, radios }
}

let seed = 1
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
const int = (a, b) => Math.floor(a + random() * (b - a + 1))
const pick = (...a) => a[int(0, a.length - 1)]
const hexColour = () => '#' + [0, 0, 0].map(() => int(0, 255).toString(16).padStart(2, '0')).join('')

const TEXT = {
  name: ['Mona Adel', 'Youssef Abdelrahman El Sharkawy the Third'], title: ['', 'Senior Product Designer'],
  company: ['Acme; Trading, Co', ''], phone: ['+20 100 000 0000', '0100-000-0000'],
  email: ['mona@example.com', 'a.very.long.address.that.must.shrink.to.fit@subdomain.example-company.com.eg'],
  address: ['10 Sample Street, New Cairo, Cairo Governorate, Egypt', ''], web: ['https://example.com', ''],
}

function randomSide(key) {
  const tone = int(0, 190), side = { key, base: fakeCanvas(2160, 1200, tone), clean: fakeCanvas(2160, 1200, tone), items: [] }
  for (const role of FIELDS) {
    if (random() < 0.2) continue
    const x0 = int(60, 1500), y0 = int(40, 1000), lines = pick(1, 1, 2), lh = int(30, 110), x1 = x0 + int(200, 640), y1 = y0 + lh * lines
    const center = random() < 0.2
    side.items.push({ x0, y0, x1, y1, lh, lines, center, px: center ? 1080 : x0, py: y0 + 50, s: int(30, 120), weight: pick(400, 500, 600, 800),
      color: '#112233', kind: 'text', text: 'x', role, keep: random() < 0.1, moved: random() < 0.15, bold: pick(0, 0, 3), w: pick(0, 0, 700), adj: pick(undefined, 1.4) })
    if (random() < 0.6) side.items.push({ x0: x0 - 70, y0, x1: x0 - 10, y1: y0 + 60, kind: 'art', role: '', keep: true })
  }
  if (random() < 0.7) side.items.push({ x0: 900, y0: 200, x1: 1500, y1: 500, kind: 'art', role: 'logo', keep: false, slot: random() < 0.5 })
  if (random() < 0.15) side.items.push({ x0: 90, y0: 90, x1: 400, y1: 400, kind: 'art', role: 'qr', keep: true })
  return Object.assign(side, { qr: { x: int(0, 2160), y: int(0, 1200) }, hasQr: random() < 0.4, panel: random() < 0.3 })
}

function randomCard() {
  const values = Object.fromEntries(FIELDS.map((f) => [f, pick(...TEXT[f])]))
  const mode = pick('match', 'fill', 'none')
  return {
    sides: random() < 0.5 ? [randomSide('front')] : [randomSide('front'), randomSide('back')], values, font: '"Plus Jakarta Sans",system-ui,sans-serif',
    userScale: pick(1, 0.7, 1.6), linked: random() < 0.5, logo: pick(null, { width: 800, height: 300 }), logoScale: pick(1, 1.5, 0.6),
    qr: { on: random() < 0.9, extra: random() < 0.5, widthCm: pick(1.3, 2, 4), shape: pick('square', 'circle'), style: pick('faded', 'full'),
      dots: pick('dots', 'rounded', 'square'), eyes: pick('square', 'rounded', 'circle'), fg: hexColour(), bg: hexColour(), match: mode === 'match', fill: mode === 'fill' },
  }
}

// the same card in both: the legacy page reads its settings from the form
function openBoth(createElement) {
  const start = seed, card = randomCard(), end = seed
  seed = start
  const twin = randomCard()
  seed = end
  const old = openLegacy(createElement), { els, radios } = old, q = twin.qr
  const field = (id, props) => Object.assign((els[id] ??= {}), props)
  for (const f of FIELDS) field(f, { value: twin.values[f] })
  for (const id of ['fg', 'bg']) field(id, { value: q[id] })
  for (const id of ['match', 'fill', 'extra']) field(id, { checked: q[id] })
  field('useqr', { checked: q.on })
  field('qrw', { value: String(q.widthCm) })
  field('logosize', { value: String(twin.logoScale * 100) })
  Object.assign(radios, { qrshape: q.shape, qrstyle: q.style, qrdot: q.dots, qreye: q.eyes })
  old.set(twin)
  return { card, twin, old, ctx: fakeContext() }
}

const plain = (v) => JSON.parse(JSON.stringify(v, (k, x) => (k === 'base' || k === 'clean' ? undefined : x)))
const same = (now, before) => expect(plain(now)).toEqual(plain(before))

function applyQR(card) {
  const side = card.sides.find((s) => s.hasQr) || card.sides[0], at = qrPlace(card, side)
  card.qr = matchColour(side.clean.getContext('2d'), at, card.qr, side.panel)
  card.code = makeQR(card.values, card.qr)
  return { side, ...at }
}

describe.each(Array.from({ length: 150 }, (_, i) => i + 1))('random card %i', (n) => {
  it('matches the legacy page', () => {
    seed = n * 7919
    const { card, twin, old, ctx } = openBoth()

    card.sides.forEach(layout)
    twin.sides.forEach(old.layout)
    same(card.sides, twin.sides)

    const limiter = fit(ctx, card)
    old.fit()
    expect(limiter).toBe(old.limiter())
    same(card.sides, twin.sides)
    expect(smallestPt(ctx, card)).toBeCloseTo(old.smallest(), 9)

    const { side, D } = applyQR(card)
    old.makeQR()
    expect([card.qr.under, card.qr.wash, card.qr.fg, card.qr.bg]).toEqual([...old.under(), old.els.fg.value, old.els.bg.value])
    expect(vcard(card.values, card.qr.extra)).toBe(old.vcard())
    expect(JSON.stringify(card.code)).toBe(JSON.stringify(old.code()))
    expect(colourWarning(card.qr)).toBe(old.colorWarn().trim())

    const a = fakeContext(), b = fakeContext(), d = D / 4 // a small code keeps the pixel loops quick
    dissolve(a, card.qr, side.panel, side.qr.x, side.qr.y, d)
    old.dissolve(b, side.qr.x, side.qr.y, d)
    paintQR(a, card.code, card.qr, 10, 20, d)
    old.paintQR(b, 10, 20, d)
    expect(JSON.stringify(a.calls)).toBe(JSON.stringify(b.calls)) // far quicker than a deep comparison

    old.skipDissolve() // compared above; here only the positions matter
    for (const guides of [true, false])
      card.sides.forEach((s, i) => same(place(ctx, card, s, guides).map(({ it, r }) => ({ it, r })), old.render(twin.sides[i], fakeCanvas(1, 1), true, guides)))
    same(card.sides, twin.sides)
  })

  it('changes sizes like the legacy page', () => {
    seed = n * 104729
    const { card, twin, old, ctx } = openBoth()
    for (const [role, px] of [['email', 40], ['name', 500], ['phone', 0]]) {
      setSize(card, role, px)
      old.setSize(role, px)
      expect(card.userScale).toBe(old.scale())
    }
    old.els.link.checked = !card.linked
    setLinked(ctx, card, !card.linked)
    old.relink.onchange()
    setSize(card, 'title', 95)
    old.setSize('title', 95)
    fit(ctx, card)
    old.fit()
    same(card.sides, twin.sides)
    resetSizes(card)
    old.reset.onclick()
    expect(card.userScale).toBe(old.scale())
    same(card.sides, twin.sides)
  })
})

describe('measuring detected text', () => {
  const weightsSeen = new Set()
  beforeAll(() => vi.stubGlobal('document', { createElement: inkCanvas }))
  afterAll(() => vi.unstubAllGlobals())

  it.each(Array.from({ length: 40 }, (_, i) => i + 1))('matches the legacy page on side %i', async (n) => {
    seed = (n * 715827881) % 2147483647 // far apart, or the cards look alike
    const old = openLegacy(), base = fakeCanvas(2160, 1200, int(0, 190)), items = Array.from({ length: 4 }, () => {
      const lh = int(15, 50), x0 = pick(int(0, 1900), 1000), y0 = int(0, 1000)
      return { x0, y0, x1: x0 + pick(160, int(30, 220)), y1: y0 + lh * pick(1, 1, 2, 3), lh: pick(lh, undefined), kind: 'text', keep: false,
        role: pick('name', 'phone', 'email'), text: pick('', 'Mona Adel', '10 Sample Street, New Cairo, Egypt') }
    })
    const now = { key: 'front', base, items }, before = { key: 'front', base, items: structuredClone(items) }
    now.items.forEach((i) => finish(now, i, 'x'))
    before.items.forEach((i) => old.finish(before, i))
    same(now, before)
    now.items.forEach((i) => weightsSeen.add(i.weight))

    // a new font measures colour, weight and size again
    for (const i of [...now.items, ...before.items]) Object.assign(i, { color: '', weight: 0, s: 1 })
    remeasure(now, 'x')
    old.set({ sides: [before] })
    await old.setFont([])
    same(now, before)
  })

  it('has seen every weight', () => expect(weightsSeen.size).toBe(4))
})

it('reads font names and picks files like the legacy page', () => {
  const old = openLegacy()
  const names = ['Thin', 'ExtraLight', 'Light', 'Regular', 'Medium', 'Semi-Bold', 'Bold', 'Ultra_Bold', 'Black', 'BoldItalic', 'Condensed-Bold', 'VariableFont_wght', '[wght]']
    .map((s) => ({ name: `Font-${s}.ttf` }))
  for (const { name } of names) expect(weightOf(name)).toBe(old.weightOf(name))
  for (const set of [names, names.slice(9, 10), names.slice(11), names.slice(3, 4).concat(names.slice(11)), names.slice(3, 7), []]) {
    expect(choose(set)).toEqual(old.choose(set))
    const faces = choose(set).map((f) => ({ weight: weightOf(f.name) }))
    old.set({ sides: [] }, faces)
    expect(weights(faces)).toEqual(old.weights())
  }
})

it('draws an empty logo position like the legacy page', () => {
  const a = fakeContext(), b = fakeContext()
  drawSlot(a, 500, 300, 400, 150)
  openLegacy().drawSlot(b, 500, 300, 400, 150)
  expect(a.calls).toEqual(b.calls)
  expect(a.font).toBe(b.font)
})

it('sizes the card like the legacy page', () => {
  const old = openLegacy()
  for (const [w, h] of [[9, 5], [8.5, 5.5], [0, 0]]) {
    Object.assign(old.els, { cardw: { value: String(w) }, cardh: { value: String(h) } })
    expect(cardSize(w, h)).toEqual(old.size())
  }
})

describe('the finished card', () => {
  const plainCanvas = () => fakeCanvas(1, 1)
  beforeAll(() => vi.stubGlobal('document', { createElement: plainCanvas }))
  afterAll(() => vi.unstubAllGlobals())

  // what was drawn, with the pen it was drawn with
  const recorder = () => {
    const c = fakeCanvas(1, 1), ctx = c.getContext(), log = []
    for (const name of ['fillText', 'strokeText']) ctx[name] = (...a) => log.push([name, ...a, ctx.font, ctx.fillStyle, ctx.strokeStyle, ctx.textAlign, name === 'strokeText' && ctx.lineWidth])
    ctx.strokeRect = (...a) => log.push(['strokeRect', ...a, ctx.strokeStyle, ctx.lineWidth])
    ctx.fill = () => {} // the code is compared above, and its place with the boxes
    ctx.drawImage = (...a) => a.length === 5 && log.push(['logo', ...a.slice(1)])
    return { c, log }
  }

  it.each(Array.from({ length: 40 }, (_, i) => i + 1))('is drawn and explained like the legacy page, card %i', (n) => {
    seed = n * 15485863 % 2147483647
    const { card, twin, old, ctx } = openBoth(plainCanvas)
    updateCode(card)
    old.makeQR()
    for (const guides of [true, false])
      card.sides.forEach((s, i) => {
        const a = recorder(), b = recorder()
        const boxes = drawCard(a.c, card, s, { guides }), before = old.render(twin.sides[i], b.c, true, guides)
        same(boxes.map(({ it, r }) => ({ it, r })), before)
        expect(a.log).toEqual(b.log)
      })
    old.note()
    const words = (t) => t.replace(/\s+/g, ' ').trim()
    expect(finalNote(ctx, card, fit(ctx, card))).toBe(words(old.els.finalmsg.textContent))
  })

  it('makes the same PDF as the legacy page, for one card and for all rows', async () => {
    const bytes = async (blob) => Buffer.from(await blob.arrayBuffer())
    for (const n of [3, 8]) {
      seed = n * 32452843 % 2147483647
      const { card, old } = openBoth(plainCanvas), people = [{ name: 'Mona Adel', email: 'mona@example.com' }, { name: '', email: 'x@example.com' }]
      Object.assign(old.els, { cardw: { value: '9' }, cardh: { value: '5' } })
      updateCode(card)
      old.makeQR()
      expect((await bytes(await makePDF([card], 1))).equals(await bytes(await old.makePDF([() => {}])))).toBe(true)
      old.rows(people)
      const cards = people.map((p) => {
        const one = { ...card, values: { ...card.values, ...p } }
        updateCode(one)
        return one
      })
      expect((await bytes(await makePDF(cards, 2))).equals(await bytes(await old.makePDF(people.map((_, i) => () => old.useRow(i)))))).toBe(true)
    }
  }, 30000)

  it('does not make the ground under the code again while a slider or the code moves (SC-003)', () => {
    seed = 99
    const card = randomCard(), [side] = card.sides
    side.items = side.items.filter((i) => i.role !== 'qr')
    Object.assign(side, { hasQr: true, panel: false })
    card.sides = [side]
    card.values.name = 'Mona Adel'
    card.qr.on = true
    updateCode(card)
    drawCard(fakeCanvas(1, 1), card, side)
    const { ground, painted } = side
    card.userScale = 1.3
    card.logoScale = 0.8
    drawCard(fakeCanvas(1, 1), card, side)
    side.qr = { x: side.qr.x + 40, y: side.qr.y }
    drawCard(fakeCanvas(1, 1), card, side, { moving: true })
    expect(side.ground).toBe(ground)
    expect(side.painted).toBe(painted)
    side.qr = { x: 1000, y: 600 }
    drawCard(fakeCanvas(1, 1), card, side)
    expect(side.ground).not.toBe(ground)
  })
})

it('reads a sheet like the legacy page', async () => {
  const sheets = [
    '\uFEFFName,Position,Mobile,Email,Colour\r\nMona Adel,"Lead, ""Design""",201000000000,mona@example.com,red\r\n\r\nOmar Ali,,01000000000,,\r\n',
    'First name;Last name;Tel;Website;Address\nMona;Adel;0020 100 000 0000;example.com;"10 Sample\nStreet"\n;Ali;02 1234;;',
    'الاسم,الوظيفة,موبايل,العنوان\nمنى عادل,مصممة,1000000000,القاهرة',
    'Name,E-mail\n' + Array.from({ length: 120 }, (_, i) => `Person ${i},p${i}@example.com`).join('\n'),
    'Colour,Size\nred,4', 'Name', '',
  ]
  for (const text of sheets) {
    const old = openLegacy()
    expect(csvRows(text)).toEqual(old.csvRows(text))
    old.readSheet.files = [{ name: 'people.csv', text: async () => text }]
    // it also makes the code of the first row, which needs the form
    for (const f of [...FIELDS, 'extra', 'fill', 'match', 'fg', 'bg', 'qrw']) old.els[f] = { value: '#112233', checked: false }
    Object.assign(old.radios, { qrshape: 'square', qrstyle: 'full', qrdot: 'dots', qreye: 'square' })
    await old.readSheet.onchange()
    let now = { people: [] }
    try {
      now = toPeople(csvRows(text))
    } catch {}
    expect(now.people).toEqual(old.sheet())
    if (now.message) expect(now.message).toBe(old.els.sheetmsg.textContent)
  }
  for (const v of ['+201000000000', '00201000000000', '1000000000', '02-123 456', 'call me', '']) expect(phoneFix(v)).toBe(openLegacy().phoneFix(v))
})
