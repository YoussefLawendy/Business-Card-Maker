import { createHash } from 'node:crypto'

// A canvas context for tests in Node: widths depend on size, weight and length, pixels on position, calls are recorded.
export function fakeContext(tone = 120) {
  const calls = []
  const own = {
    calls,
    measureText(text) {
      const [, weight, size] = own.font.match(/^(\d+) ([\d.]+)px/)
      return { width: text.length * size * (0.45 + weight / 5000), actualBoundingBoxAscent: size * 0.74, actualBoundingBoxDescent: size * 0.2 }
    },
    getImageData(x, y, w, h) {
      const data = new Uint8ClampedArray(Math.floor(w) * Math.floor(h) * 4)
      // the pattern repeats every 60 bytes: write it once and copy, as these images are megabytes
      for (let i = 0; i < Math.min(60, data.length); i++) data[i] = i % 4 === 3 ? 255 : tone + ((i * 7 + Math.floor(x + y)) % 60)
      for (let n = 60; n < data.length; n *= 2) data.copyWithin(n, 0, n)
      return { data }
    },
    putImageData: (image, x, y) => calls.push(['put', x, y, createHash('sha1').update(image.data).digest('hex')]),
    fill: (rule) => calls.push(['fill', rule, own.fillStyle, own.globalAlpha]),
  }
  return new Proxy(own, { get: (t, k) => (k in t ? t[k] : (...a) => void calls.push([k, ...a])) })
}

export const fakeCanvas = (width, height, tone) => {
  const ctx = fakeContext(tone)
  return { width, height, getContext: () => ctx }
}

// A canvas with real pixels, for code that reads and writes them: whole-pixel boxes only, no scaling.
export function pixelCanvas(width = 1, height = 1) {
  let w = width, h = height, data = new Uint32Array(w * h) // one number per pixel
  const resize = () => (data = new Uint32Array(w * h))
  // calls f with the canvas offset, the box offset and the length of each row of a box that is on the canvas
  const rows = (x, y, bw, bh, f) => {
    const left = Math.max(0, x), n = Math.min(w, x + bw) - left
    if (n > 0) for (let j = Math.max(0, y); j < Math.min(h, y + bh); j++) f(j * w + left, (j - y) * bw + left - x, n)
  }
  const words = (image) => new Uint32Array(image.data.buffer)
  const ctx = {
    // text has a size but no ink
    measureText: (t) => ({ width: t.length * 50, actualBoundingBoxAscent: 70, actualBoundingBoxDescent: 20 }),
    fillText() {},
    fillRect: (x, y, bw, bh) => {
      const c = ctx.fillStyle === '#fff' ? [255, 255, 255] : ctx.fillStyle
      const [colour] = new Uint32Array(Uint8ClampedArray.of(...c, 255).buffer)
      rows(x, y, bw, bh, (at, from, n) => data.fill(colour, at, at + n))
    },
    createImageData: (bw, bh) => ({ width: bw, height: bh, data: new Uint8ClampedArray(bw * bh * 4) }),
    getImageData: (x, y, bw, bh) => {
      const image = ctx.createImageData(bw, bh), out = words(image)
      rows(x, y, bw, bh, (at, from, n) => out.set(data.subarray(at, at + n), from))
      return image
    },
    putImageData: (image, x, y) => {
      const source = words(image)
      rows(x, y, image.width, image.height, (at, from, n) => data.set(source.subarray(from, from + n), at))
    },
    drawImage: (from, ...a) => {
      const [sx, sy, sw, sh, dx, dy] = a.length === 8 ? a : [0, 0, from.width, from.height, a[0], a[1]]
      ctx.putImageData(from.getContext().getImageData(sx, sy, sw, sh), dx, dy)
    },
  }
  return {
    get width() { return w }, set width(v) { w = v; resize() },
    get height() { return h }, set height(v) { h = v; resize() },
    getContext: () => ctx,
  }
}
