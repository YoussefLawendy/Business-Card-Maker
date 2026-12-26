import { useEffect, useRef } from 'react'

// the class lists and controls that the steps share
export const HINT = 'text-[13px] leading-[20px] text-mute'
export const PANEL = 'rounded-[14px] border border-line bg-panel p-[16px] min-[640px]:p-[24px]'
export const INPUT = 'min-h-[44px] w-full rounded-[8px] border border-edge bg-panel px-[10px] text-[15px] text-ink enabled:hover:border-accent'
const PRESS = 'min-h-[44px] rounded-[8px] border border-accent px-[14px] text-[15px] enabled:cursor-pointer disabled:opacity-50 '
export const BUTTON = PRESS + 'text-accent enabled:hover:bg-accent/10 enabled:active:bg-accent/20'
export const PRIMARY = PRESS + 'bg-accent font-semibold text-on-accent enabled:hover:border-accent-strong enabled:hover:bg-accent-strong'
const FILE = 'cursor-pointer py-[5px] file:mr-[12px] file:min-h-[32px] file:cursor-pointer file:rounded-[6px] file:border-0 file:bg-accent/10 file:px-[12px] file:text-accent hover:file:bg-accent/20'

export function Field({ label, className = '', ...input }) {
  return (
    <label className={`block min-w-0 ${HINT} ${className}`}>
      {label}
      <input className={`mt-[4px] block ${INPUT} ${input.type === 'file' ? FILE : input.type === 'color' ? 'cursor-pointer py-[4px]' : ''}`} {...input} />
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
      <input type="range" className="mt-[4px] block h-[44px] w-full enabled:cursor-pointer" onChange={(e) => change(+e.target.value)} {...input} />
    </label>
  )
}

export function Switch({ label, checked, change, className = '', ...input }) {
  return (
    <label className={`flex min-h-[44px] cursor-pointer items-center gap-[8px] text-[15px] ${className}`}>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => change(e.target.checked)} {...input}
        className="relative h-[24px] w-[44px] shrink-0 cursor-pointer appearance-none rounded-[12px] bg-mute before:absolute before:top-[3px] before:left-[3px] before:h-[18px] before:w-[18px] before:rounded-[9px] before:bg-white before:transition-[left] checked:bg-accent checked:before:left-[23px]" />
      {label}
    </label>
  )
}

export function Choice({ label, name, options, value, change }) {
  return (
    <fieldset>
      <legend className={HINT}>{label}</legend>
      <div className="flex flex-wrap gap-x-[24px]">
        {Object.entries(options).map(([key, text]) => (
          <label key={key} className="flex min-h-[44px] cursor-pointer items-center gap-[8px] text-[15px]">
            <input type="radio" name={name} value={key} checked={value === key} onChange={() => change(key)} className="h-[20px] w-[20px] cursor-pointer" />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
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
