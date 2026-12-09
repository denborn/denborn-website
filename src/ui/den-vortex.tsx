import { useEffect, useRef } from 'react'
import { TITLE_DEN, TITLE_PLAIN } from '../data/sprites'
import { VORTEX, swirlsAt } from './vortex'

/** The pinks of the den's light, from the brightest: the near side of a strand, its sides, its far side. */
const TONES = ['--dn-den-light-0', '--dn-den-light-1', '--dn-den-light-3'] as const

/** The foot of the light's middle, on whole pixels of the scene: what the strands wind round. */
const FOOT = { x: Math.round((TITLE_DEN.light.left + TITLE_DEN.light.right) / 2), y: TITLE_DEN.light.foot }

export interface DenVortexProps {
  /** The half of each turn drawn here: behind the light, or before it. The scene lays one on each side of the light. */
  side: 'behind' | 'before'
  /** Nothing moves: the strands stand as they are at the first moment. */
  still: boolean
}

/**
 * The swirls of the raging den (decision 587): strands winding up its light,
 * drawn on a sheet of the scene's own pixels, one sheet behind the light and
 * one before it, so that each strand goes round it. Decoration.
 */
export function DenVortex({ side, still }: DenVortexProps) {
  const sheet = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = sheet.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const style = getComputedStyle(canvas)
    const tones = TONES.map((token) => style.getPropertyValue(token).trim())
    const draw = (elapsed: number): void => {
      context.clearRect(0, 0, canvas.width, canvas.height)
      for (const swirl of swirlsAt(elapsed)) {
        if (swirl.near !== (side === 'before')) continue
        context.fillStyle = tones[swirl.tone] ?? ''
        context.fillRect(FOOT.x + swirl.x, FOOT.y + swirl.y, swirl.size, swirl.size)
      }
    }
    draw(0)
    if (still) return
    const start = performance.now()
    const frames = window.setInterval(() => draw(performance.now() - start), VORTEX.frame)
    return () => window.clearInterval(frames)
  }, [side, still])

  return <canvas ref={sheet} className="dn-title-scene__vortex dn-title-scene__near" width={TITLE_PLAIN.width} height={TITLE_PLAIN.height} />
}
