import { Button } from './motion.jsx'
import { ArrowDown } from 'lucide-react'
import night from './assets/night.webp'
import { Effect } from './motion.jsx'
import { PRIMARY } from './ui.jsx'

const LINES = [
  ['Your template', 'every name on it'], ['Check what', 'was found'],
  ['Add your', 'details and QR'], ['One last look', 'before it prints'],
]

// the step's headline; the first step, which has nothing to show yet, opens on the whole coast
export default function Hero({ step }) {
  const [first, second] = LINES[step - 1]
  if (step > 1)
    return (
      <h2 className="mb-[16px] text-center font-display text-[40px] leading-[44px] tracking-[0.5px] uppercase min-[640px]:text-[56px] min-[640px]:leading-[58px]">
        {first} <span className="text-red">{second}</span>
      </h2>
    )
  return (
    <div className="relative mx-[calc(50%_-_50vw)] mt-[-16px] mb-[16px] h-[90vh] min-h-[600px]">
      <Coast />
      <div className="relative mx-auto max-w-[1360px] px-[16px] pt-[48px] min-[960px]:pt-[12vh]">
        <div className="mx-auto grid max-w-[720px] justify-items-center gap-[18px] px-[20px] py-[32px] text-center min-[640px]:px-[40px] min-[640px]:py-[40px]">
          <Effect fade slide={{ offset: 32 }}>
          <h2 className="font-display text-[56px] leading-[58px] uppercase min-[640px]:text-[92px] min-[640px]:leading-[92px]">
            <span className="block">{first}</span>
            <span className="block text-red">{second}</span>
          </h2>
          </Effect>
          <Effect fade slide={{ offset: 32 }} delay={120}>
          <p className="max-w-[440px] text-[16px] leading-[24px]">
            Upload your card template. Its text, logo and QR code are found, so that yours can go in the same places.
          </p>
          </Effect>
          <Effect fade slide={{ offset: 32 }} delay={240}>
          <Button type="button" className={`${PRIMARY} min-h-[52px] !px-[28px] !text-[17px]`} onClick={start}>
            Create your business card<ArrowDown aria-hidden="true" />
          </Button>
          </Effect>
        </div>
      </div>
    </div>
  )
}

// one drawing, so the light stays on the lamp however the picture is cropped
function Coast() {
  return (
    <svg viewBox="0 0 2400 1300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="beam" gradientUnits="userSpaceOnUse" x1="2035" x2="1335">
          <stop offset="0" stopColor="#fff0c8" stopOpacity=".6" />
          <stop offset="1" stopColor="#fff0c8" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="flare">
          <stop offset=".25" stopColor="#fff0c8" stopOpacity=".9" />
          <stop offset="1" stopColor="#fff0c8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <image href={night} width="2400" height="1300" />
      <path d="M2035 628L1335 528Q1251 628 1335 728Z" fill="url(#beam)" />
      <circle cx="2035" cy="628" r="34" fill="url(#flare)" />
      <circle cx="2035" cy="628" r="14" fill="#fff0c8" />
    </svg>
  )
}

// down to the uploads, with the keyboard going along
function start() {
  const uploads = document.getElementById('uploads')
  uploads.focus({ preventScroll: true })
  uploads.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
