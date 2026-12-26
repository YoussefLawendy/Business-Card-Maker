// An error as a pop-up, in the style of the first screen: what happened, what to do, and one button that does it.
import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Button, Effect } from './motion.jsx'
import { BUTTON, HEAD, PRIMARY, TEXT } from './ui.jsx'

// the lighthouse looks for a card that is not there
function Lost() {
  return (
    <svg viewBox="0 0 320 170" aria-hidden="true" className="block h-auto w-full rounded-[8px] bg-field">
      <circle cx="48" cy="38" r="18" className="fill-ink" />
      <path d="M254 66 L62 48 L62 118 Z" className="fill-accent/20" />
      <rect x="62" y="56" width="92" height="54" rx="4" strokeDasharray="7 6" strokeWidth="2" className="fill-none stroke-ink" />
      <text x="108" y="93" textAnchor="middle" className="fill-accent font-display text-[32px]">?</text>
      <path d="M212 136 Q232 98 262 96 Q292 94 320 108 V170 H196 Z" className="fill-terra" />
      <path d="M244 100 L248 70 H262 L266 100 Z" className="fill-ink" />
      <path d="M246 87 H264 L265 94 H245 Z" className="fill-red" />
      <rect x="248" y="59" width="14" height="11" className="fill-accent-strong" />
      <path d="M245 59 L255 49 L265 59 Z" className="fill-red" />
      <path d="M0 136 H320 V170 H0 Z" className="fill-page/80" />
      <path d="M84 146 H142 L128 159 H98 Z M98 144 L113 124 L113 144 Z" className="fill-ink" />
      <path d="M117 144 V128 L131 144 Z" className="fill-accent" />
      <path d="M14 150 h30 M54 162 h44 M150 154 h36 M196 164 h50 M22 164 h18 M272 156 h26" strokeWidth="2" strokeLinecap="round" className="stroke-line" />
    </svg>
  )
}

export default function ErrorDialog({ message, close, upload }) {
  const box = useRef(null)
  const open = message.bad
  useEffect(() => {
    if (open && !box.current.open) box.current.showModal()
    else if (!open && box.current.open) box.current.close()
  }, [open, message])

  return (
    // Esc closes it through onClose; a press outside the box is a press on the dialog itself
    <dialog ref={box} aria-labelledby="error-title" aria-describedby="error-text" onClose={() => open && close()} onClick={(e) => e.target === box.current && close()}
      className="m-auto w-[calc(100%_-_8px)] max-w-[444px] bg-transparent p-[12px] text-ink backdrop:bg-page/80">
      {open && (
        <Effect fade zoom={{ initialScale: 0.92 }}>
          <div className="plaque relative grid justify-items-center gap-[12px] p-[20px] text-center">
            <Button type="button" aria-label="Close" onClick={close} className="absolute top-[28px] right-[28px] grid size-[44px] cursor-pointer place-items-center rounded-full border border-line bg-page/80 text-ink hover:border-accent">
              <X aria-hidden="true" className="size-[20px]" />
            </Button>
            <Lost />
            <h2 id="error-title" className={HEAD}>{message.title ?? 'That did not work'}</h2>
            <p id="error-text" className={TEXT}>{message.detail || message.text}</p>
            {upload
              ? <Button type="button" autoFocus className={PRIMARY} onClick={upload}>Upload a template</Button>
              : <Button type="button" autoFocus className={BUTTON} onClick={close}>OK</Button>}
          </div>
        </Effect>
      )}
    </dialog>
  )
}
