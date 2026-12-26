import { Effect } from './motion.jsx'
import { Button } from './motion.jsx'
import { ArrowLeft, Briefcase, Building2, FileCheck2, Globe, Mail, MapPin, Minus, Phone, Plus, Type, Upload, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

// the class lists and controls that the steps share
export const HINT = 'text-[13px] leading-[20px] text-mute'
export const PANEL = 'plaque p-[20px]'
export const HEAD = 'font-display text-[30px] leading-[32px] tracking-[0.5px] uppercase'
export const TEXT = 'max-w-[640px] text-[15px] leading-[22px]'
// one step: what is worked on to the left, the controls that change it in a column to the right
export const WORKSPACE = 'grid items-start gap-[16px] min-[960px]:grid-cols-[minmax(0,1fr)_360px]'
// the card stays in view beside long controls, and is no wider than lets every side fit the window
export const STAGE = 'grid w-full min-w-0 gap-[16px] justify-self-center min-[960px]:sticky min-[960px]:top-[80px]'
export const fitting = (sides) => sides > 1 ? 'min-[960px]:max-w-[max(440px,calc((100vh_-_264px)*0.9))]' : 'min-[960px]:max-w-[max(440px,calc((100vh_-_224px)*1.8))]'
export const INPUT = 'min-h-[44px] w-full rounded-[4px] border border-edge bg-field px-[10px] text-[15px] text-ink enabled:hover:border-accent'
const PRESS = 'inline-flex min-h-[44px] items-center justify-center gap-[8px] rounded-full border px-[18px] text-[15px] leading-[20px] transition-colors duration-150 enabled:cursor-pointer disabled:opacity-40 motion-reduce:transition-none [&>svg]:size-[18px] [&>svg]:shrink-0 '
export const BUTTON = PRESS + 'border-terra bg-transparent font-semibold text-ink [&>svg]:text-accent enabled:hover:border-accent enabled:hover:bg-accent/10 enabled:active:bg-accent/20'
export const PRIMARY = PRESS + 'border-red-deep bg-red-deep font-semibold text-[#fff3dc] shadow-[inset_0_0_0_2px_#c92a14,inset_0_0_0_3px_#f6e2bf] enabled:hover:brightness-110'
// a choice that is shown as a tile: pressed ones are tinted and ringed, so colour is not the only sign
export const TILE = 'min-h-[44px] cursor-pointer rounded-[4px] border border-line bg-field text-ink transition-colors duration-150 hover:border-accent motion-reduce:transition-none aria-pressed:border-accent aria-pressed:bg-accent/15 aria-pressed:shadow-[inset_0_0_0_1px_var(--color-accent)]'
export const ROLE_ICONS = { name: UserRound, title: Briefcase, company: Building2, phone: Phone, email: Mail, address: MapPin, web: Globe }
export const roleIcon = (r) => ROLE_ICONS[r] ?? Type
export function Field({ label, className = '', ...input }) {
  if (input.type === 'file') return <FileField label={label} className={className} {...input} />
  return (
    <label className={`block min-w-0 ${HINT} ${className}`}>
      {label}
      <input className={`mt-[4px] block ${INPUT} ${input.type === 'color' ? 'cursor-pointer py-[4px]' : ''}`} {...input} />
    </label>
  )
}

// the browser's own file button cannot be styled, so it lies unseen over this one and still takes the click,
// the dropped file and the keyboard
function FileField({ label, className, onChange, ...input }) {
  const [chosen, setChosen] = useState('')
  const Icon = chosen ? FileCheck2 : Upload
  return (
    <label className={`block min-w-0 ${HINT} ${className}`}>
      {label}
      <span className="group relative mt-[6px] flex min-h-[60px] items-center gap-[12px] rounded-[14px] border border-dashed border-edge bg-field p-[8px] transition-colors duration-150 hover:border-accent hover:bg-accent/10 has-focus-visible:outline-2 has-focus-visible:outline-accent motion-reduce:transition-none">
        <span aria-hidden="true" className={`grid size-[42px] shrink-0 place-items-center rounded-full border ${chosen ? 'border-accent bg-accent text-on-accent' : 'border-terra text-accent'}`}>
          <Effect key={chosen} fade zoom={{ initialScale: 0.4 }}><Icon className="size-[20px]" /></Effect>
        </span>
        <span aria-hidden="true" className="min-w-0 flex-1">
          <span className="block truncate text-[14px] leading-[20px] font-semibold text-ink">{chosen || `Choose ${input.multiple ? 'files' : 'a file'}`}</span>
          <span className="block text-[12px] leading-[16px]">{chosen ? 'Press to change it' : 'or drop it here'}</span>
        </span>
        <span aria-hidden="true" className="shrink-0 rounded-full bg-ink px-[16px] py-[7px] text-[13px] leading-[18px] font-semibold text-page max-[419px]:hidden">Browse</span>
        <input {...input} aria-label={label} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          onChange={(e) => {
            const { files } = e.target
            setChosen(files.length > 1 ? `${files.length} files` : files[0]?.name ?? '')
            onChange?.(e)
          }} />
      </span>
    </label>
  )
}

// React's onChange runs on every key, and a half-typed number is not a choice yet: this waits for the browser's own
// change event, and then shows the number that was really used
export function NumberField({ value, commit, ...rest }) {
  const label = useRef(null), latest = useRef(commit)
  useEffect(() => {
    latest.current = commit
    label.current.querySelector('input').value = value
  })
  useEffect(() => {
    const input = label.current.querySelector('input'), onNumber = () => latest.current(+input.value)
    input.addEventListener('change', onNumber)
    return () => input.removeEventListener('change', onNumber)
  }, [])
  return <span ref={label} className="block min-w-0"><Field type="number" {...rest} /></span>
}

export function Range({ label, output, change, ...input }) {
  return (
    <label className={`block min-w-0 ${HINT}`}>
      {label} <output className="tabular-nums">{output}</output>
      <input type="range" aria-label={label} className="mt-[4px] block h-[44px] w-full enabled:cursor-pointer" onChange={(e) => change(+e.target.value)} {...input} />
    </label>
  )
}

export function Switch({ label, checked, change, className = '', ...input }) {
  return (
    <label className={`flex min-h-[44px] cursor-pointer items-center gap-[8px] text-[15px] ${className}`}>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => change(e.target.checked)} {...input}
        className="relative h-[24px] w-[44px] shrink-0 cursor-pointer appearance-none rounded-[12px] bg-edge before:absolute before:top-[3px] before:left-[3px] before:h-[18px] before:w-[18px] before:rounded-[9px] before:bg-white before:transition-[left] checked:bg-accent checked:before:left-[23px]" />
      {label}
    </label>
  )
}

// radio buttons that look like one segmented control, so the keyboard works as it does on any radio group
export function Choice({ label, name, options, icons = {}, value, change }) {
  return (
    <fieldset className="min-w-0">
      <legend className={`mb-[4px] ${HINT}`}>{label}</legend>
      <div className="flex flex-wrap gap-[4px] rounded-[4px] border border-line bg-field p-[4px]">
        {Object.entries(options).map(([key, text]) => {
          const Icon = icons[key]
          return (
          <label key={key} className="gap-[8px] flex min-h-[44px] flex-[1_1_auto] cursor-pointer items-center justify-center rounded-[7px] px-[12px] py-[6px] text-center text-[14px] leading-[20px] hover:bg-accent/10 has-checked:bg-accent has-checked:font-semibold has-checked:text-on-accent has-focus-visible:outline-2 has-focus-visible:outline-accent">
            <input type="radio" name={name} value={key} checked={value === key} onChange={() => change(key)} className="sr-only" />
            {Icon && <Icon aria-hidden="true" className="size-[18px] shrink-0" />}
            {text}
          </label>
          )
        })}
      </div>
    </fieldset>
  )
}

// a titled group inside a column of controls; a line, not another box, parts it from the next one
export function Group({ title, children }) {
  return (
    <div className="grid min-w-0 gap-[12px] border-t border-line pt-[16px] first:border-t-0 first:pt-0">
      <h2 className={HEAD}>{title}</h2>
      {children}
    </div>
  )
}

// the way forward and back, with what is going on, always at the bottom of the window
export function Bar({ back, children, action }) {
  return (
    <div className="sticky bottom-0 z-[3] mt-auto mx-[calc(50%_-_50vw)] flex flex-wrap items-center gap-[12px] border-t border-terra bg-field px-[calc(50vw_-_50%)] py-[10px]">
      {back && <Button type="button" className={BUTTON} onClick={back}><ArrowLeft aria-hidden="true" />Back</Button>}
      {/* on a narrow window the words get their own line, and no line at all when there are none */}
      <div className="order-first min-w-0 basis-full text-[15px] leading-[22px] empty:hidden has-[p:empty]:hidden min-[640px]:order-none min-[640px]:flex-1 min-[640px]:basis-0 min-[640px]:empty:block min-[640px]:has-[p:empty]:block">{children}</div>
      <div className="ml-auto">{action}</div>
    </div>
  )
}

// a number with a button on each side to nudge it, and a box to type it
export function Stepper({ label, value, step, commit, min, max }) {
  const nudge = (by) => commit(Math.round((+value + by) * 100) / 100)
  return (
    <div className="flex min-w-0 items-end gap-[8px]">
      <Button type="button" aria-label={`Less: ${label}`} disabled={min !== undefined && +value <= +min} onClick={() => nudge(-step)} className={`${BUTTON} w-[44px] !px-0`}><Minus aria-hidden="true" /></Button>
      <div className="min-w-0 flex-1"><NumberField label={label} value={value} step={step} min={min} max={max} commit={commit} /></div>
      <Button type="button" aria-label={`More: ${label}`} disabled={max !== undefined && +value >= +max} onClick={() => nudge(+step)} className={`${BUTTON} w-[44px] !px-0`}><Plus aria-hidden="true" /></Button>
    </div>
  )
}

// where the pointer is, in the canvas's own pixels
export function at(canvas, e) {
  const r = canvas.getBoundingClientRect()
  return { x: Math.round(((e.clientX - r.left) * canvas.width) / r.width), y: Math.round(((e.clientY - r.top) * canvas.height) / r.height) }
}

export function save(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000) // some browsers start the download late
}
