import { Button } from '../motion.jsx'
import {
  AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical,
  CircleCheck, Download, FileDown, Files, Image, Info, QrCode, RotateCcw, Share, TextAlignStart, Type, Undo2,
} from 'lucide-react'
import { Tabs, TabsContent, TabsContents, TabsHighlight, TabsHighlightItem, TabsList, TabsTrigger } from '@animate-ui/react/primitives/tabs'
import { useEffect, useRef, useState } from 'react'
import { ROLES, SIDE_NAMES, role, textItems } from '../core/card.js'
import { canvas } from '../core/detect.js'
import { drawCard } from '../core/draw.js'
import { weights } from '../core/fonts.js'
import { align, fit, place, room, setLinked, smallestPt } from '../core/layout.js'
import { finalNote } from '../core/note.js'
import { makePDF } from '../core/pdf.js'
import { pdfName } from '../core/fileName.js'
import { updateCode } from '../core/qr.js'
import { WEIGHT_NAMES, baseSize, resetSizes, setSize, setStyle } from '../core/sizes.js'
import { BUTTON, Bar, Group, HEAD, HINT, PRIMARY, Range, STAGE, Stepper, Switch, TILE, WORKSPACE, at, fitting, roleIcon, save } from '../ui.jsx'

const ALIGN = { 'Line up': { left: 'Left', center: 'Centre', right: 'Right' }, 'Put on one row': { top: 'Top', middle: 'Middle', bottom: 'Bottom' } }
const ALIGN_ICONS = { left: AlignStartVertical, center: AlignCenterVertical, right: AlignEndVertical, top: AlignStartHorizontal, middle: AlignCenterHorizontal, bottom: AlignEndHorizontal }
const TABS = { text: ['Text', Type], align: ['Align', TextAlignStart], qr: ['QR and logo', QrCode], export: ['Export', Share] }
const WEIGHT_CLASS = { 100: 'font-thin', 200: 'font-extralight', 300: 'font-light', 400: 'font-normal', 500: 'font-medium', 600: 'font-semibold', 700: 'font-bold', 800: 'font-extrabold', 900: 'font-black' }
const within = (v, min, max, otherwise) => Math.min(max, Math.max(min, v || otherwise))

// the fields whose box can be made wider or narrower
const BOXED = ['phone', 'web', 'email', 'address']

function Side({ card, side, busy, redraw, selected, boxed, select, dragged, open }) {
  const box = useRef(null), boxes = useRef([]), grab = useRef(null)
  // the edits change the card itself, so every render draws again
  useEffect(() => {
    boxes.current = drawCard(box.current, card, side, { guides: true, moving: grab.current?.it === 'qr', selected, boxed })
  })

  const start = (e) => {
    if (busy) return
    const p = at(box.current, e)
    const hit = boxes.current.findLast(({ r: [x, y, w, h] }) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h)
    const add = e.shiftKey || e.ctrlKey || e.metaKey
    if (hit) open(add ? 'align' : hit.lines ? 'text' : 'qr')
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
    <div className="min-w-0">
      <h2 className={`mb-[8px] text-center ${HEAD}`}>{SIDE_NAMES[side.key]}</h2>
      <div className="mount">
        <canvas ref={box} role="img" aria-label={`${SIDE_NAMES[side.key]} of the finished card`} className="block h-auto w-full cursor-move touch-none"
          onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} />
      </div>
    </div>
  )
}

export default function Final({ card, run, busy, redraw, back }) {
  const [picked, pick] = useState('')
  const [chosen, setChosen] = useState([])
  const [undo, setUndo] = useState([])
  const [report, setReport] = useState({ text: '' })
  const [tab, setTab] = useState('text')
  const ctx = card.sides[0].base.getContext('2d'), limiter = fit(ctx, card)
  const texts = textItems(card), selected = chosen.filter((it) => texts.some((t) => t.it === it))
  const ready = card.sides.some((side) => selected.filter((it) => side.items.includes(it)).length > 1)
  const fields = new Map(texts.map(({ it }) => [role(it), it]).reverse()) // the first item of each role counts
  const roles = [...fields.keys()].reverse(), r = fields.has(picked) ? picked : roles[0], it = fields.get(r)
  // the box of this field: what was set, or else as wide as the text is now
  const own = texts.find((t) => t.it === it)?.side
  const widest = own && Math.round(room(own, it))
  const boxWidth = own && Math.round(Math.min(widest, it.wrap || place(ctx, card, own).find((b) => b.it === it).r[2]))
  const people = card.sheet.length, choices = weights(card.faces)

  const change = (job) => (value) => {
    job(value)
    redraw()
  }
  // every text of the field, so the front and the back match
  const setWidth = change((px) => texts.filter((t) => role(t.it) === r).forEach((t) => (t.it.wrap = px)))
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
        const warning = await job()
        setReport(warning ? { text: warning } : { text: 'Saved. Your card is in your downloads.', ok: true })
      } catch (e) {
        console.error(e)
        setReport({ text: 'The file was not saved. Press the button to try again.', bad: true })
      }
    })
  }
  const savePDF = async (pages, count, company, what) => {
    const file = pdfName(company, what)
    save(await makePDF(pages, count), file.name)
    file.used()
  }
  const pdf = download(async () => savePDF([card], 1, card.values.company))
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
    await savePDF(cards(), people, card.values.company || card.sheet[0]?.company, 'Business-Cards')
    return (nameless ? `${nameless} rows have no name, so they have no QR code. ` : '') + (small.length ? `Text is under 5 pt on rows ${small.join(', ')}.` : '')
  })

  return (
    <section className="flex flex-1 flex-col gap-[16px]">
      <fieldset disabled={busy} className={`min-w-0 ${WORKSPACE}`}>
        <div className={`${STAGE} ${fitting(card.sides.length)}`}>
          {card.sides.map((side) => <Side key={side.key} card={card} side={side} busy={busy} redraw={redraw} selected={selected} boxed={tab === 'text' && BOXED.includes(r) ? r : ''} select={select}
            open={(next) => setTab((now) => (now === 'align' && next === 'text' ? now : next))}
            dragged={() => undo.length && setUndo([]) /* going back would take the drag back too */} />)}
          <p className={HINT}>
            Drag any text, logo or the QR code to adjust it. Hold Shift or Ctrl and click to select several texts. The dashed line is the 80 px safe margin; it is not printed.
          </p>
        </div>

        <div className="grid min-w-0 content-start gap-[12px]">
          {/* above the tabs: a warning must be seen whichever one is open */}
          <p role="status" className="flex gap-[10px] rounded-[4px] border border-terra bg-field p-[12px] text-[14px] leading-[20px]">
            <Info aria-hidden="true" className="mt-[1px] size-[18px] shrink-0 text-accent" />
            <span>{finalNote(ctx, card, limiter)}</span>
          </p>

          <Tabs value={tab} onValueChange={setTab} className="grid min-w-0 gap-[12px]">
            <TabsHighlight className="inset-0 rounded-[4px] bg-accent/15 shadow-[inset_0_0_0_1px_var(--color-accent)]">
              <TabsList aria-label="What to change" className="grid grid-cols-4 gap-[8px]">
                {Object.entries(TABS).map(([key, [label, Icon]]) => (
                  <TabsHighlightItem key={key} value={key}>
                    <TabsTrigger value={key} asChild>
                      <Button className="grid min-h-[64px] w-full cursor-pointer content-center justify-items-center gap-[4px] rounded-[4px] border border-line px-[4px] text-[12px] leading-[16px] font-medium text-ink transition-colors hover:border-accent data-[state=active]:border-transparent">
                        <Icon aria-hidden="true" className="size-[22px] text-accent" />
                        {label}
                      </Button>
                    </TabsTrigger>
                  </TabsHighlightItem>
                ))}
              </TabsList>
            </TabsHighlight>

            <div className="plaque min-w-0 p-[16px]">
            <TabsContents>
              <TabsContent value="text">
                <div className="grid min-w-0 gap-[16px] p-[4px]">
                {!it && <p className={HINT}>There is no text on this card to change.</p>}
                {it && (
                  <>
                <div role="group" aria-label="Field to change" className="grid grid-cols-2 gap-[8px]">
                  {roles.map((k) => {
                    const Icon = roleIcon(k)
                    return (
                      <Button key={k} type="button" aria-pressed={k === r} onClick={() => pick(k)} className={`${TILE} flex min-w-0 items-center gap-[10px] px-[10px] py-[6px] text-left`}>
                        <Icon aria-hidden="true" className="size-[20px] shrink-0 text-accent" />
                        <span className="min-w-0">
                          <span className="block text-[14px] leading-[18px] font-semibold">{ROLES[k]}</span>
                          <span className={`block truncate ${HINT}`}>{card.values[k] || 'Empty'}</span>
                        </span>
                      </Button>
                    )
                  })}
                </div>

                <Stepper label="Size (px)" min="8" step="1" value={Math.round(it.size)} commit={change((px) => setSize(card, r, px))} />
                <Range label="Size" output={it.capped ? 'at the margin limit' : ''} min={Math.max(8, Math.round(baseSize(it) * 0.4))} max={Math.round(baseSize(it) * 2)} step="1"
                  value={Math.round(it.size)} change={change((px) => setSize(card, r, px))} />

                {BOXED.includes(r) && (
                  <div className="grid gap-[8px]">
                    <Range label="Text box width (px)" output={`${boxWidth}`} min="200" max={widest} step="10" value={boxWidth} change={setWidth} />
                    <p className={HINT}>A narrower box moves the text onto more lines. The dashed box on the card shows it; it is not printed.</p>
                    {it.wrap > 0 && <Button type="button" className={BUTTON} onClick={() => setWidth(0)}><RotateCcw aria-hidden="true" />Automatic width</Button>}
                  </div>
                )}

                <div role="group" aria-label="Weight">
                  <p className={`mb-[4px] ${HINT}`}>Weight</p>
                  <div className="grid grid-cols-4 gap-[8px]">
                    {['', ...choices].map((w) => {
                      const on = w === '' ? !choices.includes(it.w) : it.w === w
                      return (
                        <Button key={w} type="button" aria-pressed={on} onClick={() => change((v) => setStyle(card, r, 'w', v))(+w)} className={`${TILE} grid min-h-[56px] content-center justify-items-center px-[2px]`}>
                          <span aria-hidden="true" className={`font-['Plus_Jakarta_Sans',sans-serif] text-[20px] leading-[24px] ${WEIGHT_CLASS[w] ?? ''}`}>Aa</span>
                          <span className="text-[11px] leading-[14px] text-mute">{w === '' ? 'Template' : WEIGHT_NAMES[w] ?? w}</span>
                        </Button>
                      )
                    })}
                  </div>
                </div>

                <Range label="Extra thickness" min="0" max="6" step="0.5" value={it.bold || 0} change={change((v) => setStyle(card, r, 'bold', v))} />
                <Range label="All text" output={`${Math.round(card.userScale * 100)}%`} min="50" max="180" value={Math.round(card.userScale * 100)} change={change((v) => (card.userScale = v / 100))} />
                <Switch label="Change all sizes together (same ratio)" checked={card.linked} change={change((on) => setLinked(ctx, card, on))} />
                <Button type="button" className={BUTTON} onClick={() => change(resetSizes)(card)}><RotateCcw aria-hidden="true" />Reset to default sizes</Button>
                  </>
                )}
                </div>
              </TabsContent>
              <TabsContent value="align">
                <div className="grid min-w-0 gap-[16px] p-[4px]">
                {!it && <p className={HINT}>There is no text on this card to change.</p>}
                {it && (
                  <>
                <p className={HINT}>Select two or more texts on the same side of the card to align them to each other.</p>
                <div role="group" aria-label="Texts to align" className="grid grid-cols-2 gap-[8px]">
                  {texts.map(({ side, it: t }, i) => {
                    const Icon = roleIcon(role(t)), on = selected.includes(t)
                    return (
                      <Button key={i} type="button" aria-pressed={on} onClick={() => select(t, true)} className={`${TILE} flex min-w-0 items-center gap-[8px] px-[10px] text-left text-[14px] leading-[18px]`}>
                        <Icon aria-hidden="true" className="size-[18px] shrink-0 text-accent" />
                        <span className="min-w-0 flex-1">{ROLES[role(t)]}{side.key === 'back' && ' (back)'}</span>
                        {on && <CircleCheck aria-hidden="true" className="size-[18px] shrink-0 text-accent motion-safe:animate-pop" />}
                      </Button>
                    )
                  })}
                </div>
                {Object.entries(ALIGN).map(([label, ways]) => (
                  <div key={label} role="group" aria-label={`${label}: the selected texts`} className="grid grid-cols-3 gap-[8px]">
                    <span className={`col-span-full ${HINT}`}>{label}</span>
                    {Object.entries(ways).map(([to, name]) => {
                      const Icon = ALIGN_ICONS[to]
                      return (
                        <Button key={to} type="button" disabled={!ready} onClick={() => lineUp(to)} className={`${BUTTON} min-h-[64px] !rounded-[12px] flex-col !gap-[4px] !text-[12px] [&>svg]:!size-[24px]`}>
                          <Icon aria-hidden="true" />{name}
                        </Button>
                      )
                    })}
                  </div>
                ))}
                <Button type="button" disabled={!undo.length} className={BUTTON} onClick={takeBack}><Undo2 aria-hidden="true" />Undo align</Button>
                  </>
                )}
                </div>
              </TabsContent>
              <TabsContent value="qr">
                <div className="grid min-w-0 gap-[16px] p-[4px]">
              <>
                <Switch label="Put the QR code on the design" checked={card.qr.on} change={(on) => setQr({ on })} />
                <Stepper label="QR width (cm)" min="1" max="4" step="0.1" value={card.qr.widthCm} commit={(v) => setQr({ widthCm: within(v, 1, 4, 1.3) })} />
                <Stepper label="Logo size (%)" min="40" max="200" step="5" value={Math.round(card.logoScale * 100)} commit={change((v) => (card.logoScale = within(v, 40, 200, 100) / 100))} />
              </>
                </div>
              </TabsContent>
              <TabsContent value="export">
                <div className="grid min-w-0 gap-[16px] p-[4px]">
              <Group title="Save your card">
                <Button type="button" className={`${BUTTON} min-h-[56px] !justify-start`} onClick={pdf}><FileDown aria-hidden="true" />PDF for the printer (CMYK)</Button>
                <Button type="button" className={`${BUTTON} min-h-[56px] !justify-start`} onClick={png}><Image aria-hidden="true" />Download PNG (screen)</Button>
                {people > 1 && <Button type="button" className={`${BUTTON} min-h-[56px] !justify-start`} onClick={pdfAll}><Files aria-hidden="true" />Download PDF for all {people} rows</Button>}
                <p className={HINT}>
                  The PDF uses CMYK inks, with near-black text in 100% black. The conversion does not use your printer's colour profile, so colours can shift: ask the printer for a proof first. No bleed is added.
                </p>
              </Group>
                </div>
              </TabsContent>
            </TabsContents>
            </div>
          </Tabs>
        </div>
      </fieldset>
      <Bar back={back} action={<Button type="button" disabled={busy} className={PRIMARY} onClick={pdf}><Download aria-hidden="true" /><span>Download<span className="max-[479px]:hidden"> print</span> PDF<span className="max-[479px]:hidden"> (CMYK)</span></span></Button>}>
        <p role="status" className={`flex items-center gap-[8px] ${report.bad ? 'text-bad' : ''}`}>
          {report.ok && <CircleCheck aria-hidden="true" className="size-[22px] shrink-0 text-accent motion-safe:animate-pop" />}
          {report.text}
        </p>
      </Bar>
    </section>
  )
}
