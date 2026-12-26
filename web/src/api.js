const API = import.meta.env.VITE_API_URL ?? 'http://localhost:5000'

// the text lines on a card, with a role for each: [{ text, box: [x, y, w, h], role, confidence }]
export async function readCard(canvas) {
  const body = new FormData()
  const toBlob = (type, quality) => new Promise((ok) => canvas.toBlob(ok, type, quality))
  let image = await toBlob('image/png')
  // Vercel refuses requests over 4.5 MB, so a large card goes as JPEG
  if (image.size > 4_000_000) image = await toBlob('image/jpeg', 0.92)
  body.append('file', image, 'card')
  const reply = await fetch(`${API}/api/analyse`, { method: 'POST', body })
  if (!reply.ok) throw new Error(`The card reader answered ${reply.status}`)
  return (await reply.json()).lines
}
