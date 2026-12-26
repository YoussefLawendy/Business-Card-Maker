import { useReducer, useRef, useState } from 'react'
import { cardSize } from './core/card.js'
import { DEFAULT_FONT } from './core/fonts.js'
import { DEFAULT_QR, updateCode } from './core/qr.js'
import Content from './steps/Content.jsx'
import Design from './steps/Design.jsx'
import Details from './steps/Details.jsx'
import Final from './steps/Final.jsx'

const STEPS = ['Design', 'Dynamic content', 'Details and QR', 'Final check']

const newCard = () => ({
  size: cardSize(), sides: [], typed: {}, values: {}, font: DEFAULT_FONT, faces: [], userScale: 1, linked: true,
  qr: DEFAULT_QR, code: null, codeNote: '', logo: null, logoScale: 1, sheet: [], row: 0,
})

export default function App() {
  // the core functions write their results on the card itself, so it is one object and redraw shows the change
  const card = useRef(null)
  card.current ??= newCard()
  const [, redraw] = useReducer((n) => n + 1, 0)
  const [step, setStep] = useState(1)
  const [message, setMessage] = useState({ text: '', bad: false })
  const say = (text, bad = false) => setMessage({ text, bad })
  const [jobs, setJobs] = useState(0)
  const nav = useRef(null)
  // one job at a time: a second file, or a move to the next step, must not start before the first is done
  const queue = useRef(Promise.resolve())
  const run = (job) => {
    setJobs((n) => n + 1)
    queue.current = queue.current.then(job).catch((e) => {
      console.error(e)
      say('Something went wrong while reading the card. Try again.', true)
    }).finally(() => {
      setJobs((n) => n - 1)
      redraw()
    })
  }
  // the button that was pressed can be hidden with its step, and the page can be far down: go to the step's name
  const show = (n) => {
    if (n > 2) updateCode(card.current) // the design behind the code can have changed
    setStep(n)
    nav.current.children[n - 1].focus()
  }
  const go = (n) => {
    if (n === 1) return show(1)
    run(() => {
      if (card.current.sides.some((s) => s.key === 'front')) show(n)
      else say('Upload the front of a template first.', true)
    })
  }

  return (
    <main className="mx-auto max-w-[980px] px-[16px] py-[24px]">
      <h1 className="mb-[12px] text-[24px] leading-[32px] font-bold">Contact QR Maker</h1>
      <nav ref={nav} aria-label="Steps" className="mb-[16px] grid grid-cols-2 gap-[8px] min-[640px]:flex">
        {STEPS.map((name, i) => (
          <button key={name} type="button" aria-current={i + 1 === step ? 'step' : undefined} onClick={() => go(i + 1)}
            className="min-h-[44px] rounded-[8px] border border-accent px-[10px] text-[15px] text-accent cursor-pointer not-aria-[current]:hover:bg-accent/10 aria-[current]:bg-accent aria-[current]:font-semibold aria-[current]:text-on-accent min-[640px]:px-[14px]">
            {i + 1}. {name}
          </button>
        ))}
      </nav>
      {/* hidden, not removed: the chosen files stay in their inputs */}
      <div hidden={step !== 1}>
        <Design card={card.current} run={run} busy={jobs > 0} message={message} say={say} next={() => go(2)} />
      </div>
      {step === 2 && <Content card={card.current} message={message} redraw={redraw} next={() => go(3)} />}
      <div hidden={step !== 3}>
        <Details card={card.current} shown={step === 3} redraw={redraw} next={() => go(4)} />
      </div>
      {step === 4 && <Final card={card.current} run={run} busy={jobs > 0} redraw={redraw} />}
    </main>
  )
}
