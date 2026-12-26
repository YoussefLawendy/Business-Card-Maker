import { useEffect, useRef, useState } from 'react'
import { ROLES, SIDE_NAMES, role, textItems } from '../core/card.js'
import { canvas } from '../core/detect.js'
import { drawCard } from '../core/draw.js'
import { weights } from '../core/fonts.js'
import { align, fit, setLinked, smallestPt } from '../core/layout.js'
import { finalNote } from '../core/note.js'
import { makePDF } from '../core/pdf.js'
import { updateCode } from '../core/qr.js'
import { WEIGHT_NAMES, baseSize, resetSizes, setSize, setStyle } from '../core/sizes.js'
import { BUTTON, HINT, INPUT, NumberField, PANEL, PRIMARY, Range, Switch, at, save } from '../ui.jsx'

const ALIGN = { 'Line up': { left: 'Left', center: 'Centre', right: 'Right' }, 'Put on one row': { top: 'Top', middle: 'Middle', bottom: 'Bottom' } }
const within = (v, min, max, otherwise) => Math.min(max, Math.max(min, v || otherwise))

function Side({ card, side, busy, redraw, selected, select, dragged }) {
  const box = useRef(null), boxes = useRef([]), grab = useRef(null)
  // the edits change the card itself, so every render draws again
  useEffect(() => {
    boxes.current = drawCard(box.current, card, side, { guides: true, moving: grab.current?.it === 'qr', selected })
  })

  const start = (e) => {
    if (busy) return
    const p = at(box.current, e)
    const hit = boxes.current.findLast(({ r: [x, y, w, h] }) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h)
    const add = e.shiftKey || e.ctrlKey || e.metaKey
    if (add) return hit?.lines && select(hit.it, true)
    select(hit?.lines ? hit.it : null)
    if (!hit) return
    const { it, lines } = hit, from = it === 'qr' ? side.qr : lines ? { x: it.px, y: it.shown } : { x: it.mx, y: it.my }
    grab.current = { it, lines, dx: p.x - from.x, dy: p.y - from.y }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e) => {
    if (!grab.current) return
    const p = at(box.current, e), { it, lines, dx, dy } = grab.current, x = p.x - dx, y = p.y - dy
    if (it === 'qr') side.qr = { x, y }
    else if (lines) {
      dragged()
      Object.assign(it, { px: x, py: y, moved: true })
    }
    else Object.assign(it, { mx: x, my: y })
    redraw()
  }
  const stop = () => {
    const was = grab.current
    grab.current = null
    // the colours come from the card behind the code, so they are picked once it has its new place
    if (was?.it === 'qr') updateCode(card)
    if (was) redraw()
  }

  return (
    <div className="mb-[20px]">
      <h2 className="mb-[8px] text-[16px] leading-[24px] font-bold">{SIDE_NAMES[side.key]}</h2>
      <canvas ref={box} role="img" aria-label={`${SIDE_NAMES[side.key]} of the finished card`} className="h-auto w-full cursor-move touch-none border border-line"
        onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} />
    </div>
  )
}

export default function Final({ card, run, busy, redraw }) {
  const [picked, pick] = useState('')
  const [chosen, setChosen] = useState([])
  const [undo, setUndo] = useState([])
  const [report, setReport] = useState({ text: '' })
  const ctx = card.sides[0].base.getContext('2d'), limiter = fit(ctx, card)
  const texts = textItems(card), selected = chosen.filter((it) => texts.some((t) => t.it === it))
  const ready = card.sides.some((side) => selected.filter((it) => side.items.includes(it)).length > 1)
  const fields = new Map(texts.map(({ it }) => [role(it), it]).reverse()) // the first item of each role counts
  const roles = [...fields.keys()].reverse(), r = fields.has(picked) ? picked : roles[0], it = fields.get(r)
  const people = card.sheet.length, choices = weights(card.faces)

  const change = (job) => (value) => {
    job(value)
    redraw()
  }
  // add: with the others already selected; a text that is already in goes out again
  const select = (it, add) => {
    if (it) pick(role(it))
    if (add) return setChosen(selected.includes(it) ? selected.filter((o) => o !== it) : [...selected, it])
    if (!selected.includes(it)) setChosen(it ? [it] : [])
  }
  const lineUp = change((to) => {
    setUndo([...undo, selected.map(({ px, py, moved, center, align }, i) => [selected[i], { px, py, moved, center, align }])])
    align(ctx, card, selected, to)
  })
  const takeBack = change(() => {
    for (const [text, was] of undo.at(-1)) Object.assign(text, was)
    setUndo(undo.slice(0, -1))
  })
  const setQr = change((next) => {
    card.qr = { ...card.qr, ...next }
    updateCode(card)
  })

  const fileName = ((card.values.name ?? '').replace(/\s+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '') || 'business') + '-card'
  const download = (job) => () => {
    setReport({ text: 'Making the file.' })
    run(async () => {
      try {
        setReport({ text: (await job()) ?? '' })
      } catch (e) {
        console.error(e)
        setReport({ text: 'The file was not saved. Press the button to try again.', bad: true })
      }
    })
  }
  const pdf = download(async () => save(await makePDF([card], 1), `${fileName}.pdf`))
  const png = download(async () => {
    for (const side of card.sides) {
      const c = canvas(1, 1)
      drawCard(c, card, side)
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'))
      save(blob, `${fileName}-${side.key}.png`)
    }
  })
  const pdfAll = download(async () => {
    const small = [], nameless = card.sheet.filter((p) => p.name === '').length
    // each person gets a copy of the card, so the one on the screen stays as it is
    function* cards() {
      for (const [n, person] of card.sheet.entries()) {
        setReport({ text: `Making card ${n + 1} of ${people}.` })
        const one = { ...card, values: { ...card.values, ...person } }
        updateCode(one)
        if (smallestPt(ctx, one) < 5) small.push(n + 1)
        yield one
      }
    }
    save(await makePDF(cards(), people), 'all-cards.pdf')
    return (nameless ? `${nameless} rows have no name, so they have no QR code. ` : '') + (small.length ? `Text is under 5 pt on rows ${small.join(', ')}.` : '')
  })

  return (
    <section className={PANEL}>
      <fieldset disabled={busy} className="min-w-0">
        {card.sides.map((side) => <Side key={side.key} card={card} side={side} busy={busy} redraw={redraw} selected={selected} select={select}
          dragged={() => undo.length && setUndo([]) /* going back would take the drag back too */} />)}
        <p className={`mb-[12px] ${HINT}`}>
          Drag any text, logo or the QR code to adjust it. Hold Shift or Ctrl and click to select several texts. The dashed line is the 80 px safe margin; it is not printed.
        </p>

        {it && (
          <fieldset className="mb-[16px] rounded-[10px] border border-line bg-panel p-[12px] [@media(min-width:700px)_and_(min-height:960px)]:sticky [@media(min-width:700px)_and_(min-height:960px)]:bottom-0 [@media(min-width:700px)_and_(min-height:960px)]:z-[2] [@media(min-width:700px)_and_(min-height:960px)]:shadow-[0_-6px_16px_rgba(0,0,0,.12)]">
            {/* floated, so that it sits inside the panel and not on its border, over the card */}
            <legend className="float-left mb-[4px] w-full text-[15px] leading-[22px] font-semibold">Font size, thickness and alignment</legend>
            <div className="clear-both grid gap-x-[16px] gap-y-[4px] min-[640px]:grid-cols-3">
              <label className={`block min-w-0 ${HINT}`}>
                Field
                <select value={r} onChange={(e) => pick(e.target.value)} className={`mt-[4px] block ${INPUT}`}>
                  {roles.map((k) => <option key={k} value={k}>{ROLES[k]}</option>)}
                </select>
              </label>
              <Range label="Size" output={it.capped ? 'at the margin limit' : ''} min={Math.max(8, Math.round(baseSize(it) * 0.4))} max={Math.round(baseSize(it) * 2)} step="1"
                value={Math.round(it.size)} change={change((px) => setSize(card, r, px))} />
              <NumberField label="Size (px)" min="8" step="1" value={Math.round(it.size)} commit={change((px) => setSize(card, r, px))} />
              <label className={`block min-w-0 ${HINT}`}>
                Weight
                <select value={choices.includes(it.w) ? it.w : ''} onChange={(e) => change((w) => setStyle(card, r, 'w', w))(+e.target.value)} className={`mt-[4px] block ${INPUT}`}>
                  <option value="">As template</option>
                  {choices.map((w) => <option key={w} value={w}>{WEIGHT_NAMES[w] ?? w}</option>)}
                </select>
              </label>
              <Range label="Extra thickness" min="0" max="6" step="0.5" value={it.bold || 0} change={change((v) => setStyle(card, r, 'bold', v))} />
              <Range label="All text" output={`${Math.round(card.userScale * 100)}%`} min="50" max="180" value={Math.round(card.userScale * 100)} change={change((v) => (card.userScale = v / 100))} />
            </div>
            <div role="group" aria-label="Texts to align" className="mt-[4px] flex flex-wrap items-center gap-[8px]">
              <span className={HINT}>Select texts</span>
              {texts.map(({ side, it: t }, i) => (
                <button key={i} type="button" aria-pressed={selected.includes(t)} onClick={() => select(t, true)} className={`${BUTTON} aria-pressed:bg-accent aria-pressed:text-on-accent`}>
                  {ROLES[role(t)]}{side.key === 'back' && ' (back)'}
                </button>
              ))}
            </div>
            <div className="mt-[8px] flex flex-wrap items-center gap-x-[20px] gap-y-[8px]">
              {Object.entries(ALIGN).map(([label, ways]) => (
                <div key={label} role="group" aria-label={`${label}: the selected texts`} className="flex flex-wrap items-center gap-[8px]">
                  <span className={HINT}>{label}</span>
                  {Object.entries(ways).map(([to, name]) => <button key={to} type="button" disabled={!ready} onClick={() => lineUp(to)} className={BUTTON}>{name}</button>)}
                </div>
              ))}
              <button type="button" disabled={!undo.length} className={BUTTON} onClick={takeBack}>Undo align</button>
            </div>
            {/* always there, so that the buttons stay where they are */}
            <p className={`mt-[4px] ${HINT}`}>Select two or more texts on the same side of the card to align them to each other.</p>
            <div className="mt-[4px] flex flex-wrap items-center justify-between gap-[8px]">
              <Switch label="Change all sizes together (same ratio)" checked={card.linked} change={change((on) => setLinked(ctx, card, on))} />
              <button type="button" className={BUTTON} onClick={() => change(resetSizes)(card)}>Reset to default sizes</button>
            </div>
          </fieldset>
        )}

        <div className="mb-[16px] grid items-end gap-[12px] min-[640px]:grid-cols-[1fr_160px_160px]">
          <Switch label="Put the QR code on the design" checked={card.qr.on} change={(on) => setQr({ on })} />
          <NumberField label="QR width (cm)" min="1" max="4" step="0.1" value={card.qr.widthCm} commit={(v) => setQr({ widthCm: within(v, 1, 4, 1.3) })} />
          <NumberField label="Logo size (%)" min="40" max="200" step="5" value={Math.round(card.logoScale * 100)} commit={change((v) => (card.logoScale = within(v, 40, 200, 100) / 100))} />
        </div>

        <p role="status" className="mb-[12px] text-[15px] leading-[22px]">
          {finalNote(ctx, card, limiter)} <span className={report.bad ? 'text-bad' : ''}>{report.text}</span>
        </p>
        <div className="mb-[12px] flex flex-wrap gap-[8px]">
          <button type="button" className={PRIMARY} onClick={pdf}>Download print PDF (CMYK)</button>
          {people > 1 && <button type="button" className={BUTTON} onClick={pdfAll}>Download PDF for all {people} rows</button>}
          <button type="button" className={BUTTON} onClick={png}>Download PNG (screen)</button>
        </div>
        <p className={`max-w-[640px] ${HINT}`}>
          The PDF uses CMYK inks, with near-black text in 100% black. The conversion does not use your printer's colour profile, so colours can shift: ask the printer for a proof first. No bleed is added.
        </p>
      </fieldset>
    </section>
  )
}
