import { useEffect, useRef, useState } from 'react'
import { MISSING_SPRITE_URL, TRANSFER_RINGS, battleSpriteUrl } from '../data/sprites'
import type { SpeciesData } from '../data/types'
import { chanceOf } from './ghost'
import { paintGlow } from './ghost-picture'
import { DATA, asideOf, fallLeft, startOf, streakRow, wayOut } from './transfer-fx'
import type { ComingPart } from './transfer-fx'

/** How far round it its glow reaches, in its own pixels. */
export const DATA_GLOW = 2
/** As data: how much of the deep blue covers its own shading, and how bright every other row is in cyan, as a screen's lines. */
const DATA_TINT = 0.8
const DATA_LINES = 0.55

/** The colours it is drawn in as data, read from the tokens. */
export interface DataColours {
  cyan: string
  deep: string
  white: string
}

/** A character's picture as data: its sprite's first frame four ways, each on a sheet of the same size, `DATA_GLOW` more on every side. */
export interface DataPicture {
  /** In its own colours. */
  body: HTMLCanvasElement
  /** As data: deep blue over its own shading, every other row lit in cyan. */
  data: HTMLCanvasElement
  /** Its shape, all white: what falls, the line that goes down it, the flash. */
  flash: HTMLCanvasElement
  /** A cyan glow round it. */
  glow: HTMLCanvasElement
  /** The sprite's own size, in its pixels. */
  width: number
  height: number
  /** Its squares that hold anything of it, by their column and row in squares. */
  squares: readonly { column: number; row: number }[]
}

function pictureOf(image: HTMLImageElement, colours: DataColours): DataPicture | undefined {
  const width = image.naturalWidth
  const height = image.naturalHeight
  const sheet = (): HTMLCanvasElement => {
    const made = document.createElement('canvas')
    made.width = width + 2 * DATA_GLOW
    made.height = height + 2 * DATA_GLOW
    return made
  }
  const [body, data, flash, glow] = [sheet(), sheet(), sheet(), sheet()]
  const onBody = body.getContext('2d', { willReadFrequently: true })
  const onData = data.getContext('2d')
  const onFlash = flash.getContext('2d')
  const onGlow = glow.getContext('2d')
  if (!onBody || !onData || !onFlash || !onGlow || width === 0 || height === 0) return undefined
  onBody.drawImage(image, DATA_GLOW, DATA_GLOW)
  const drawn = onBody.getImageData(0, 0, body.width, body.height).data
  paintGlow(onGlow, drawn, glow.width, glow.height, colours.cyan, DATA_GLOW)

  onData.drawImage(body, 0, 0)
  onData.globalCompositeOperation = 'source-atop'
  onData.globalAlpha = DATA_TINT
  onData.fillStyle = colours.deep
  onData.fillRect(0, 0, data.width, data.height)
  onData.globalAlpha = DATA_LINES
  onData.fillStyle = colours.cyan
  for (let y = 0; y < data.height; y += 2) onData.fillRect(0, y, data.width, 1)

  onFlash.drawImage(body, 0, 0)
  onFlash.globalCompositeOperation = 'source-atop'
  onFlash.fillStyle = colours.white
  onFlash.fillRect(0, 0, flash.width, flash.height)

  const squares: { column: number; row: number }[] = []
  const { square } = DATA
  for (let row = 0; row * square < height; row++) {
    for (let column = 0; column * square < width; column++) {
      let any = false
      for (let y = row * square; y < Math.min(height, (row + 1) * square) && !any; y++) {
        for (let x = column * square; x < Math.min(width, (column + 1) * square) && !any; x++) {
          any = (drawn[((y + DATA_GLOW) * body.width + x + DATA_GLOW) * 4 + 3] ?? 0) > 0
        }
      }
      if (any) squares.push({ column, row })
    }
  }
  return { body, data, flash, glow, width, height, squares }
}

/**
 * The data picture of a Pokémon (decision 355): its sprite's first frame, read
 * once and drawn four ways in the colours `coloursOf` reads when the sprite is
 * there. Its sprite not there, MissingNo.'s stands in its place. `undefined`
 * while it is being made, `null` when none can be.
 */
export function useDataPicture(species: Pick<SpeciesData, 'id' | 'sprite' | 'femaleSprite'>, female: boolean, coloursOf: () => DataColours | undefined): DataPicture | null | undefined {
  const [made, setMade] = useState<{ of: string; picture: DataPicture | null }>()
  // The colours are read once the sprite is there; a new reader alone does not make the picture again.
  const reader = useRef(coloursOf)
  useEffect(() => {
    reader.current = coloursOf
  })
  const key = battleSpriteUrl(species, { female }) ?? MISSING_SPRITE_URL
  useEffect(() => {
    let current = true
    const image = new Image()
    image.onload = () => {
      const colours = reader.current()
      if (current && colours) setMade({ of: key, picture: pictureOf(image, colours) ?? null })
    }
    image.onerror = () => {
      if (!current) return
      if (image.src.endsWith(MISSING_SPRITE_URL)) setMade({ of: key, picture: null })
      else image.src = MISSING_SPRITE_URL
    }
    image.src = key
    return () => {
      current = false
    }
  }, [key])
  return made?.of === key ? made.picture : undefined
}

/** The rings' picture, once loaded for the visit. */
let ringsImage: HTMLImageElement | undefined

/** The Poké Transfer's rings (decision 338), loaded once: `undefined` until they are there. */
export function useRings(): HTMLImageElement | undefined {
  const [rings, setRings] = useState(() => (ringsImage?.complete ? ringsImage : undefined))
  useEffect(() => {
    if (rings) return
    const image = ringsImage ?? new Image()
    ringsImage = image
    const loaded = (): void => setRings(image)
    if (image.complete && image.naturalWidth > 0) {
      loaded()
      return
    }
    image.addEventListener('load', loaded)
    if (!image.src) image.src = TRANSFER_RINGS.url
    return () => image.removeEventListener('load', loaded)
  }, [rings])
  return rings
}

/**
 * Where it is drawn, in its own pixels, on a sheet that runs from the top of
 * the screen down past its feet: as wide as the light, the rings or itself.
 */
export interface DataStage {
  width: number
  height: number
  /** The column of its middle, and the row its feet stand on. */
  middle: number
  feet: number
  /** The columns the den's light covers. */
  light: { left: number; right: number }
  /** How many of its pixels to a pixel of a ring. */
  ring: number
}

/** What a moment of its way needs to be drawn. */
interface Scene {
  on: CanvasRenderingContext2D
  picture: DataPicture
  rings: HTMLImageElement | undefined
  stage: DataStage
  colours: DataColours
  /** How many times it has been drawn on this part of its way: what makes it glitch anew. */
  tick: number
  /** Milliseconds since it started coming: what the streaks run by. */
  elapsed: number
}

/** The sheet's top left corner on the stage: its middle on the stage's, the sprite's bottom edge on its feet. */
function sheetAt({ picture, stage }: Scene): { left: number; top: number } {
  return { left: stage.middle - Math.floor(picture.body.width / 2), top: stage.feet - picture.height - DATA_GLOW }
}

/** One of the rings, its middle at a point, in a frame of the sheet's six; past the last, nothing. */
function ring({ on, rings, stage }: Scene, frame: number, x: number, y: number): void {
  if (!rings || frame < 0 || frame >= TRANSFER_RINGS.frames) return
  const { width, height } = TRANSFER_RINGS
  on.drawImage(rings, frame * width, 0, width, height, Math.round(x - (width * stage.ring) / 2), Math.round(y - (height * stage.ring) / 2), width * stage.ring, height * stage.ring)
}

/** The light surging while it comes: brighter by `strength`, and streaks running down it. */
function surge({ on, stage, colours, elapsed }: Scene, strength: number): void {
  const { left, right } = stage.light
  on.save()
  on.globalCompositeOperation = 'lighter'
  on.globalAlpha = strength * (0.75 + 0.25 * Math.sin(elapsed / 90))
  on.fillStyle = colours.cyan
  on.fillRect(left, 0, right - left, stage.feet)
  on.globalAlpha = strength
  on.fillStyle = colours.white
  for (let nth = 0; nth < DATA.streaks; nth++) {
    const x = left + Math.floor(chanceOf(nth, 3) * (right - left))
    const bottom = streakRow(nth, elapsed, stage.feet)
    on.fillRect(x, bottom - DATA.streak, 1, DATA.streak)
  }
  on.restore()
}

/** One of its squares from a sheet, drawn with its top left corner at a point of the stage. */
function square({ on }: Scene, from: HTMLCanvasElement, column: number, row: number, x: number, y: number): void {
  const size = DATA.square
  on.drawImage(from, DATA_GLOW + column * size, DATA_GLOW + row * size, size, size, Math.round(x), Math.round(y), size, size)
}

/** A whole sheet, its bands of rows aside by `jumpy` (none when 0), the rows above `line` from `over` if given. */
function whole(scene: Scene, from: HTMLCanvasElement, jumpy: number, over?: { sheet: HTMLCanvasElement; line: number }): void {
  const { on, tick } = scene
  const at = sheetAt(scene)
  const band = DATA.band * DATA.square
  for (let y = 0; y < from.height; y += band) {
    const aside = jumpy > 0 ? asideOf(y / band, tick, jumpy) : 0
    const rows = Math.min(band, from.height - y)
    for (let row = y; row < y + rows; row++) {
      const source = over && row < over.line ? over.sheet : over && row === over.line ? scene.picture.flash : from
      on.drawImage(source, 0, row, from.width, 1, at.left + aside, at.top + row, from.width, 1)
    }
  }
}

/** Its coming, at `share` of its `part` (transfer-fx.ts). */
export function drawComing(scene: Scene, part: ComingPart, share: number): void {
  const { on, picture, stage } = scene
  on.clearRect(0, 0, stage.width, stage.height)
  const at = sheetAt(scene)
  const head = stage.feet - picture.height
  const rows = Math.ceil(picture.height / DATA.square)
  const opening = TRANSFER_RINGS.open
  if (part === 'drop') {
    // Two rings fall from over the top of the light onto the den, faster and faster, opening as they come; the second a little after.
    const fall = (delay: number): number => {
      const since = Math.max(0, (share - delay) / (1 - delay))
      return -TRANSFER_RINGS.height * stage.ring + since * since * (stage.feet + TRANSFER_RINGS.height * stage.ring)
    }
    ring(scene, Math.min(opening, Math.floor(share * (opening + 1))), stage.middle, fall(0))
    ring(scene, Math.min(opening, Math.floor(share * (opening + 1))), stage.middle, fall(0.3))
    return
  }
  surge(scene, part === 'flash' ? 0.4 : 0.22)
  if (part === 'stream') {
    // Its squares rain down and stack from its feet up; one falling is white, with a trail; the upper ring rides the stack's top.
    for (const { column, row } of picture.squares) {
      const left = fallLeft(share, startOf(row, rows, chanceOf(column, row)))
      if (left === undefined) continue
      const x = at.left + DATA_GLOW + column * DATA.square
      const place = at.top + DATA_GLOW + row * DATA.square
      if (left === 0) {
        square(scene, picture.data, column, row, x, place)
        continue
      }
      const y = place - left * (place + DATA.square * 2)
      on.globalAlpha = 0.45
      square(scene, picture.data, column, row, x, y - DATA.square * 2)
      on.globalAlpha = 1
      square(scene, picture.flash, column, row, x, y)
    }
    ring(scene, opening - (Math.floor(scene.elapsed / 120) % 2), stage.middle, stage.feet)
    ring(scene, opening, stage.middle, stage.feet - share * picture.height)
    return
  }
  on.globalAlpha = part === 'flash' ? 1 : 0.6
  whole(scene, picture.glow, 0)
  on.globalAlpha = 1
  if (part === 'compile') {
    whole(scene, picture.data, DATA.jumpy)
    ring(scene, opening, stage.middle, stage.feet)
    ring(scene, opening, stage.middle, head)
  } else if (part === 'scan') {
    // The white line goes down it, its own colours over the line.
    const line = DATA_GLOW + Math.floor(share * picture.height)
    whole(scene, picture.data, 0, { sheet: picture.body, line })
    ring(scene, opening, stage.middle, stage.feet)
    ring(scene, opening, stage.middle, at.top + line)
  } else {
    whole(scene, picture.flash, 0)
    ring(scene, opening, stage.middle, stage.feet)
    ring(scene, opening, stage.middle, stage.feet)
  }
}

/** On the den: its rings thinning out round its feet, `frame` frames after it stood there, then nothing. */
export function drawLanded(scene: Scene, frame: number): void {
  const { on, stage } = scene
  on.clearRect(0, 0, stage.width, stage.height)
  ring(scene, TRANSFER_RINGS.open + 1 + frame, stage.middle, stage.feet)
}

/**
 * Its going, at `share` of its `part`: first it glitches hard, flickering
 * between itself and data; then its squares are sucked into the pit, its
 * middle at its feet (`sink`), or stream back up and out of the screen, those
 * at its head first (`up`). Only the squares in `kept` are drawn, when given:
 * those that had come when it was sent back on its way.
 */
export function drawGoing(scene: Scene, way: 'sink' | 'up', part: 'burst' | 'going', share: number, kept?: (column: number, row: number) => boolean): void {
  const { on, picture, stage } = scene
  on.clearRect(0, 0, stage.width, stage.height)
  const at = sheetAt(scene)
  const rows = Math.ceil(picture.height / DATA.square)
  const opening = TRANSFER_RINGS.open
  if (part === 'burst') {
    ring(scene, Math.min(opening, Math.floor(share * (opening + 1))), stage.middle, stage.feet)
    if (kept) return
    on.globalAlpha = 0.8
    whole(scene, picture.glow, 0)
    on.globalAlpha = 1
    whole(scene, scene.tick % 2 === 0 ? picture.body : picture.data, DATA.burst)
    return
  }
  for (const { column, row } of picture.squares) {
    if (kept && !kept(column, row)) continue
    const order = way === 'sink' ? chanceOf(column, row) : 0.8 * (row / rows) + 0.2 * chanceOf(column, row)
    const along = wayOut(share, order)
    if (along === undefined) continue
    const x = at.left + DATA_GLOW + column * DATA.square
    const y = at.top + DATA_GLOW + row * DATA.square
    const to = way === 'sink' ? { x: stage.middle - DATA.square / 2, y: stage.feet - DATA.square / 2 } : { x, y: -DATA.square * 4 }
    const sheet = along === 0 ? picture.body : along < 0.5 ? picture.data : picture.flash
    square(scene, sheet, column, row, x + (to.x - x) * along, y + (to.y - y) * along)
  }
  // The ring over the pit stays open while it goes, and thins out as the last squares go.
  const frame = share < 0.75 ? opening : opening + 1 + Math.floor(((share - 0.75) / 0.25) * (TRANSFER_RINGS.frames - opening - 1))
  ring(scene, frame, stage.middle, stage.feet)
}
