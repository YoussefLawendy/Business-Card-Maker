import { Button } from './motion.jsx'
import { motionTokens } from '@animate-ui/react/utils/motion'
import { MotionConfig, motion } from 'motion/react'
import { Check, PencilRuler, QrCode, ScanSearch, Upload } from 'lucide-react'
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { cardSize } from './core/card.js'
import { DEFAULT_FONT } from './core/fonts.js'
import { DEFAULT_QR, updateCode } from './core/qr.js'
import logo from './assets/logo.png'
import ErrorDialog from './ErrorDialog.jsx'
import Hero from './Hero.jsx'
import Content from './steps/Content.jsx'
import Design from './steps/Design.jsx'
import Details from './steps/Details.jsx'
import Final from './steps/Final.jsx'

const STEPS = ['Design', 'Dynamic content', 'Details and QR', 'Final check']

const ICONS = [Upload, ScanSearch, QrCode, PencilRuler]

// opacity only: a moved box would carry the bottom bar with it
const fade = (on) => ({ initial: { opacity: 0 }, animate: { opacity: on ? 1 : 0 }, transition: { duration: on ? 0.35 : 0 } })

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
  // extra: a title for the pop-up, detail when it should say something else than the line on the page, and need: 'front'
  const say = (text, bad = false, extra) => setMessage({ text, bad, ...extra })
  const [jobs, setJobs] = useState(0)
  const nav = useRef(null)
  // where the line under the step's name goes, measured inside the nav so that scrolling the page cannot move it
  const [line, setLine] = useState(null)
  useLayoutEffect(() => {
    const measure = () => {
      const b = nav.current.children[step - 1]
      setLine({ x: b.offsetLeft, y: b.offsetTop + b.offsetHeight - 3, width: b.offsetWidth })
    }
    measure()
    const watch = new ResizeObserver(measure) // the names change width with the window and when the font arrives
    for (const el of nav.current.children) watch.observe(el)
    return () => watch.disconnect()
  }, [step])
  // the text under the app is in index.html, for search engines and first visitors; it would be in the way later
  useEffect(() => { document.getElementById('about').hidden = step !== 1 }, [step])
  // one job at a time: a second file, or a move to the next step, must not start before the first is done
  const queue = useRef(Promise.resolve())
  const run = (job) => {
    setJobs((n) => n + 1)
    queue.current = queue.current.then(job).catch((e) => {
      console.error(e)
      say('Something went wrong while reading the card. Try again.', true, { title: 'The card was not read' })
    }).finally(() => {
      setJobs((n) => n - 1)
      redraw()
    })
  }
  // the button that was pressed can be hidden with its step, and the page can be far down: go to the step's name
  const show = (n) => {
    if (n > 2) updateCode(card.current) // the design behind the code can have changed
    setStep(n)
    nav.current.children[n - 1].focus({ preventScroll: true })
    window.scrollTo(0, 0) // the header stays in view, so focusing it does not move the page
  }
  // the line on the page stays when the pop-up only had something to add to it
  const closeError = () => setMessage((m) => ({ text: m.detail ? m.text : '', bad: false }))
  const toUploads = () => {
    closeError()
    setStep(1)
    // after the pop-up has gone, which gives the focus back to what opened it
    setTimeout(() => {
      const box = document.getElementById('uploads')
      box.focus({ preventScroll: true })
      box.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    })
  }
  const go = (n) => {
    if (n === 1) return show(1)
    run(() => {
      if (card.current.sides.some((s) => s.key === 'front')) show(n)
      else say('Upload the front of a template first.', true, { title: 'No template yet', need: 'front' })
    })
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex min-h-screen flex-col">
      <motion.header initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={motionTokens.spring.entrance}
        className="border-b border-terra/60 bg-page/95 min-[960px]:sticky min-[960px]:top-0 min-[960px]:z-[3]">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-[8px] px-[16px] py-[9px]">
          <h1 className="flex w-full items-center justify-center gap-[8px] font-serif text-[26px] leading-[32px] font-semibold min-[640px]:w-auto"><img src={logo} alt="" width="40" height="40" className="size-[40px]" />Business Card Maker</h1>
          <nav ref={nav} aria-label="Steps" className="relative grid w-full grid-cols-2 gap-[4px] min-[640px]:flex min-[640px]:w-auto">
            {STEPS.map((name, i) => {
              const done = i + 1 < step, Icon = done ? Check : ICONS[i]
              return (
              <Button key={name} type="button" aria-current={i + 1 === step ? 'step' : undefined} onClick={() => go(i + 1)}
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-[6px] relative px-[6px] text-[12px] leading-[16px] font-semibold tracking-[1px] text-mute uppercase transition-colors duration-150 not-aria-[current]:hover:text-ink aria-[current]:text-red min-[640px]:gap-[8px] min-[640px]:px-[12px]">
                <Icon key={done ? 'done' : 'todo'} aria-hidden="true" className={`size-[18px] shrink-0 ${done ? 'text-accent motion-safe:animate-pop' : ''}`} />
                {i + 1}. {name}
              </Button>
              )
            })}
            {line && <motion.span aria-hidden="true" initial={false} animate={line} transition={motionTokens.spring.selection} className="absolute top-0 left-0 h-[3px] bg-red" />}
          </nav>
        </div>
      </motion.header>
      <main className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col px-[16px] pt-[16px]">
        <Hero step={step} />
        {/* hidden, not removed: the chosen files stay in their inputs */}
        <motion.div hidden={step !== 1} {...fade(step === 1)} className="flex flex-1 flex-col gap-[16px]">
          <Design card={card.current} run={run} busy={jobs > 0} message={message} say={say} next={() => go(2)} />
        </motion.div>
        {step === 2 && <motion.div {...fade(true)} className="flex flex-1 flex-col"><Content card={card.current} message={message} redraw={redraw} back={() => go(1)} next={() => go(3)} /></motion.div>}
        <motion.div hidden={step !== 3} {...fade(step === 3)} className="flex flex-1 flex-col gap-[16px]">
          <Details card={card.current} shown={step === 3} redraw={redraw} back={() => go(2)} next={() => go(4)} />
        </motion.div>
        {step === 4 && <motion.div {...fade(true)} className="flex flex-1 flex-col"><Final card={card.current} run={run} busy={jobs > 0} redraw={redraw} back={() => go(3)} /></motion.div>}
      </main>
      <ErrorDialog message={message} close={closeError} upload={message.need === 'front' ? toUploads : null} />
    </div>
    </MotionConfig>
  )
}
