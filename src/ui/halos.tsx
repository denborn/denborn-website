import { usePresence } from 'motion/react'
import { useEffect, useRef } from 'react'
import { TITLE_PLAIN } from '../data/sprites'
import { HALO, drawnAt, haloOver, ovalLine, ringsAt } from './halo'
import { useTitleWorld } from './title-scene'
import { DEN_GROUND } from './wander'

/** The colour of a ring's line: the lightning's pale core as it leaves the rocks, its red while its line is whole or halved, its deeper red once thinner. */
const FRESH = '--dn-title-bolt-core'
const TONES = ['--dn-title-bolt', '--dn-title-bolt', '--dn-title-lightning'] as const

/** The den's middle on the ground, on whole pixels: where the rings are centred. */
const MIDDLE = { x: Math.round(DEN_GROUND.x), y: Math.round(DEN_GROUND.y) }

/**
 * The halos round the den while a session is joined (decision 357): rings on
 * the ground that leave its rocks one after the other, widen and thin out,
 * drawn on a sheet of the scene's own pixels, under the rain, the rocks and
 * everyone. Given to the scene as its `ground`, with a key: when it is no
 * longer given, no new ring leaves and those out thin away before it goes.
 * When nothing moves the rings stand, one at each third of the way.
 */
export function Halos() {
  const world = useTitleWorld()
  const sheet = useRef<HTMLCanvasElement>(null)
  const [here, gone] = usePresence()
  const still = world?.still ?? true
  /** When the first ring left, and when the halos were let go, on the page's clock. */
  const born = useRef<number>(undefined)
  const letGo = useRef<number>(undefined)

  useEffect(() => {
    const canvas = sheet.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) {
      if (!here) gone()
      return
    }
    const style = getComputedStyle(canvas)
    const tones = TONES.map((token) => style.getPropertyValue(token).trim())
    const fresh = style.getPropertyValue(FRESH).trim()
    const draw = (elapsed: number, since: number | undefined): void => {
      context.clearRect(0, 0, canvas.width, canvas.height)
      for (const ring of ringsAt(elapsed, DEN_GROUND, since)) {
        context.fillStyle = ring.fresh ? fresh : (tones[ring.thin] ?? '')
        for (const pixel of ovalLine(ring.across, ring.down)) {
          if (drawnAt(pixel, ring.thin)) context.fillRect(MIDDLE.x + pixel.x, MIDDLE.y + pixel.y, 1, 1)
        }
      }
    }
    if (still) {
      // Nothing moves: the rings as they are once the third has left, and gone at once when let go.
      if (here) draw(HALO.every * 2, undefined)
      else gone()
      return
    }
    const now = performance.now()
    born.current ??= now
    const start = born.current
    if (!here) letGo.current ??= now - start
    else letGo.current = undefined
    const frames = window.setInterval(() => {
      const elapsed = performance.now() - start
      draw(elapsed, letGo.current)
      if (!haloOver(elapsed, DEN_GROUND, letGo.current)) return
      window.clearInterval(frames)
      gone?.()
    }, HALO.frame)
    draw(now - start, letGo.current)
    return () => window.clearInterval(frames)
  }, [here, gone, still])

  return <canvas ref={sheet} className="dn-title-scene__halo" width={TITLE_PLAIN.width} height={TITLE_PLAIN.height} />
}
