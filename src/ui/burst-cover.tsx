import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { TITLE_DEN } from '../data/sprites'
import { BURST, type BurstTone, burstAt, burstOver, farOf, reachAt, recedesAt } from './burst'
import { usePrefersReducedMotion } from './reduced-motion'
import { useTitleWorld } from './title-scene'
import { DEN_GROUND } from './wander'

/** The reds of the flow, from the deepest to the palest: the title's own (its name's shadow, its lightning, its bolt and the bolt's core). */
const TONES = ['--dn-title-shadow', '--dn-title-lightning', '--dn-title-bolt', '--dn-title-bolt-core'] as const satisfies Record<BurstTone, string>

/** The pit the burst comes out of and goes back into: the den's middle, where its light stands on the ground. */
const PIT = { x: Math.round(DEN_GROUND.x), y: TITLE_DEN.light.foot - 4 }

/** A colour as the browser reads it, as red, green and blue: whatever way the token writes it. */
function rgbOf(colour: string): [number, number, number] {
  const dot = document.createElement('canvas')
  dot.width = 1
  dot.height = 1
  const context = dot.getContext('2d')
  if (!context) return [0, 0, 0]
  context.fillStyle = colour
  context.fillRect(0, 0, 1, 1)
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data
  return [red, green, blue]
}

interface BurstProps {
  /** The session is still being reached: let go, it draws back, never sooner than its least time. */
  wanted: boolean
  /** It starts to draw back: what it hid may now be as it will be. */
  onRecede: () => void
  /** It has drawn back whole. */
  onGone: () => void
}

/**
 * The burst over the den's screen while a session is reached (decision 358),
 * drawn on a sheet of the scene's own pixels, in squares, over everything the
 * scene holds: given to the scene as its `cover`. What it looks like at a
 * moment is `burst.ts`. It is not drawn at all with reduced motion: `useBurst`
 * gives none.
 */
function Burst({ wanted, onRecede, onGone }: BurstProps) {
  const world = useTitleWorld()
  const sheet = useRef<HTMLCanvasElement>(null)
  /** When it burst, when it was let go and when it started to draw back, on the page's clock. */
  const times = useRef<{ began?: number; released?: number; receding?: number }>({})
  const latest = useRef({ wanted, onRecede, onGone })
  useEffect(() => {
    latest.current = { wanted, onRecede, onGone }
  })

  const left = world?.visible.left ?? 0
  const top = world?.visible.top ?? 0
  const columns = Math.ceil(((world?.visible.right ?? 0) - left) / BURST.square)
  const rows = Math.ceil(((world?.visible.bottom ?? 0) - top) / BURST.square)
  useEffect(() => {
    const canvas = sheet.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context || columns <= 0 || rows <= 0) return
    const style = getComputedStyle(canvas)
    const tones = TONES.map((token) => rgbOf(style.getPropertyValue(token).trim()))
    const picture = context.createImageData(columns, rows)
    // Each square's middle, from the pit, and the farthest of the screen's corners.
    const across = (column: number): number => left + (column + 0.5) * BURST.square - PIT.x
    const down = (row: number): number => top + (row + 0.5) * BURST.square - PIT.y
    const farthest = Math.max(farOf(across(0), down(0)), farOf(across(columns - 1), down(0)), farOf(across(0), down(rows - 1)), farOf(across(columns - 1), down(rows - 1)))
    const draw = (reach: number, seconds: number): void => {
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const tone = burstAt(across(column), down(row), farthest, reach, seconds)
          const at = (row * columns + column) * 4
          const [red, green, blue] = tone === undefined ? [0, 0, 0] : (tones[tone] ?? [0, 0, 0])
          picture.data[at] = red
          picture.data[at + 1] = green
          picture.data[at + 2] = blue
          picture.data[at + 3] = tone === undefined ? 0 : 255
        }
      }
      context.putImageData(picture, 0, 0)
    }
    const run = times.current
    run.began ??= performance.now()
    const began = run.began
    const frame = (): void => {
      const now = performance.now()
      if (!latest.current.wanted) run.released ??= now
      if (run.released !== undefined && run.receding === undefined && now >= recedesAt(began, run.released)) {
        run.receding = now
        latest.current.onRecede()
      }
      const receding = run.receding === undefined ? undefined : now - run.receding
      draw(reachAt(now - began, receding), (now - began) / 1000)
      if (!burstOver(receding)) return
      window.clearInterval(frames)
      latest.current.onGone()
    }
    const frames = window.setInterval(frame, BURST.frame)
    frame()
    return () => window.clearInterval(frames)
  }, [left, top, columns, rows])

  if (!world) return null
  const { pixel } = world
  const place: CSSProperties = { left: left * pixel, top: top * pixel, width: columns * BURST.square * pixel, height: rows * BURST.square * pixel }
  return <canvas ref={sheet} className="dn-title-scene__burst" width={Math.max(1, columns)} height={Math.max(1, rows)} style={place} />
}

/** What a page gives the den of the burst: the cover to hand it, and whether what the burst hides must stay as it was. */
export interface BurstCover {
  /** The den's `cover`: the burst while it shows, nothing otherwise. */
  cover: ReactNode
  /**
   * From the burst to the moment it starts to draw back: the den under it
   * stays as it was (red, in the rain). After that the page shows the den as
   * it now is, and the burst uncovers it.
   */
  holding: boolean
}

/**
 * The burst for a page whose session is being reached (`wanted`): it bursts
 * when that starts, stays for as long as it lasts and its least time at
 * least, then draws back. With reduced motion there is none: the den changes
 * at once.
 */
export function useBurst(wanted: boolean): BurstCover {
  const reduced = usePrefersReducedMotion()
  const [run, setRun] = useState<{ serial: number; stage: 'covering' | 'receding' }>()
  const [serial, setSerial] = useState(0)
  if (wanted && !reduced && run === undefined) {
    setRun({ serial, stage: 'covering' })
    setSerial(serial + 1)
  }
  // A burst cut short by reduced motion being asked for is taken away.
  if (reduced && run !== undefined) setRun(undefined)
  const cover = run && (
    <Burst
      key={run.serial}
      wanted={wanted}
      onRecede={() => setRun((now) => (now?.serial === run.serial ? { ...now, stage: 'receding' } : now))}
      onGone={() => setRun((now) => (now?.serial === run.serial ? undefined : now))}
    />
  )
  return { cover, holding: run?.stage === 'covering' }
}
