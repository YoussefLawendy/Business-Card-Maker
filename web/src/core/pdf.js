import { PX_PER_CM, isField } from './card.js'
import { fade, lightDots, rgb } from './colours.js'
import { canvas, pixels } from './detect.js'
import { drawCard } from './draw.js'
import { outline, qrPlace, qrSide, showsQr } from './qr.js'

// The print PDF, made in the browser like legacy does: a CMYK picture of each side with the QR code on top as vectors.
// shortcut: the text is part of the picture, replace this file when the API draws the PDF (T011).

const enc = new TextEncoder(), f = (v) => v.toFixed(3)

function toCMYK(d) {
  const out = new Uint8Array(d.length)
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, k = 1 - Math.max(r, g, b)
    if (k > 0.85) {
      out[i + 3] = 255 // near-black text prints in black ink only
      continue
    }
    out[i] = Math.round(((1 - r - k) / (1 - k)) * 255)
    out[i + 1] = Math.round(((1 - g - k) / (1 - k)) * 255)
    out[i + 2] = Math.round(((1 - b - k) / (1 - k)) * 255)
    out[i + 3] = Math.round(k * 255)
  }
  return out
}

function ink(hex) {
  const v = rgb(hex).map((n) => n / 255), k = 1 - Math.max(...v)
  return (k > 0.85 ? [0, 0, 0, 1] : [...v.map((c) => (1 - c - k) / (1 - k)), k]).map(f).join(' ') + ' k\n'
}

function qrOps(card, side, k, ph) {
  const { D, X, Y } = qrPlace(card, side), { qr } = card
  const at = (a, b) => `${f((X + a * D) * k)} ${f(ph - (Y + b * D) * k)}`
  let ops = ''
  const path = {
    M: (a, b) => (ops += `${at(a, b)} m `),
    L: (a, b) => (ops += `${at(a, b)} l `),
    C: (a, b, c, d, e, g) => (ops += `${at(a, b)} ${at(c, d)} ${at(e, g)} c `),
    Z: () => (ops += 'h '),
  }
  for (const [kind, ...rects] of card.code.el) {
    const deco = kind === 2 && qr.style === 'faded', half = deco && lightDots(qr)
    ops += (half ? '/H gs ' : '/F gs ') + ink(deco && !half ? fade(qr) : qr.fg)
    for (const r of rects) outline(path, ...r)
    ops += 'f*\n'
  }
  return ops
}

async function pageData(card, side) {
  const c = canvas(1, 1)
  drawCard(c, card, side, { code: false })
  const { width: W, height: H } = c, pt = 72 / 2.54 / PX_PER_CM, pw = W * pt, ph = H * pt
  const ops = `q ${f(pw)} 0 0 ${f(ph)} 0 0 cm /I Do Q\n` + (showsQr(card, side) ? qrOps(card, side, pt, ph) : '')
  const picture = new Blob([toCMYK(pixels(c))]).stream().pipeThrough(new CompressionStream('deflate'))
  return { W, H, pw, ph, ops: enc.encode(ops), zip: new Uint8Array(await new Response(picture).arrayBuffer()) }
}

// One page for each side of each card. cards can be a generator; count says how many it gives. They share their sides.
export async function makePDF(cards, count) {
  const parts = [], offsets = [], kids = [], shared = new Map()
  let length = 0, last = 2
  const put = (s) => {
    const bytes = typeof s === 'string' ? enc.encode(s) : s
    parts.push(bytes)
    length += bytes.length
  }
  const obj = (id, body, stream) => {
    offsets[id - 1] = length
    put(`${id} 0 obj\n${body}`)
    if (stream) {
      put('\nstream\n')
      put(stream)
      put('\nendstream')
    }
    put('\nendobj\n')
  }
  put('%PDF-1.4\n')
  obj(1, '<</Type/Catalog/Pages 2 0 R>>')
  for (const card of cards) {
    await new Promise((ok) => setTimeout(ok)) // lets the page show its progress
    for (const side of card.sides) {
      // a side with nothing that changes per person is stored once and reused
      const same = count > 1 && !side.items.some(isField) && side !== qrSide(card)
      let page = same && shared.get(side)
      if (!page) {
        const p = await pageData(card, side), img = ++last, body = ++last
        obj(img, `<</Type/XObject/Subtype/Image/Width ${p.W}/Height ${p.H}/ColorSpace/DeviceCMYK/BitsPerComponent 8/Filter/FlateDecode/Length ${p.zip.length}>>`, p.zip)
        obj(body, `<</Length ${p.ops.length}>>`, p.ops)
        page = { img, body, pw: p.pw, ph: p.ph }
        if (same) shared.set(side, page)
      }
      kids.push(++last)
      obj(last, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(page.pw)} ${f(page.ph)}]/Resources<</XObject<</I ${page.img} 0 R>>/ExtGState<</H<</ca .5>>/F<</ca 1>>>>>>/Contents ${page.body} 0 R>>`)
    }
  }
  obj(2, `<</Type/Pages/Kids[${kids.map((k) => k + ' 0 R').join(' ')}]/Count ${kids.length}>>`)
  const xref = length
  put(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n` + offsets.map((v) => String(v).padStart(10, '0') + ' 00000 n \n').join(''))
  put(`trailer\n<</Size ${offsets.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`)
  return new Blob(parts, { type: 'application/pdf' })
}
