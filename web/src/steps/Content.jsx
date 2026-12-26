import { Button } from '../motion.jsx'
import { ArrowRight, Download, SquarePlus } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { addSlot } from '../core/analyse.js'
import { ROLES, SIDE_NAMES } from '../core/card.js'
import { clean } from '../core/clean.js'
import { drawClean, drawFound } from '../core/draw.js'
import { addBox, setKeep, setRole } from '../core/edit.js'
import { BUTTON, Bar, HEAD, HINT, INPUT, PANEL, PRIMARY, STAGE, Switch, TEXT, at, save } from '../ui.jsx'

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
  return <canvas ref={box} aria-hidden="true" className="max-h-[40px] max-w-[56px]" />
}

function Item({ side, it, n, change }) {
  return (
    <li className="grid min-h-[56px] grid-cols-[56px_1fr_auto] items-center gap-x-[12px] gap-y-[4px] border-b border-line py-[8px] last:border-b-0">
      <Thumb side={side} it={it} />
      <span className="min-w-0 text-[15px] leading-[22px] break-words">
        {n}. {describe(it)}
        {/* the models only suggest: an unsure one asks for a look */}
        {it.confidence < 0.7 && !it.keep && <span className={`block ${HINT}`}>Not sure about this one. Please check it.</span>}
      </span>
      {!it.keep && (
        <select aria-label={`What replaces ${SIDE_NAMES[side.key]} item ${n}`} value={it.role} onChange={(e) => change(() => setRole(side, it, e.target.value))}
          className={`order-1 col-span-full ${INPUT}`}>
          {CHOICES.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
        </select>
      )}
      <Switch label="Keep" aria-label={`Keep ${SIDE_NAMES[side.key]} item ${n}`} checked={it.keep} change={(keep) => change(() => setKeep(side, it, keep))} className="col-start-3" />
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

  const start = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = at(found.current, e)
    drag.current = { a: p, b: p }
  }
  const move = (e) => {
    if (!drag.current) return
    drag.current.b = at(found.current, e)
    drawFound(found.current, side, drag.current)
  }
  const stop = (keep) => () => {
    const box = drag.current
    drag.current = null
    if (!box) return
    if (keep && addBox(side, box.a, box.b, font)) change(() => {})
    else redraw()
  }
  const download = () => side.clean.toBlob((file) => save(file, `clean-${side.key}.png`))

  const name = SIDE_NAMES[side.key], picture = 'h-auto w-full border border-line'
  return (
    <div className="grid items-start gap-[16px] min-[960px]:grid-cols-[minmax(0,1fr)_400px]">
      <div className={`${STAGE} min-[960px]:max-w-[max(440px,calc((100vh_-_264px)*0.9))]`}>
        <div className="min-w-0">
          <p className={`mb-[4px] ${HINT}`}>{name}: found on the template. Orange is replaced or removed, grey stays.</p>
          <canvas ref={found} role="img" aria-label={`${name}: the template with a numbered box around each item in the list`} className={`${picture} cursor-crosshair touch-none`}
            onPointerDown={start} onPointerMove={move} onPointerUp={stop(true)} onPointerCancel={stop(false)} />
        </div>
        <div className="min-w-0">
          <p className={`mb-[4px] ${HINT}`}>Clean design</p>
          <canvas ref={cleaned} role="img" aria-label={`${name}: the design without the removed items`} className={picture} />
        </div>
      </div>
      <div className={`${PANEL} min-w-0`}>
        <h2 className={`mb-[4px] ${HEAD}`}>{name} items</h2>
        <ul className="mb-[12px]">
          {side.items.map((it, i) => <Item key={i} side={side} it={it} n={i + 1} change={change} />)}
        </ul>
        <div className="flex flex-wrap gap-[8px]">
          <Button type="button" className={BUTTON} onClick={() => { addSlot(side); redraw() }}><SquarePlus aria-hidden="true" />Add logo position</Button>
          <Button type="button" className={BUTTON} onClick={download}><Download aria-hidden="true" />Download clean {side.key}</Button>
        </div>
      </div>
    </div>
  )
}

export default function Content({ card, message, redraw, back, next }) {
  return (
    <section className="flex flex-1 flex-col gap-[16px]">
      <p className={TEXT}>
        Turn <b>Keep</b> on for anything that should stay on the design. Everything else is removed and refilled. Drag on the first picture to add a box that was missed.
      </p>
      {card.sides.map((side) => <Side key={side.key} side={side} font={card.font} redraw={redraw} />)}
      <Bar back={back} action={<Button type="button" onClick={next} className={PRIMARY}><span>Next<span className="max-[479px]:hidden">: add your logo and details</span></span><ArrowRight aria-hidden="true" /></Button>}>
        <p role="status" className="text-mute">{(!message.bad || message.detail) && message.text}</p>
      </Bar>
    </section>
  )
}
