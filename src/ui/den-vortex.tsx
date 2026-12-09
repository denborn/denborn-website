import { usePresence } from 'motion/react'
import { useEffect, useRef } from 'react'
import { TITLE_DEN, TITLE_PLAIN } from '../data/sprites'
import { VORTEX, rowsLeft, rowsRisen, swirlsAt } from './vortex'

/** The pinks of the den's light, from the brightest: the near side of a strand, its sides, its far side. */
const TONES = ['--dn-den-light-0', '--dn-den-light-1', '--dn-den-light-3'] as const

/** The foot of the light's middle, on whole pixels of the scene: what the strands wind round. */
const FOOT = { x: Math.round((TITLE_DEN.light.left + TITLE_DEN.light.right) / 2), y: TITLE_DEN.light.foot }

export interface DenVortexProps {
  /** The half of each turn drawn here: behind the light, or before it. The scene lays one on each side of the light. */
  side: 'behind' | 'before'
  /** Nothing moves: the strands stand as they are at the first moment. */
  still: boolean
  /** The den turned to its rage while it was shown: the strands climb its light from the foot. A den that comes raging has them whole. */
  rises: boolean
}

/**
 * The swirls of the raging den (decision 587): strands winding up its light,
 * drawn on a sheet of the scene's own pixels, one sheet behind the light and
 * one before it, so that each strand goes round it. Given to the scene with a
 * key, inside an `AnimatePresence`: when it is no longer given, the strands
 * sink back into the pit before it goes (decision 572). Decoration.
 */
export function DenVortex({ side, still, rises }: DenVortexProps) {
  const sheet = useRef<HTMLCanvasElement>(null)
  const [here, gone] = usePresence()
  /** When the strands started and when the rage began to leave, on the page's clock; how many rows they had climbed last, and at that leaving. */
  const run = useRef<{ began?: number; left?: number; rows: number; from?: number }>({ rows: 0 })

  useEffect(() => {
    const canvas = sheet.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) {
      if (!here) gone()
      return
    }
    const style = getComputedStyle(canvas)
    const tones = TONES.map((token) => style.getPropertyValue(token).trim())
    const draw = (elapsed: number, rows: number): void => {
      context.clearRect(0, 0, canvas.width, canvas.height)
      for (const swirl of swirlsAt(elapsed, rows)) {
        if (swirl.near !== (side === 'before')) continue
        context.fillStyle = tones[swirl.tone] ?? ''
        context.fillRect(FOOT.x + swirl.x, FOOT.y + swirl.y, swirl.size, swirl.size)
      }
    }
    // Nothing moves: they stand whole, and are gone at once with the rage.
    if (still) {
      draw(0, VORTEX.rows)
      if (!here) gone()
      return
    }
    const times = run.current
    times.began ??= performance.now()
    const began = times.began
    if (!here) {
      times.left ??= performance.now()
      times.from ??= times.rows
    }
    const { left, from = 0 } = times
    const frame = (): void => {
      const now = performance.now()
      const rows = left === undefined ? (rises ? rowsRisen(now - began) : VORTEX.rows) : rowsLeft(from, now - left)
      if (left === undefined) times.rows = rows
      draw(now - began, rows)
      if (left === undefined || rows > 0) return
      window.clearInterval(frames)
      gone?.()
    }
    const frames = window.setInterval(frame, VORTEX.frame)
    frame()
    return () => window.clearInterval(frames)
  }, [side, still, rises, here, gone])

  return <canvas ref={sheet} className="dn-title-scene__vortex dn-title-scene__near" width={TITLE_PLAIN.width} height={TITLE_PLAIN.height} />
}
