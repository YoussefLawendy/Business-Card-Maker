// the app's animations, all on Animate UI (https://animate-ui.com), which also stills them for reduced motion
import { Button } from '@animate-ui/react/primitives/buttons/button'
import { Effect } from '@animate-ui/react/primitives/effects/effect'

export { Button, Effect }

// comes up into place as it is scrolled to; goes around one element and adds none of its own
export function Reveal({ children, delay }) {
  return <Effect asChild inView fade slide={{ offset: 32 }} delay={delay}>{children}</Effect>
}
