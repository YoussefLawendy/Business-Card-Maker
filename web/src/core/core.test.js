import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { SAFE } from './card.js'
import { colourWarning, matchColour } from './colours.js'
import { drawFound } from './draw.js'
import { setFont, unzip } from './fonts.js'
import { align, fit, layout, place } from './layout.js'
import { DEFAULT_QR as QR, dissolve, makeQR, paintQR, vcard } from './qr.js'
import { xlsxRows } from './sheet.js'
import { fakeCanvas, fakeContext } from './testing.js'

const text = (role, y0) => ({ role, x0: 700, x1: 1200, y0, y1: y0 + 60, lines: 1, lh: 60, px: 700, s: 60, weight: 400, kind: 'text' })
const makeCard = (values) => ({
  sides: [{ key: 'front', base: fakeCanvas(2160, 1200), items: [text('name', 300), text('email', 600)], qr: { x: 0, y: 0 } }],
  values, font: 'sans-serif', userScale: 1, linked: true, logo: null, logoScale: 1, qr: QR, code: makeQR(values, QR),
})

it('shrinks only the text that would cross the margin, and says so', () => {
  const card = makeCard({ name: 'Mona Adel', email: 'a.very.long.address.that.must.shrink@subdomain.example-company.com' })
  const message = fit(fakeContext(), card), [name, email] = card.sides[0].items
  expect(name.size).toBe(144)
  expect(email.size).toBeLessThan(64)
  expect(message).toMatch(/^the email is \d+ px, not 64$/)
})

it('keeps every box inside the safe margin', () => {
  const card = makeCard({ name: 'Mona Adel', email: 'mona@example.com' })
  Object.assign(card.sides[0].items[0], { moved: true, px: 5000, py: 5000 })
  const boxes = place(fakeContext(), card, card.sides[0])
  expect(boxes).toHaveLength(3)
  for (const { r: [x, y, w, h] } of boxes) {
    expect(x).toBeGreaterThanOrEqual(SAFE)
    expect(x + w).toBeLessThanOrEqual(2160 - SAFE)
    expect(y).toBeGreaterThanOrEqual(SAFE - 6) // the box starts a little above the letters
    expect(y + h).toBeLessThanOrEqual(1200 - SAFE + 1)
  }
})

it('keeps centred text readable when it is dragged into the margin', () => {
  for (const px of [-500, 60, 100, 2100, 5000]) {
    const card = makeCard({ name: 'Mona Adel' }), [name] = card.sides[0].items
    Object.assign(name, { center: true, moved: true, px, py: 600 })
    const [{ r: [x, , w] }] = place(fakeContext(), card, card.sides[0])
    expect(name.size).toBeGreaterThan(8)
    expect(x).toBeGreaterThanOrEqual(SAFE - 0.001)
    expect(x + w).toBeLessThanOrEqual(2160 - SAFE + 0.001)
  }
})

it('keeps a line break in a value from starting a new vCard field', () => {
  const values = { name: 'Mona\nAdel', title: 'Designer\r\nTEL:+209999', email: 'mona@example.com\n', address: '10 Sample Street\nDokki', web: 'example.com\r\n' }
  expect(vcard(values, true).split(/\r\n|\r|\n/)).toEqual([
    'BEGIN:VCARD', 'VERSION:3.0', 'N:Adel;Mona', 'FN:Mona Adel', 'TITLE:Designer TEL:+209999', 'EMAIL:mona@example.com',
    'ADR:;;10 Sample Street Dokki', 'URL:example.com', 'END:VCARD',
  ])
})

it('escapes the vCard and splits the name', () => {
  const card = vcard({ name: 'Mona Adel Saleh', company: 'A, B; C\\D', phone: '+20 (100) 000-0000', web: 'example.com' })
  expect(card).toContain('N:Saleh;Mona Adel\r\n')
  expect(card).toContain('ORG:A\\, B\\; C\\\\D\r\n')
  expect(card).toContain('TEL:+201000000000\r\n')
  expect(card).not.toContain('URL')
})

it('has no code without a name and refuses too much text', () => {
  expect(makeQR({ name: '' }, QR)).toBeNull()
  expect(() => makeQR({ name: 'x'.repeat(4000) }, QR)).toThrow()
})

it('draws every shape and background before the card colour has been read', () => {
  for (const shape of ['square', 'circle'])
    for (const set of [{ match: true }, { match: false }, { match: false, fill: true }]) {
      const qr = { ...QR, shape, ...set }, ctx = fakeContext()
      dissolve(ctx, qr, false, 300, 300, 80)
      paintQR(ctx, makeQR({ name: 'Mona Adel' }, qr), qr, 260, 260, 80)
      expect(ctx.calls.length).toBeGreaterThan(100)
      expect(colourWarning(qr)).toBe('')
    }
})

it('picks readable QR colours: white dots up to middle grey, dark dots on light cards', () => {
  for (const tone of [0, 60, 120, 190]) {
    const qr = matchColour(fakeContext(tone), { X: 0, Y: 0, D: 312 }, QR)
    expect(colourWarning(qr)).toBe(tone < 130 ? 'Light dots on a dark background: some phones will not scan this.' : '')
  }
})

// a ZIP of one file, or of { name: content } when name is an object
function zip(name, content, method) {
  if (typeof name === 'object') return zipAll(Object.entries(name).map(([n, text]) => [n, Buffer.from(text)]), 8)
  return zipAll([[name, content]], method)
}

function zipAll(files, method) {
  const front = [], back = []
  let at = 0
  for (const [name, content] of files) {
    const n = Buffer.from(name), body = method ? deflateRawSync(content) : content
    const local = Buffer.alloc(30), central = Buffer.alloc(46)
    local.writeUInt16LE(n.length, 26)
    central.writeUInt16LE(method, 10)
    central.writeUInt32LE(body.length, 20)
    central.writeUInt16LE(n.length, 28)
    central.writeUInt32LE(at, 42)
    front.push(local, n, body)
    back.push(central, n)
    at += 30 + n.length + body.length
  }
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(at, 16)
  return new Blob([...front, ...back, end])
}

it('reads stored and compressed fonts from a ZIP and skips other files', async () => {
  for (const method of [0, 8]) {
    const [font] = await unzip(zip('family/Font-Bold.ttf', Buffer.from('font bytes'), method))
    expect(font.name).toBe('Font-Bold.ttf')
    expect(Buffer.from(await font.arrayBuffer()).toString()).toBe('font bytes')
  }
  expect(await unzip(zip('__MACOSX/Font.ttf', Buffer.from('x'), 0))).toEqual([])
})

it('keeps the previous font when a file is not usable', async () => {
  const faces = [{ weight: '400' }], named = (blob, name) => Object.assign(blob, { name })
  const empty = await setFont([named(zip('readme.txt', Buffer.from('x'), 0), 'a.zip')], faces)
  const broken = await setFont([named(new Blob(['not a zip, only some text here']), 'b.zip')], faces)
  expect([empty.faces, broken.faces]).toEqual([faces, faces])
  expect([empty.message, broken.message].join()).toMatch(/no TTF.*could not be read/)
})

it('keeps the item numbers readable on a small screen and beside a box at the right edge', () => {
  const c = { ...fakeCanvas(2160, 1200), clientWidth: 309 }, ctx = c.getContext()
  drawFound(c, { base: fakeCanvas(2160, 1200), items: [{ x0: 1800, x1: 2150, y0: 300, y1: 360, role: 'name' }] })
  const [, n, x] = ctx.calls.find(([name]) => name === 'fillText'), size = +ctx.font.match(/([\d.]+)px/)[1]
  expect(size * (309 / 2160)).toBeGreaterThan(12)
  expect(x + ctx.measureText(n).width).toBeLessThan(1800)
})

it('reads the first sheet of a workbook: shared, rich and inline text, numbers, formulas and gaps', async () => {
  const book = zip({
    'xl/workbook.xml': '<workbook xmlns:r="r"><sheets><sheet name="People" sheetId="2" r:id="rId7"/><sheet name="Other" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId7" Target="/xl/worksheets/sheet2.xml"/></Relationships>',
    'xl/sharedStrings.xml': '<sst><si><t>Name</t></si><si><r><t xml:space="preserve">Mona </t></r><r><rPr><b/></rPr><t>Adel &amp; Co</t></r><rPh sb="0" eb="1"><t>x</t></rPh></si><si><t/></si></sst>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row><c><v>1</v></c></row></sheetData></worksheet>',
    'xl/worksheets/sheet2.xml': '<x:worksheet xmlns:x="x"><x:cols><x:col min="1" max="2"/></x:cols><x:sheetData><x:row r="1"><x:c r="A1" t="s"><x:v>0</x:v></x:c><x:c r="C1" t="inlineStr"><x:is><x:t>Mobile</x:t></x:is></x:c></x:row>' +
      '<x:row r="3"><x:c r="A3" t="s"><x:v>1</x:v></x:c><x:c r="B3" s="4"/><x:c r="C3"><x:v>2.01000000001E11</x:v></x:c><x:c r="D3" t="str"><x:f>A1&amp;"b"</x:f><x:v>Nameb</x:v></x:c><x:c r="AB3" t="s"><x:v>2</x:v></x:c></x:row></x:sheetData></x:worksheet>',
  })
  const [head, person] = await xlsxRows(book)
  expect(head).toEqual(['Name', '', 'Mobile'])
  expect(person.slice(0, 5)).toEqual(['Mona Adel & Co', '', '201000000001', 'Nameb', ''])
  expect(person).toHaveLength(28)
  await expect(xlsxRows(new Blob(['not a workbook']))).rejects.toThrow()
})

describe('aligning texts to each other', () => {
  const ctx = fakeContext(), values = { name: 'Mona Adel', email: 'mona.adel@example.com' }
  const open = () => {
    const card = makeCard(values), items = card.sides[0].items
    items[1].px = 900
    return { card, items, boxes: () => place(ctx, card, card.sides[0]).filter((b) => b.lines).map((b) => b.r) }
  }
  const edges = { left: ([x]) => x, center: ([x, , w]) => x + w / 2, right: ([x, , w]) => x + w, top: ([, y]) => y, middle: ([, y, , h]) => y + h / 2, bottom: ([, y, , h]) => y + h }

  it.each(Object.keys(edges))('lines up the %s, and keeps the other direction', (to) => {
    const { card, items, boxes } = open(), before = boxes(), other = 'left center right'.includes(to) ? 'top' : 'left'
    expect(edges[to](before[0])).not.toBeCloseTo(edges[to](before[1]))
    align(ctx, card, items, to)
    const after = boxes()
    expect(edges[to](after[0])).toBeCloseTo(edges[to](after[1]))
    expect(after.map(edges[other])).toEqual(before.map(edges[other]))
  })

  it.each(['left', 'center', 'right'])('stays lined up at the %s for the next person and after a change in step 2', (to) => {
    const { card, items, boxes } = open()
    align(ctx, card, items, to)
    card.values = { name: 'Youssef Abdelrahman', email: 'y@example.com' }
    layout(card.sides[0])
    const [a, b] = boxes().map(edges[to])
    expect(a).toBeCloseTo(b)
  })

  it('leaves a text alone that has no other to line up with', () => {
    const { card, items, boxes } = open(), before = boxes()
    align(ctx, card, [items[0]], 'right')
    expect(boxes()).toEqual(before)
  })
})
