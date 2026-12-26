import { Effect, Reveal } from '../motion.jsx'
import { Button } from '../motion.jsx'
import { ArrowRight, ImageUp } from 'lucide-react'
import { useRef, useState } from 'react'
import { readCard } from '../api.js'
import { analyse } from '../core/analyse.js'
import { SIDE_NAMES, cardSize } from '../core/card.js'
import { fontFor, setFont } from '../core/fonts.js'
import { readImage } from '../core/image.js'
import { remeasure } from '../core/measure.js'
import { Bar, Field, Group, HINT, PANEL, PRIMARY, WORKSPACE } from '../ui.jsx'

const BAD_IMAGE = 'That file could not be opened. Use a PNG or JPG.'
const SIDES = Object.entries(SIDE_NAMES)

export default function Design({ card, run, busy, message, say, next }) {
  const [fontMessage, setFontMessage] = useState('Without a font file, the card uses Plus Jakarta Sans.')
  const images = useRef({}) // front, back, frontblank, backblank
  const [previews, setPreviews] = useState({}) // the chosen front and back, as shown in their places
  const show = (key, file) => setPreviews((all) => {
    if (all[key]) URL.revokeObjectURL(all[key].url)
    return { ...all, [key]: file && { url: URL.createObjectURL(file), name: file.name } }
  })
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
    if (card.sides.length) say(card.sides.map((s) => `${SIDE_NAMES[s.key]}: ${s.items.length} objects found.`).join(' ') + notes)
  }

  const pickImage = (name, key) => (e) => {
    const file = e.target.files[0]
    if (!file && name === key) return
    run(async () => {
      try {
        images.current[name] = file ? await readImage(file) : null
        if (name === key) show(key, file)
      } catch {
        if (name === key) show(key, null)
        return say(BAD_IMAGE, true, { title: 'File not opened' })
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
          return say('Use a card width from 5 to 12 cm and a height from 3 to 8 cm.', true, { title: 'Card size out of range' })
      run(() => {
        card.size = cardSize(+w.value, +h.value)
        return read(['front', 'back'])
      })
    }
    box.addEventListener('change', onSize)
    return () => box.removeEventListener('change', onSize)
  }

  return (
    <>
      <div id="uploads" tabIndex={-1} className={`${WORKSPACE} min-h-[calc(100vh_-_150px)] content-start outline-none`}>
        <Reveal>
        <section className={`${PANEL} grid min-w-0 gap-[16px]`}>
          <div className="grid gap-[16px] min-[640px]:grid-cols-2">
            {SIDES.map(([key, name]) => (
              <div key={key} className="grid min-w-0 content-start gap-[12px]">
                <label className="grid min-w-0 gap-[4px]">
                  <span className={HINT}>{`${name}, with content${key === 'back' ? ' (optional)' : ''}`}</span>
                  {/* the whole card shape takes the click and the dropped file; the input lies over it, unseen */}
                  <span className="relative flex aspect-[9/5] items-center justify-center overflow-hidden rounded-[4px] border border-dashed border-edge bg-field hover:border-accent hover:bg-accent/10 has-focus-visible:outline-2 has-focus-visible:outline-accent">
                    {previews[key]
                      ? <Effect asChild key={previews[key].url} fade zoom={{ initialScale: 0.85 }}><img src={previews[key].url} alt="" className="h-full w-full object-contain" /></Effect>
                      : <span className="grid justify-items-center gap-[8px] px-[12px] text-center text-[15px] leading-[22px] text-accent"><ImageUp aria-hidden="true" className="size-[32px]" />Choose or drop the {key} image</span>}
                    <input type="file" accept="image/*" onChange={pickImage(key, key)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                  </span>
                  <span className={`truncate ${HINT}`}>{previews[key]?.name ?? 'No file chosen'}</span>
                </label>
                <Field label={`${name}, without content (optional)`} type="file" accept="image/*" onChange={pickImage(key + 'blank', key)} />
              </div>
            ))}
          </div>
          <p className={`max-w-[640px] ${HINT}`}>
            The copy without content must be the same design at the same size. It is used as the background, so nothing has to be erased and nothing looks blurred.
          </p>
        </section>
        </Reveal>

        <Reveal>
        <section className={`${PANEL} grid min-w-0 gap-[16px]`}>
          <Group title="Card size">
            <div ref={listen} className="grid grid-cols-2 gap-[12px]">
              <Field label="Card width (cm)" type="number" defaultValue="9" step="any" min="5" max="12" />
              <Field label="Card height (cm)" type="number" defaultValue="5" step="any" min="3" max="8" />
            </div>
          </Group>
          <Group title="Font">
            <Field label="Your card font: a ZIP of the font family, or TTF, OTF, WOFF or WOFF2 files." type="file" accept=".zip,.ttf,.otf,.woff,.woff2" multiple onChange={pickFont} />
            <p role="status" className={HINT}>{fontMessage}</p>
          </Group>
        </section>
        </Reveal>
      </div>

      <Bar action={<Button type="button" onClick={next} className={PRIMARY}>Next: check what was found<ArrowRight aria-hidden="true" /></Button>}>
        <p role="status" className={`flex min-h-[22px] gap-[8px] `}>
          {busy && <span aria-hidden="true" className="mt-[3px] h-[16px] w-[16px] shrink-0 rounded-[8px] border-[2px] border-line border-t-accent motion-safe:animate-spin" />}
          {/* errors are in the pop-up */}
          {(!message.bad || message.detail) && message.text}
        </p>
      </Bar>
    </>
  )
}
