import { useReducer, useRef, useState } from 'react'
import { cardSize } from './core/card.js'
import { DEFAULT_FONT } from './core/fonts.js'
import { DEFAULT_QR } from './core/qr.js'
import Content from './steps/Content.jsx'
import Design from './steps/Design.jsx'

const STEPS = ['Design', 'Dynamic content', 'Details and QR', 'Final check']

const newCard = () => ({
  size: cardSize(), sides: [], values: {}, font: DEFAULT_FONT, faces: [], userScale: 1, linked: true,
  qr: DEFAULT_QR, code: null, logo: null, logoScale: 1,
})

export default function App() {
  // the core functions write their results on the card itself, so it is one object and redraw shows the change
  const card = useRef(null)
  card.current ??= newCard()
  const [, redraw] = useReducer((n) => n + 1, 0)
  const [step, setStep] = useState(1)
  const [message, setMessage] = useState('')
  // one job at a time: a second file, or a move to the next step, must not start before the first is done
  const queue = useRef(Promise.resolve())
  const run = (job) => {
    queue.current = queue.current.then(job).catch((e) => {
      console.error(e)
      setMessage('Something went wrong while reading the card. Try again.')
    }).finally(redraw)
  }
  const go = (n) => {
    if (n === 1) return setStep(1)
    run(() => {
      if (card.current.sides.some((s) => s.key === 'front')) setStep(n)
      else setMessage('Upload the front of a template first.')
    })
  }

  return (
    <main className="mx-auto max-w-[980px] px-[16px] py-[24px]">
      <h1 className="mb-[12px] text-[24px] leading-[32px] font-bold">Contact QR Maker</h1>
      <nav aria-label="Steps" className="mb-[16px] flex flex-wrap gap-[8px]">
        {/* shortcut: steps 3 and 4 are not built yet, enable them here when they are */}
        {STEPS.map((name, i) => (
          <button key={name} type="button" disabled={i > 1} aria-current={i + 1 === step ? 'step' : undefined} onClick={() => go(i + 1)}
            className="min-h-[44px] rounded-[8px] border border-accent px-[14px] text-[15px] text-accent disabled:opacity-40 aria-[current]:bg-accent aria-[current]:text-on-accent">
            {i + 1}. {name}
          </button>
        ))}
      </nav>
      {/* hidden, not removed: the chosen files stay in their inputs */}
      <div hidden={step !== 1}>
        <Design card={card.current} run={run} message={message} setMessage={setMessage} next={() => go(2)} />
      </div>
      {step === 2 && <Content card={card.current} message={message} redraw={redraw} />}
    </main>
  )
}
