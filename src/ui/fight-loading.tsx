import { animate } from 'motion/mini'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from './reduced-motion'
import { TRAP } from './trap'

export interface FightLoadingProps {
  /** Everything has come, or what has not cannot: the loading screen goes. */
  ready: boolean
  /** What it holds: nothing on the top screen, the loading screen's mark on the bottom one (`LoadingMark`). */
  children?: ReactNode
}

/**
 * A fight's loading screen over one of its two screens (decisions 526, 530 and 558): after the fight's entry, while its scene
 * and its Pokémon's pictures have not all come, both screens are the app's loading screen, the menu's black on both, the
 * rocking ball on the bottom one, over everything the fight's screens hold. Given to a `Screen` as its `cover`. Once everything
 * has come both screens come back from black as the entry itself ends; with reduced motion, at once.
 */
export function FightLoading({ ready, children }: FightLoadingProps) {
  const still = usePrefersReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  // Whether it is gone: it goes once its way out has played, and a new wait brings it back.
  const [gone, setGone] = useState(ready)
  const [waitedFor, setWaitedFor] = useState(ready)
  if (waitedFor !== ready) {
    setWaitedFor(ready)
    if (!ready) setGone(false)
  }
  useEffect(() => {
    const cover = box.current
    if (!ready || still || !cover) return
    let alive = true
    void animate(cover, { opacity: [1, 0] }, { duration: TRAP.fade, ease: 'linear' }).finished.then(() => {
      if (alive) setGone(true)
    })
    return () => {
      alive = false
    }
  }, [ready, still])

  if (gone || (ready && still)) return null
  return (
    <div ref={box} className="dn-fight-loading">
      {children}
    </div>
  )
}
