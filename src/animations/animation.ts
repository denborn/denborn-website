/**
 * A fight's animation as the app reads it (decisions 437, 438, 478): one of
 * the fan project's, converted once when the artwork is pinned
 * (scripts/assets/pin-animations.ts), or one made to stand in for what it
 * lacks. Its places and sizes stay in the units of Pokémon Essentials, whose
 * animations they are: a screen of 512 by 384 pixels, the user's centre at
 * (128, 224) and the target's at (384, 96). `place.ts` brings them onto
 * Denborn's scene. A file of this kind comes from outside the app's code and
 * is checked against `animationData` before it is played.
 */
import { z } from 'zod'

/** Essentials plays an animation at 20 frames a second, whatever the screen's rate. */
export const ANIMATION_FPS = 20

/** Essentials' screen and where it puts the two Pokémon an animation is drawn for, in its own pixels. */
export const ESSENTIALS_SCREEN = { width: 512, height: 384 } as const
export const FOCUS_USER = { x: 128, y: 224 } as const
export const FOCUS_TARGET = { x: 384, y: 96 } as const

/** A sheet is cut in squares of 192 of its pixels, five to a row. */
export const SHEET_CELL = 192
export const SHEET_COLUMNS = 5

/** What a cell's place is measured from: the target, the user, the line from one to the other, the screen. */
export type CellFocus = 1 | 2 | 3 | 4

/**
 * One picture of a frame. Slots 0 and 1 are the user's and the target's own sprites, which the animation moves; a
 * frame without them hides them. Other slots draw a square of the sheet (`pattern` from 0), or a copy of the user's
 * sprite (−1) or of the target's (−2). What is left out has Essentials' default.
 */
export interface AnimationCell {
  slot: number
  x: number
  y: number
  pattern: number
  focus: CellFocus
  /** 0 behind everything, 1 in front of everything, 2 just behind its focus, 3 just in front of it. */
  priority: 0 | 1 | 2 | 3
  /** Percent; 100 when left out. */
  zoomX?: number
  zoomY?: number
  /** Degrees, counter-clockwise; 0 when left out. */
  angle?: number
  mirror?: true
  /** 1 added, 2 taken away; normal when left out. */
  blend?: 1 | 2
  /** 0 to 255; 255 when left out. */
  opacity?: number
  /** Drawn towards this colour by its last number, each 0 to 255. */
  color?: [number, number, number, number]
  /** Red, green and blue added (−255 to 255), then grey (0 to 255). */
  tone?: [number, number, number, number]
  /** Only for slots 0 and 1: the Pokémon is hidden at this frame. */
  hidden?: true
}

/** The plane an animation lays behind everything it draws, or in front of everything. */
export type AnimationPlane = 'back' | 'front'

/**
 * What happens at a frame: a sound played (its id in the list of animation sounds, or `null` for the user's cry, as
 * Essentials plays one for a sound with no name), a plane set at once, or a plane changed over some frames.
 */
export type AnimationTiming =
  | { frame: number; kind: 'sound'; sound: string | null; volume: number; pitch: number }
  | {
      frame: number
      kind: 'set'
      plane: AnimationPlane
      /** The picture tiled across the plane, by its id among the sheets; with none, the plane is one colour. */
      picture: string | null
      x: number
      y: number
      opacity: number
      color: [number, number, number, number]
    }
  | {
      frame: number
      kind: 'change'
      plane: AnimationPlane
      /** What the plane moves to; `null` leaves it. An opacity or colour may lie beyond 0 to 255: each step towards it is brought within. */
      x: number | null
      y: number | null
      opacity: number | null
      color: [number | null, number | null, number | null, number | null]
      /** Over how many frames; none when 0. */
      over: number
    }

export interface AnimationData {
  /** The sheet its cells are cut from, by its id among the sheets; none when it draws only sprites. */
  sheet: string | null
  frames: AnimationCell[][]
  timings: AnimationTiming[]
}

/**
 * What one file of animations holds: an animation of the fan project with the places that follow it in its file (a
 * move's later hits, its charging turn, its other looks), in that order. Essentials plays a later part as the first's
 * place plus a number; which number for what is the move's own (`which.ts`).
 */
export interface AnimationFile {
  parts: AnimationData[]
}

/** How long an animation lasts, in milliseconds. */
export function animationLength(animation: Pick<AnimationData, 'frames'>): number {
  return (animation.frames.length * 1000) / ANIMATION_FPS
}

// --- Checking a file ------------------------------------------------------------

// Zod's numbers are finite: Infinity and NaN are refused.
const finite = z.number()
const byte = z.number().min(0).max(255)
const toneValue = z.number().min(-255).max(255)
const id = z.string().min(1).max(160)
const plane = z.enum(['back', 'front'])
const frameIndex = z.number().int().min(0).max(10_000)

const cell = z.strictObject({
  slot: z.number().int().min(0).max(59),
  x: finite,
  y: finite,
  pattern: z.number().int().min(-2).max(10_000),
  focus: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  priority: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  zoomX: finite.optional(),
  zoomY: finite.optional(),
  angle: finite.optional(),
  mirror: z.literal(true).optional(),
  blend: z.union([z.literal(1), z.literal(2)]).optional(),
  opacity: byte.optional(),
  color: z.tuple([byte, byte, byte, byte]).optional(),
  tone: z.tuple([toneValue, toneValue, toneValue, byte]).optional(),
  hidden: z.literal(true).optional(),
})

const timing = z.discriminatedUnion('kind', [
  z.object({ frame: frameIndex, kind: z.literal('sound'), sound: id.nullable(), volume: z.number().min(0).max(100), pitch: z.number().min(1).max(500) }),
  z.object({ frame: frameIndex, kind: z.literal('set'), plane, picture: id.nullable(), x: finite, y: finite, opacity: byte, color: z.tuple([byte, byte, byte, byte]) }),
  z.object({
    frame: frameIndex,
    kind: z.literal('change'),
    plane,
    x: finite.nullable(),
    y: finite.nullable(),
    // A change's target may lie beyond range: each step towards it is brought within (timeline.ts).
    opacity: finite.nullable(),
    color: z.tuple([finite.nullable(), finite.nullable(), finite.nullable(), finite.nullable()]),
    over: z.number().int().min(0).max(10_000),
  }),
])

/** The schema a converted animation is checked against: in bounds, nothing beyond what the player knows. */
export const animationData = z.strictObject({
  sheet: id.nullable(),
  frames: z.array(z.array(cell).max(60)).max(2000),
  timings: z.array(timing).max(2000),
})

export const animationFile = z.strictObject({ parts: z.array(animationData).min(1).max(20) })
