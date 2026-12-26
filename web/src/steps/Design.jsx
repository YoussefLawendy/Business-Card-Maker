import { useRef, useState } from 'react'
import { readCard } from '../api.js'
import { analyse } from '../core/analyse.js'
import { SIDE_NAMES, cardSize } from '../core/card.js'
import { fontFor, setFont } from '../core/fonts.js'
import { readImage } from '../core/image.js'
import { remeasure } from '../core/measure.js'
import { Field, HINT, PANEL, PRIMARY } from '../ui.jsx'

const BAD_IMAGE = 'That file could not be opened. Use a PNG or JPG.'
const SIDES = Object.entries(SIDE_NAMES)

export default function Design({ card, run, busy, message, say, next }) {
  const [fontMessage, setFontMessage] = useState('Without a font file, the card uses Plus Jakarta Sans.')
  const images = useRef({}) // front, back, frontblank, backblank
  async function read(keys) {
    let notes = ''
    for (const key of keys) {
      if (!images.current[key]) continue
      say(`Reading the ${key} of your template. This can take up to a minute.`)
      // the sizes and weights are measured with the font, so it has to be there first
      await Promise.all([200, 300, 400, 500, 600, 700, 800].map((w) => document.fonts.load(`${w} 20px "Plus Jakarta Sans"`))).catch(() => {})
      const { side, note } = await analyse({ key, img: images.current[key], blank: images.current[key + 'blank'], ...card.size, font: card.font, read: readCard })
      card.sides = SIDES.map(([k]) => (k === key ? side : card.sides.find((s) => s.key === k))).filter(Boolean)
      notes += note
    }
    if (card.sides.length) say(card.sides.map((s) => `${SIDE_NAMES[s.key]}: ${s.items.length} objects found.`).join(' ') + notes, Boolean(notes))
  }

  const pickImage = (name, key) => (e) => {
    const file = e.target.files[0]
    if (!file && name === key) return
    run(async () => {
      try {
        images.current[name] = file ? await readImage(file) : null
      } catch {
        return say(BAD_IMAGE, true)
      }
      await read([key])
    })
  }

  const pickFont = (e) => {
    const files = [...e.target.files]
    run(async () => {
      const { faces, message } = await setFont(files, card.faces)
      card.faces = faces
      card.font = fontFor(faces)
      setFontMessage(message)
      for (const side of card.sides) remeasure(side, card.font)
    })
  }

  // React's onChange runs on every key; a new size reads the card again, so wait for the browser's own change event
  const listen = (box) => {
    const onSize = () => {
      const [w, h] = box.querySelectorAll('input')
      for (const i of [w, h])
        if (i.validity.badInput || i.validity.rangeUnderflow || i.validity.rangeOverflow)
          return say('Use a card width from 5 to 12 cm and a height from 3 to 8 cm.', true)
      run(() => {
        card.size = cardSize(+w.value, +h.value)
        return read(['front', 'back'])
      })
    }
    box.addEventListener('change', onSize)
    return () => box.removeEventListener('change', onSize)
  }

  return (
    <section className={PANEL}>
      <p className="mb-[16px] text-[15px] leading-[22px]">
        Upload your card template. Its text, logo and QR code are found, so that yours can go in the same places.
      </p>
      <div ref={listen} className="mb-[24px] grid max-w-[360px] grid-cols-2 gap-[12px]">
        <Field label="Card width (cm)" type="number" defaultValue="9" step="any" min="5" max="12" />
        <Field label="Card height (cm)" type="number" defaultValue="5" step="any" min="3" max="8" />
      </div>
      {SIDES.map(([key, name]) => (
        <div key={key} className="mb-[12px] grid gap-[12px] min-[640px]:grid-cols-2">
          <Field label={`${name}, with content${key === 'back' ? ' (optional)' : ''}`} type="file" accept="image/*" onChange={pickImage(key, key)} />
          <Field label={`${name}, without content (optional)`} type="file" accept="image/*" onChange={pickImage(key + 'blank', key)} />
        </div>
      ))}
      <p className={`mb-[24px] max-w-[640px] ${HINT}`}>
        The copy without content must be the same design at the same size. It is used as the background, so nothing has to be erased and nothing looks blurred.
      </p>
      <Field label="Your card font: a ZIP of the font family, or TTF, OTF, WOFF or WOFF2 files." type="file" accept=".zip,.ttf,.otf,.woff,.woff2" multiple onChange={pickFont} />
      <p role="status" className={`my-[8px] ${HINT}`}>{fontMessage}</p>
      <p role="status" className={`mt-[24px] mb-[12px] flex min-h-[22px] gap-[8px] text-[15px] leading-[22px] ${message.bad ? 'text-bad' : ''}`}>
        {busy && <span aria-hidden="true" className="mt-[3px] h-[16px] w-[16px] shrink-0 rounded-[8px] border-[2px] border-line border-t-accent motion-safe:animate-spin" />}
        {message.text}
      </p>
      <button type="button" onClick={next} className={PRIMARY}>
        Next: check what was found
      </button>
    </section>
  )
}
