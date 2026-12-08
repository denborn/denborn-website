/**
 * A Dynamaxed Pokémon in the 2.5D scene (decisions 267, 276, 559 to 562): Denborn's own look of November, drawn through
 * the fight's one camera. Larger, growing from its feet; three red clouds circling its head, behind it on the far half of
 * their turn and before it on the near half, boiling as they go, each lit now and then by lightning; a pink glow on its
 * ground, and motes of that light climbing past it. Every figure is in pixels of the Pokémon's own picture. Pure: where
 * each piece is at a moment, from the time alone; with less motion, all of it stands still and nothing flashes.
 */

/**
 * How it is drawn. `size`: how many times larger than itself (1.4, decision 276: "slightly reduce", kept by decision
 * 570). `wide`: how many times wider the camera sees while a giant is on the scene, pulled back to show its size
 * (decisions 568 and 569). `oval`: what its clouds go round: `reach` of its picture's width across and
 * never under `least`, `height` tall, its middle `under` the picture's top. `glow`: the light on its ground, laid on its
 * battle base and centred on it, `reach` of the base's radius (the base itself, the owner's word of 2026-12-08), `lift`
 * world units over the base's top so that the base never shows through it. `climb`: how far up its picture a mote climbs, in `steps` steps.
 */
export const GIANT = {
  size: 1.4,
  wide: 1.8,
  oval: { reach: 0.55, least: 36, height: 8, under: 11 },
  glow: { reach: 1, lift: 0.01 },
  climb: { reach: 0.85, steps: 16 },
} as const

/** The clouds' picture: three clouds one above the other, each in four frames side by side, then the same three lit. */
export const CLOUDS = { url: '/dynamax-clouds.png', width: 32, height: 16, frames: 4, clouds: 3 } as const

/** Its times, in seconds: one turn of a cloud, the four frames of its boil, the time between two strokes of lightning, a stroke. */
const TIMES = { orbit: 4.8, boil: 0.64, flash: 3.2, stroke: 0.08, glow: 1.28, climb: 1.92 } as const

/** How many stops a cloud's turn has: it goes by whole pixels of the picture, as the DS moved a sprite. */
const STOPS = 144

/** How far into the time between two strokes each cloud's lightning is when it begins: no two flash together. */
const STROKES = [0.2, 0.57, 0.86] as const

/**
 * The motes, squares and streaks as in the den's light: where each climbs, as a part of the picture's width from its
 * middle; how wide and tall it is; how far into its climb it is when it begins; whether it passes before the Pokémon.
 */
const MOTES = [
  { across: -0.44, wide: 2, tall: 2, start: 0, before: false },
  { across: -0.31, wide: 2, tall: 6, start: 0.55, before: true },
  { across: -0.19, wide: 2, tall: 2, start: 0.3, before: false },
  { across: -0.07, wide: 2, tall: 6, start: 0.85, before: false },
  { across: 0.05, wide: 4, tall: 4, start: 0.15, before: true },
  { across: 0.16, wide: 2, tall: 2, start: 0.65, before: false },
  { across: 0.27, wide: 2, tall: 6, start: 0.4, before: true },
  { across: 0.37, wide: 2, tall: 2, start: 0.92, before: false },
  { across: 0.46, wide: 2, tall: 6, start: 0.22, before: false },
] as const

/** One cloud at a moment: from its picture's middle, top and centre, in picture pixels; which frame of its boil; lit or not. */
export interface CloudAt {
  cloud: number
  x: number
  y: number
  behind: boolean
  frame: number
  lit: boolean
}

/** One mote at a moment, its middle from the feet, in picture pixels (up is negative). */
export interface MoteAt {
  x: number
  y: number
  wide: number
  tall: number
  before: boolean
}

const turnOf = (seconds: number, period: number): number => (((seconds / period) % 1) + 1) % 1

/** The three clouds at `seconds`, round a picture `width` pixels across. With less motion they stand where their turn starts. */
export function cloudsAt(seconds: number, width: number, still: boolean): CloudAt[] {
  const across = Math.max(GIANT.oval.least, Math.round(width * GIANT.oval.reach))
  return Array.from({ length: CLOUDS.clouds }, (_, cloud) => {
    const begun = cloud / CLOUDS.clouds
    const stop = still ? 0 : Math.floor(turnOf(seconds, TIMES.orbit) * STOPS)
    const angle = 2 * Math.PI * (begun + stop / STOPS)
    const away = Math.sin(angle)
    // Each cloud is at another moment of its boil, and of the time between two strokes.
    const frame = still ? 0 : Math.floor(turnOf(seconds + (cloud * TIMES.boil) / CLOUDS.clouds, TIMES.boil) * CLOUDS.frames)
    const sinceStroke = turnOf(seconds + (STROKES[cloud] ?? 0) * TIMES.flash, TIMES.flash) * TIMES.flash
    const lit = !still && (sinceStroke < TIMES.stroke || (sinceStroke >= 2 * TIMES.stroke && sinceStroke < 3 * TIMES.stroke))
    return { cloud, x: Math.round((Math.cos(angle) * across) / 2) + 0, y: GIANT.oval.under + Math.round((-away * GIANT.oval.height) / 2) + 0, behind: away > 0, frame, lit }
  })
}

/** How large the glow on its ground is at `seconds`, as a part of its full size: larger then smaller, in two held sizes. */
export function glowAt(seconds: number, still: boolean): number {
  return still || turnOf(seconds, TIMES.glow) < 0.5 ? 1 : 0.85
}

/** The motes at `seconds`, past a picture `width` by `height`; none with less motion. */
export function motesAt(seconds: number, width: number, height: number, still: boolean): MoteAt[] {
  if (still) return []
  const climb = Math.max(1, Math.round((height * GIANT.climb.reach) / GIANT.climb.steps)) * GIANT.climb.steps
  return MOTES.map((mote) => {
    const step = Math.floor(turnOf(seconds / TIMES.climb + mote.start, 1) * GIANT.climb.steps)
    return { x: Math.round(mote.across * width), y: -Math.round((climb * step) / GIANT.climb.steps), wide: mote.wide, tall: mote.tall, before: mote.before }
  })
}

/**
 * A Dynamax beginning and ending, drawn by the scene itself: Denborn's own, after the look of decision 276, as none of
 * the sources draws one (the fan project has no Dynamax; Showdown plays its Mega Evolution's). Every part goes in held
 * steps, as the DS moved a sprite. Growing: the pink gathers on the Pokémon and its glow on the ground, in three steps,
 * and its Gigantamax picture comes under the pink; it grows from its feet in three, the pink leaving it; its clouds come
 * down onto their turn in four while the camera pulls back. Ending: the camera comes back and its clouds rise away while
 * the pink gathers; its own picture comes under it, and it comes back to its size in three steps, its glow going with
 * it. Seconds.
 */
export const CHANGE = { grows: 1.6, shrinks: 0.96 } as const

/** How long a step of the change is held, and how far above their turn the clouds start or leave, in picture pixels. */
const HELD = { pink: 0.16, size: 0.16, clouds: 0.16 } as const
const CLOUDS_ABOVE = 24
const GATHERING = 3 * HELD.pink
const GROWN = GATHERING + 3 * HELD.size

/** A Pokémon at a moment of its change, or as it stands once changed. */
export interface ChangeAt {
  /** How many times larger than itself it is drawn. */
  size: number
  /** How far it is drawn towards the giant's pink, 0 to 1. */
  pink: number
  /** How much of its glow shows, 0 to 1: none once it is back to its size. */
  glow: number
  /** How far above their turn its clouds are, in picture pixels; none while they are not there. */
  cloudsAbove: number | undefined
  /** Still drawn with the picture it had before the change: a Gigantamax form's comes, or goes, under the pink at its height. */
  before: boolean
}

/** Which of `count` held steps of `each` seconds a moment `t` into them is in, as a part of the whole: 1/count to 1. */
const stepOf = (t: number, each: number, count: number): number => Math.min(count, Math.floor(t / each) + 1) / count

/** A Pokémon that became `giant` (or stopped being) `elapsed` seconds ago; with less motion, as it ends at once. */
export function changeAt(giant: boolean, elapsed: number, still: boolean): ChangeAt {
  if (giant) {
    if (still || elapsed >= CHANGE.grows) return { size: GIANT.size, pink: 0, glow: 1, cloudsAbove: 0, before: false }
    if (elapsed < GATHERING) {
      const step = stepOf(elapsed, HELD.pink, 3)
      return { size: 1, pink: step, glow: step, cloudsAbove: undefined, before: true }
    }
    if (elapsed < GROWN) {
      const step = stepOf(elapsed - GATHERING, HELD.size, 3)
      return { size: 1 + (GIANT.size - 1) * step, pink: 1 - step + 1 / 3, glow: 1, cloudsAbove: undefined, before: false }
    }
    return { size: GIANT.size, pink: 0, glow: 1, cloudsAbove: CLOUDS_ABOVE * (1 - stepOf(elapsed - GROWN, HELD.clouds, 4)), before: false }
  }
  if (still || elapsed >= CHANGE.shrinks) return { size: 1, pink: 0, glow: 0, cloudsAbove: undefined, before: false }
  if (elapsed < GATHERING) {
    const step = stepOf(elapsed, HELD.pink, 3)
    return { size: GIANT.size, pink: step, glow: 1, cloudsAbove: CLOUDS_ABOVE * step, before: true }
  }
  const step = stepOf(elapsed - GATHERING, HELD.size, 3)
  return { size: GIANT.size - (GIANT.size - 1) * step, pink: 1 - step + 1 / 3, glow: 1 - step, cloudsAbove: undefined, before: false }
}

/** How long the change of a Pokémon that becomes `giant` (or stops being) lasts, in seconds. */
export const changeLength = (giant: boolean): number => (giant ? CHANGE.grows : CHANGE.shrinks)

/** A move of the camera: how long after it is asked it begins, and how long it takes, in seconds. */
export interface CameraMove {
  delay: number
  length: number
}

/**
 * How the camera moves with a Pokémon's change: pulled back once it has grown, while its clouds come down, so that the
 * growth is seen; brought in while its clouds rise, before it shrinks. A giant coming onto the scene or leaving it, with
 * no change, moves it as clouds come down.
 */
export function cameraMoveOf(change: 'grows' | 'shrinks' | 'none'): CameraMove {
  if (change === 'grows') return { delay: GROWN, length: CHANGE.grows - GROWN }
  if (change === 'shrinks') return { delay: 0, length: GATHERING }
  return { delay: 0, length: CHANGE.grows - GROWN }
}

/**
 * How many times wider the camera sees, `elapsed` seconds after it was asked to go from `from` to `to`: eased at both
 * ends, as the games' camera moves are; at once with less motion.
 */
export function wideAt(from: number, to: number, elapsed: number, move: CameraMove, still: boolean): number {
  const t = still || move.length <= 0 ? 1 : Math.min(1, Math.max(0, (elapsed - move.delay) / move.length))
  return from + (to - from) * t * t * (3 - 2 * t)
}
