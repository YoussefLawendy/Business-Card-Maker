import { canvas, pixels } from './detect.js'

export async function readImage(file) {
  const img = new Image()
  img.src = URL.createObjectURL(file)
  try {
    await img.decode()
  } finally {
    URL.revokeObjectURL(img.src)
  }
  return img
}

// a logo without the transparent space around it
export function trim(img) {
  const c = canvas(img.width, img.height)
  c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0)
  const d = pixels(c)
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++)
      if (d[(y * c.width + x) * 4 + 3] > 8) {
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x + 1)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y + 1)
      }
  if (x1 <= x0) return c
  const out = canvas(x1 - x0, y1 - y0)
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
  return out
}
