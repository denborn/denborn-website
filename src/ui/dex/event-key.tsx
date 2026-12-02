import { motion, usePresence } from 'motion/react'
import { type ReactNode, useEffect } from 'react'
import { useDsUnit } from '../Screen'
import { DURATION, EASE } from '../motion'
import { usePrefersReducedMotion } from '../reduced-motion'
import { DexKey, type DexKeyProps } from './keys'

export interface EventKeyProps {
  /** Its picture, before its word. */
  picture?: ReactNode
  /** The colour it is lit in. */
  tone: NonNullable<DexKeyProps['tone']>
  onClick: () => void
  disabled?: boolean
  /** Its word. */
  children: ReactNode
}

/** How far above its place it comes from and goes back to, in DS pixels: out of the screen, over its top edge. */
const ABOVE = 56

/**
 * An event of a session, as a large key in the opening over the hub's options
 * (decisions 360 and 361): something the game master set off (a rest at the
 * Pokémon Center, what an encounter gave, what was given or taken by hand),
 * for the player to open. It drops in from over the screen's top edge and
 * lands with a small overshoot, as the games bring a banner in; taken away, it
 * goes back up. Inside an `AnimatePresence`, with a key. With reduced motion
 * it is there, and gone, at once.
 */
export function EventKey({ picture, tone, onClick, disabled = false, children }: EventKeyProps) {
  const unit = useDsUnit()
  const reduced = usePrefersReducedMotion()
  const [here, gone] = usePresence()
  // With nothing to move it out, it is taken away at once.
  useEffect(() => {
    if (!here && reduced) gone()
  }, [here, gone, reduced])
  const above = -ABOVE * unit
  return (
    <motion.span
      className="dn-event"
      initial={reduced ? false : { y: above }}
      animate={here ? { y: 0, transition: { duration: DURATION.move, ease: EASE.snap } } : { y: above, transition: { duration: DURATION.quick, ease: EASE.in } }}
      onAnimationComplete={() => {
        if (!here) gone()
      }}
      inert={!here}
    >
      <DexKey large tone={tone} disabled={disabled} onClick={onClick}>
        {picture !== undefined && (
          <span className="dn-event__picture" aria-hidden="true">
            {picture}
          </span>
        )}
        <span className="dn-event__word">{children}</span>
      </DexKey>
    </motion.span>
  )
}
