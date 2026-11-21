import { usePresence } from 'motion/react'
import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react'
import { TITLE_DEN, TRANSFER_RINGS } from '../data/sprites'
import { useScreenMetrics } from './Screen'
import { chanceOf } from './ghost'
import { TRANSFER } from './motion'
import { DATA, comingAt, fallLeft, goingAt, startOf } from './transfer-fx'
import { type DataColours, type DataStage, drawComing, drawGoing, drawLanded, useDataPicture, useRings } from './transfer-picture'
import { walkerPixel } from './wander'
import { type CastMember, Denizen, type Measure, type Size, type View } from './wanderers'

/** A character the den's light carries on the import screen (decisions 334 and 338). */
export interface Transfer {
  /** What tells this one from the next: one sent back goes up while the next comes down. */
  serial: number
  member: CastMember
  /** It was kept on the device: it goes into the den. */
  kept: boolean
}

/** Where it stands, and how long its picture is waited for. Denborn's own. */
const PLACE = {
  /** Its feet on the den, this many rows of the scene above the light's foot: in the pit's light, the rocks in front at its feet. */
  stand: 6,
  /** How long its picture is waited for, in milliseconds, before it is put on the den without its coming. */
  wait: 800,
} as const

/** How many frames its rings thin out in, round its feet once it stands on the den, before they are gone. */
const THINNING = TRANSFER_RINGS.frames - TRANSFER_RINGS.open

/** Where it is: coming as data, on the den, going into the den, or going back up. */
type Kind = 'coming' | 'here' | 'in' | 'up'

export interface TransferFigureProps {
  transfer: Transfer
  /** One pixel of the scene, in CSS pixels. */
  pixel: number
  /** The first row of the scene the screen shows. */
  top: number
  /** Reduced motion: it is put on the den, and taken away, at once. */
  still: boolean
  /** It has come onto the den. */
  onLanded?: (() => void) | undefined
  /** It has gone into the den. */
  onSwallowed?: (() => void) | undefined
}

/**
 * A character carried by the den's light (decisions 334, 338 and 355), drawn
 * as data as a dead one is drawn as a ghost: two of the Poké Transfer's rings
 * fall onto the den; the light surges, streaks run down it, and the
 * character's squares rain down and stack from its feet up, a ring riding the
 * stack's top (the download bar); whole, in cyan lines, it glitches; a white
 * line goes down it and gives it its colours; it flashes white, and lands with
 * a hop as its rings thin out. On the den it waits with a cyan rim, now and
 * then glitching. Kept, it glitches hard and its squares are sucked into the
 * pit; sent back, they stream up and out of the screen. All of that is drawn
 * on one sheet of its own pixels, from its sprite's first frame
 * (`transfer-picture.ts`); standing on the den, it is its own animated sprite,
 * under its name.
 */
export function TransferFigure({ transfer, pixel, top, still, onLanded, onSwallowed }: TransferFigureProps) {
  const { ratio } = useScreenMetrics()
  const dot = walkerPixel(pixel, ratio)
  const [here, gone] = usePresence()
  const [measure, setMeasure] = useState<Measure>()
  const measured = useCallback((view: View, sprite: Size, name: Size) => setMeasure((before) => ({ ...before, name, [view]: sprite })), [])
  const sheet = useRef<HTMLCanvasElement>(null)
  const colours = useCallback((): DataColours | undefined => {
    const element = sheet.current
    if (!element) return undefined
    const style = getComputedStyle(element)
    const [cyan, deep, white] = ['cyan', 'deep', 'white'].map((name) => style.getPropertyValue(`--dn-transfer-${name}`).trim())
    return cyan && deep && white ? { cyan, deep, white } : undefined
  }, [])
  const picture = useDataPicture(transfer.member.species, transfer.member.female, colours)
  const rings = useRings()

  // Its picture is waited for, but not for long: without it, or with none to be had, it is put on the den without its coming.
  const [late, setLate] = useState(false)
  const waiting = picture === undefined
  useEffect(() => {
    if (!waiting) return
    const timer = window.setTimeout(() => setLate(true), PLACE.wait)
    return () => window.clearTimeout(timer)
  }, [waiting])
  const plain = still || picture === null || late
  const [landed, setLanded] = useState(false)
  const kept = transfer.kept
  const kind: Kind = plain ? 'here' : kept ? 'in' : !here ? 'up' : landed ? 'here' : 'coming'

  const said = useRef({ onLanded, onSwallowed, here })
  useEffect(() => {
    said.current = { onLanded, onSwallowed, here }
  })

  // Its sheet runs from the top of the screen down past its feet, in its own pixels, as wide as the light, the rings, or itself.
  const per = pixel / dot
  const ringScale = Math.max(1, Math.round(per))
  const { light } = TITLE_DEN
  const feetRow = light.foot - PLACE.stand
  const feet = Math.round((feetRow - top) * per)
  const halfLight = Math.ceil(((light.right - light.left) / 2) * per)
  const middle = Math.max(halfLight, Math.ceil((picture?.body.width ?? 0) / 2) + DATA.aside + 1, Math.ceil((TRANSFER_RINGS.width * ringScale) / 2) + 1)
  const width = middle * 2
  const height = feet + Math.ceil((TRANSFER_RINGS.height * ringScale) / 2) + 2

  // When it started coming: what had come of it when it is sent back on its way.
  const cameAt = useRef<number>(undefined)
  const wentIn = useRef(false)
  useEffect(() => {
    const on = sheet.current?.getContext('2d')
    const read = colours()
    if (!on || !picture || !read || plain) return
    const stage: DataStage = { width, height, middle, feet, light: { left: middle - halfLight, right: middle + halfLight }, ring: ringScale }
    const scene = { on, picture, rings, stage, colours: read, tick: 0, elapsed: 0 }
    const started = performance.now()
    if (kind === 'coming') cameAt.current = started
    // Sent back while it was coming: what had not started falling never came, and does not go.
    let kept: ((column: number, row: number) => boolean) | undefined
    const was = kind === 'up' && cameAt.current !== undefined ? comingAt(started - cameAt.current) : undefined
    if (was?.part === 'drop') kept = () => false
    if (was?.part === 'stream') {
      const rows = Math.ceil(picture.height / DATA.square)
      kept = (column, row) => fallLeft(was.share, startOf(row, rows, chanceOf(column, row))) !== undefined
    }
    let timer = 0
    const done = (): void => {
      window.clearInterval(timer)
      on.clearRect(0, 0, width, height)
    }
    const draw = (): void => {
      const elapsed = performance.now() - started
      scene.tick += 1
      scene.elapsed = elapsed
      if (kind === 'coming') {
        const at = comingAt(elapsed)
        if (at) drawComing(scene, at.part, at.share)
        else {
          done()
          setLanded(true)
        }
        return
      }
      if (kind === 'here') {
        const frame = Math.floor(elapsed / (TRANSFER.ring * 1000))
        if (frame < THINNING) drawLanded(scene, frame)
        else done()
        return
      }
      const way = kind === 'in' ? 'sink' : 'up'
      const at = goingAt(elapsed, way)
      if (at) {
        drawGoing(scene, way, at.part, at.share, kept)
        return
      }
      done()
      if (kind === 'up') gone?.()
      else {
        wentIn.current = true
        said.current.onSwallowed?.()
        if (!said.current.here) gone?.()
      }
    }
    draw()
    timer = window.setInterval(draw, DATA.frame)
    return () => window.clearInterval(timer)
  }, [kind, picture, rings, plain, colours, width, height, middle, feet, halfLight, ringScale, gone])

  // On the den: whoever waits for it is told, once it stands there, or at once when it is put there.
  const standing = kind === 'here'
  useEffect(() => {
    if (standing) said.current.onLanded?.()
  }, [standing])
  // Put on the den, it is taken into it at once too.
  useEffect(() => {
    if (plain && kept) said.current.onSwallowed?.()
  }, [plain, kept])
  // Taken away once it has gone into the den, or put there without moving: nothing is left to see go.
  useEffect(() => {
    if (!here && (plain || wentIn.current)) gone()
  }, [here, plain, gone])

  const place = {
    left: ((light.left + light.right) / 2) * pixel,
    top: feetRow * pixel,
    '--dn-transfer-dot': `${String(dot)}px`,
  } as CSSProperties
  const drawn: CSSProperties = { left: -middle * dot, top: -feet * dot, width: width * dot, height: height * dot }
  return (
    <div className={`dn-transfer dn-title-scene__near dn-transfer--${kind}${plain ? ' dn-transfer--plain' : ''}`} style={place}>
      <canvas ref={sheet} className="dn-transfer__data" width={width} height={height} style={drawn} />
      <div className="dn-transfer__move">
        <Denizen member={transfer.member} spritePixel={dot} measure={measure} onMeasure={measured} frozen={still} right={false} away={false} hops={false} />
      </div>
    </div>
  )
}
