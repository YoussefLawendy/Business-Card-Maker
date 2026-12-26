import { FIELDS, ROLES, role } from './card.js'
import { colourWarning } from './colours.js'
import { smallestPt } from './layout.js'
import { dotMm, oldQrKept } from './qr.js'

// what the user should know before printing; limiter is what fit returned
export function finalNote(ctx, card, limiter) {
  const items = card.sides.flatMap((s) => s.items), pt = smallestPt(ctx, card), mm = dotMm(card), notes = []
  const missing = [...new Set(items.map(role).filter((r) => FIELDS.includes(r) && !card.values[r]))].map((r) => ROLES[r].toLowerCase())
  if (items.some((i) => role(i) === 'logo') && !card.logo) missing.push('logo')
  if (limiter) notes.push(`To stay inside the margin, ${limiter}.`)
  if (missing.length) notes.push(`Still empty: ${missing.join(', ')}.`)
  if (oldQrKept(card)) notes.push('The template QR code is kept, so yours is not added.')
  else if (!card.qr.on) notes.push('The QR code is left off the design.')
  else if (!card.code) notes.push('Add a name in step 3 to create the QR code.')
  else {
    if (pt < 5) notes.push(`The smallest text is ${pt.toFixed(1)} pt, hard to read in print: shorten the longest text.`)
    notes.push(`QR ${card.qr.widthCm} cm, dot size ${mm.toFixed(2)} mm.`, mm < 0.33 ? 'This is small: print a test and scan it.' : 'Print a test and scan it.', colourWarning(card.qr))
  }
  return notes.join(' ').trim()
}
