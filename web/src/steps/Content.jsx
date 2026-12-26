import { useEffect, useRef } from 'react'
import { addSlot } from '../core/analyse.js'
import { ROLES, SIDE_NAMES } from '../core/card.js'
import { clean } from '../core/clean.js'
import { drawClean, drawFound } from '../core/draw.js'
import { addBox, setKeep, setRole } from '../core/edit.js'

const HINT = 'text-[13px] leading-[20px] text-mute'
const BUTTON = 'min-h-[44px] rounded-[8px] border border-accent px-[14px] text-[15px] text-accent'
const CHOICES = Object.entries(ROLES).filter(([k]) => k)

const describe = (it) => (it.slot ? 'Logo position' : it.text || (it.kind === 'art' ? 'Picture or shape' : 'Text area'))

function Thumb({ side, it }) {
  const box = useRef(null)
  const w = Math.max(1, it.x1 - it.x0), h = Math.max(1, it.y1 - it.y0)
  useEffect(() => {
    box.current.width = w
    box.current.height = h
    box.current.getContext('2d').drawImage(side.base, it.x0, it.y0, w, h, 0, 0, w, h)
  }, [side, it, it.x0, it.y0, w, h])
  return <canvas ref={box} aria-hidden="true" className="max-h-[40px] max-w-[72px]" />
}

function Item({ side, it, n, change }) {
  return (
    <li className="flex min-h-[52px] flex-wrap items-center gap-[8px] border-b border-line py-[4px]">
      <span className="flex w-[72px] shrink-0 items-center"><Thumb side={side} it={it} /></span>
      <span className="min-w-0 flex-[1_1_160px] text-[15px] leading-[22px] break-words">
        {n}. {describe(it)}
        {/* the models only suggest: an unsure one asks for a look */}
        {it.confidence < 0.7 && !it.keep && <span className={`block ${HINT}`}>Not sure about this one. Please check it.</span>}
      </span>
      {!it.keep && (
        <select aria-label={`What replaces ${SIDE_NAMES[side.key]} item ${n}`} value={it.role} onChange={(e) => change(() => setRole(side, it, e.target.value))}
          className="min-h-[44px] w-[220px] rounded-[8px] border border-line bg-panel px-[10px] text-[15px] text-ink">
          {CHOICES.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
        </select>
      )}
      <label className="flex min-h-[44px] cursor-pointer items-center gap-[8px] text-[15px]">
        <input type="checkbox" role="switch" aria-label={`Keep ${SIDE_NAMES[side.key]} item ${n}`} checked={it.keep} onChange={(e) => change(() => setKeep(side, it, e.target.checked))}
          className="relative h-[24px] w-[44px] cursor-pointer appearance-none rounded-[12px] bg-mute before:absolute before:top-[3px] before:left-[3px] before:h-[18px] before:w-[18px] before:rounded-[9px] before:bg-white before:transition-[left] checked:bg-accent checked:before:left-[23px]" />
        Keep
      </label>
    </li>
  )
}

function Side({ side, font, redraw }) {
  const found = useRef(null), cleaned = useRef(null), drag = useRef(null), timer = useRef(0)
  const change = (job) => {
    job()
    redraw()
    // cleaning holds the page for a moment: show the change first, and clean once after several quick ones
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      clean(side)
      redraw()
    }, 50)
  }
  // the edits change the side itself, so every render draws again
  useEffect(() => {
    drawFound(found.current, side)
    drawClean(cleaned.current, side)
  })

  const at = (e) => {
    const c = found.current, r = c.getBoundingClientRect()
    return { x: Math.round(((e.clientX - r.left) * c.width) / r.width), y: Math.round(((e.clientY - r.top) * c.height) / r.height) }
  }
  const start = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { a: at(e), b: at(e) }
  }
  const move = (e) => {
    if (!drag.current) return
    drag.current.b = at(e)
    drawFound(found.current, side, drag.current)
  }
  const stop = (keep) => () => {
    const box = drag.current
    drag.current = null
    if (!box) return
    if (keep && addBox(side, box.a, box.b, font)) change(() => {})
    else redraw()
  }
  const download = () =>
    side.clean.toBlob((file) => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(file)
      a.download = `clean-${side.key}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 60000) // some browsers start the download late
    })

  const name = SIDE_NAMES[side.key], picture = 'h-auto w-full border border-line'
  return (
    <div className="mb-[20px]">
      <h2 className="mb-[8px] text-[16px] leading-[24px] font-bold">{name}</h2>
      <div className="flex flex-wrap gap-[12px]">
        <div className="min-w-0 flex-[1_1_320px]">
          <p className={HINT}>Found on the template</p>
          <canvas ref={found} role="img" aria-label={`${name}: the template with a numbered box around each item below`} className={`${picture} cursor-crosshair touch-none`}
            onPointerDown={start} onPointerMove={move} onPointerUp={stop(true)} onPointerCancel={stop(false)} />
        </div>
        <div className="min-w-0 flex-[1_1_320px]">
          <p className={HINT}>Clean design</p>
          <canvas ref={cleaned} role="img" aria-label={`${name}: the design without the removed items`} className={picture} />
        </div>
      </div>
      <ul className="my-[12px]">
        {side.items.map((it, i) => <Item key={i} side={side} it={it} n={i + 1} change={change} />)}
      </ul>
      <div className="flex flex-wrap gap-[8px]">
        <button type="button" className={BUTTON} onClick={download}>Download clean {side.key}</button>
        <button type="button" className={BUTTON} onClick={() => { addSlot(side); redraw() }}>Add logo position</button>
      </div>
    </div>
  )
}

export default function Content({ card, message, redraw }) {
  return (
    <section className="rounded-[14px] border border-line bg-panel p-[16px]">
      <p role="status" className={`mb-[8px] ${HINT}`}>{message}</p>
      <p className="mb-[12px] text-[15px] leading-[22px]">
        Turn <b>Keep</b> on for anything that should stay on the design. Everything else is removed and refilled. Drag on the left picture to add a box that was missed.
      </p>
      {card.sides.map((side) => <Side key={side.key} side={side} font={card.font} redraw={redraw} />)}
    </section>
  )
}
