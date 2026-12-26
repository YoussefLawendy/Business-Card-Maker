import { Reveal } from '../motion.jsx'
import { Button } from '../motion.jsx'
import { ArrowRight, ChevronLeft, ChevronRight, Circle, CircleDashed, Download, Grip, Square, Squircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { setValues } from '../core/card.js'
import { drawCode } from '../core/draw.js'
import { readImage, trim } from '../core/image.js'
import { qrSide, updateCode } from '../core/qr.js'
import { SAMPLE, readSheet } from '../core/sheet.js'
import { BUTTON, Bar, Choice, Field, Group, HINT, PANEL, PRIMARY, Switch, WORKSPACE, roleIcon, save } from '../ui.jsx'

const DETAILS = [
  ['name', 'Full name'], ['title', 'Position'], ['company', 'Company'], ['phone', 'Mobile (start with +20)', 'tel'],
  ['email', 'Email', 'email'], ['web', 'Website'], ['address', 'Address'],
]

export default function Details({ card, shown, redraw, back, next }) {
  const [sheetMessage, setSheetMessage] = useState({ text: 'Columns: Name, Position, Company, Mobile, Email, Address, Website.' })
  const [logoMessage, setLogoMessage] = useState('')
  const code = useRef(null), { qr, sheet, row } = card

  useEffect(() => {
    if (shown) drawCode(code.current, card, qrSide(card))
  })

  const update = () => {
    updateCode(card)
    redraw()
  }
  const type = (values) => {
    setValues(card, values)
    update()
  }
  const setQr = (change) => {
    card.qr = { ...qr, ...change }
    update()
  }
  const showRow = (n) => {
    card.row = (n + card.sheet.length) % card.sheet.length
    type(card.sheet[card.row])
  }

  const pickSheet = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setSheetMessage({ text: 'Reading the sheet.' })
    try {
      const { people, message } = await readSheet(file)
      card.sheet = people
      setSheetMessage({ text: message })
      showRow(0)
    } catch (error) {
      console.error(error)
      card.sheet = []
      setSheetMessage({ text: 'The sheet was not read. Use .xlsx or .csv with a header row such as Name, Position, Mobile, Email.', bad: true })
      redraw()
    }
  }
  const pickLogo = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    try {
      card.logo = trim(await readImage(file))
      setLogoMessage('')
    } catch {
      card.logo = null
      setLogoMessage('The logo could not be opened. Use a PNG or JPG.')
    }
    redraw()
  }

  return (
    <>
    <Reveal>
    <section className={WORKSPACE}>
      <div className={`${PANEL} grid min-w-0 gap-[24px]`}>
        <Group title="Fill from a sheet (optional)">
          <div>
          <Field label="Excel or CSV file, one person per row" type="file" accept=".xlsx,.csv" onChange={pickSheet} />
          <p role="status" className={`my-[8px] text-[13px] leading-[20px] ${sheetMessage.bad ? 'text-bad' : 'text-mute'}`}>{sheetMessage.text}</p>
          <div className="flex flex-wrap items-center gap-[8px]">
            {sheet.length > 1 && <Button type="button" className={BUTTON} onClick={() => showRow(row - 1)}><ChevronLeft aria-hidden="true" />Previous row</Button>}
            {sheet.length > 0 && <span role="status" className="px-[4px] text-[15px] tabular-nums">Row {row + 1} of {sheet.length}</span>}
            {sheet.length > 1 && <Button type="button" className={BUTTON} onClick={() => showRow(row + 1)}>Next row<ChevronRight aria-hidden="true" /></Button>}
            <Button type="button" className={BUTTON} onClick={() => save(new Blob([SAMPLE], { type: 'text/csv' }), 'cards-sample.csv')}><Download aria-hidden="true" />Download sample sheet</Button>
          </div>
          </div>
        </Group>

        <Group title="Logo and details">
          <div>
          <Field label="Your full logo, symbol and name in one image (transparent PNG)" type="file" accept="image/*" onChange={pickLogo} />
          <p role="status" className="mt-[4px] text-[13px] leading-[20px] text-bad">{logoMessage}</p>
          <div className="mt-[12px] grid gap-[12px] min-[640px]:grid-cols-2">
            {DETAILS.map(([key, label, kind = 'text']) => {
              const Icon = roleIcon(key)
              return (
              <Field key={key} label={<span className="flex items-center gap-[6px]"><Icon aria-hidden="true" className="size-[14px]" />{label}</span>} type={kind} value={card.typed[key] ?? ''} onChange={(e) => type({ [key]: e.target.value })}
                className={key === 'address' ? 'min-[640px]:col-span-2' : ''} />
              )
            })}
          </div>
          </div>
        </Group>

        <Group title="QR code">
          <Choice label="QR shape" name="shape" icons={{ square: Square, circle: Circle }} value={qr.shape} change={(shape) => setQr({ shape })} options={{ square: 'Square (the code only, no decoration)', circle: 'Circle' }} />
          {qr.shape === 'circle' && (
            <Choice label="Circle style" name="style" icons={{ faded: CircleDashed, full: Circle }} value={qr.style} change={(style) => setQr({ style })}
              options={{ faded: 'Faded decoration (the code stands out)', full: 'Full circle (all dots the same)' }} />
          )}
          <Choice label="Dot style" name="dots" icons={{ dots: Grip, rounded: Squircle, square: Square }} value={qr.dots} change={(dots) => setQr({ dots })} options={{ dots: 'Dots', rounded: 'Rounded', square: 'Square' }} />
          <Choice label="Eye style" name="eyes" icons={{ square: Square, rounded: Squircle, circle: Circle }} value={qr.eyes} change={(eyes) => setQr({ eyes })} options={{ square: 'Square Eyes', rounded: 'Rounded Eyes', circle: 'Circle Eyes' }} />
          <div>
            <Switch label="Also put address and website in the QR (smaller dots)" checked={qr.extra} change={(extra) => setQr({ extra })} />
            <Switch label="Match the QR colour to the card" checked={qr.match} change={(match) => setQr({ match, fill: qr.fill && !match })} />
            <Switch label="Solid background behind the code" checked={qr.fill} change={(fill) => setQr({ fill, match: qr.match && !fill })} />
          </div>
          <div className="grid max-w-[360px] grid-cols-2 gap-[12px]">
            <Field label="QR colour" type="color" value={qr.fg} onChange={(e) => setQr({ fg: e.target.value, match: false })} />
            <Field label="Background colour" type="color" value={qr.bg} onChange={(e) => setQr({ bg: e.target.value, match: false, fill: true })} />
          </div>
        </Group>
      </div>

      {/* first on a narrow window, so the code is seen before the long form */}
      <div className={`${PANEL} order-first grid content-start gap-[12px] min-[960px]:order-none min-[960px]:sticky min-[960px]:top-[80px]`}>
        <canvas ref={code} width="840" height="840" role="img" aria-label="Your QR code on the card" className="h-auto w-full max-w-[200px] justify-self-center rounded-[8px] border border-line min-[960px]:max-w-[320px]" />
        <p role="status" className={`text-center ${HINT}`}>{card.codeNote}</p>
      </div>
    </section>
    </Reveal>
    <Bar back={back} action={<Button type="button" onClick={next} className={PRIMARY}>Next: final check<ArrowRight aria-hidden="true" /></Button>} />
    </>
  )
}
