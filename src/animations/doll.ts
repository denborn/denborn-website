/**
 * Substitute's doll as Black and White move it (decisions 471 and 472): how it
 * comes, steps aside for its Pokémon to act and back after, and goes. The
 * moves are the games' four effect scripts, read in the B2W2 decompilation at
 * commit 0d9be105 (`res/battle/animations/effects/substitute_create.s`,
 * `substitute_step_aside.s`, `substitute_step_back.s`, `substitute_remove.s`,
 * with their macros in `include/asm/btlv_effvm.inc` and their handlers in
 * `src/battle/view/view_multi_cell_sprite.c`); figures read, none of its code
 * taken. The games count 60 frames a second and move a Pokémon's sprite in a
 * scene of three dimensions, by steps of the same size each frame, a step
 * across turned round on the far side. Each place is seen here through their
 * battle camera (`src/battle/view/view_camera.c`), on the 256 by 192 screen
 * the scene is measured in. The camera's own moves while the doll comes and
 * goes are not followed: the scene's camera is Denborn's (decision 279).
 */
import type { ScenePoint, SceneSide } from './place'

/** `comes`: Substitute made it. `aside`: its Pokémon steps out to act. `back`: the doll stands in again. `goes`: it fades. */
export type DollMoment = 'comes' | 'aside' | 'back' | 'goes'

/** The doll's moment at an instant: which picture stands, and how it is drawn from its place. */
export interface DollFrame {
  shows: 'doll' | 'pokemon'
  /** Moved from its place, in DS pixels. */
  x: number
  y: number
  /** Squeezed across: 1 as it is, 0 a line. */
  scaleX: number
  opacity: number
  /** Drawn towards black: 0 not at all, 1 black. */
  darken: number
}

type Vector = readonly [number, number, number]
type Span = readonly [number, number]

/** One move of a script: what it does over so many of the games' frames, from its first value to its last. */
interface Segment {
  frames: number
  shows: DollFrame['shows']
  /** Across and up, in the games' units from the sprite's place; across is towards the left on the near side. */
  across?: Span
  up?: Span
  scaleX?: Span
  opacity?: Span
  darken?: Span
}

/** The games' frames a second. */
const GAME_FPS = 60
/** A number of the games' fixed point, where 0x1000 is one. */
const fx = (value: number): number => value / 0x1000

const SCRIPTS: Record<DollMoment, readonly Segment[]> = {
  // Squeezed across to a line over 8 frames, raised 8 in one, then the doll falls back to the place over 16.
  comes: [
    { frames: 8, shows: 'pokemon', scaleX: [1, 0] },
    { frames: 1, shows: 'pokemon', scaleX: [0, 0], up: [0, fx(0x8000)] },
    { frames: 16, shows: 'doll', up: [fx(0x8000), 0] },
  ],
  // Out 12 across over 12 frames, the picture changed, back over 12.
  aside: [
    { frames: 12, shows: 'doll', across: [0, fx(0xc000)] },
    { frames: 12, shows: 'pokemon', across: [fx(0xc000), 0] },
  ],
  back: [
    { frames: 12, shows: 'pokemon', across: [0, fx(0xc000)] },
    { frames: 12, shows: 'doll', across: [fx(0xc000), 0] },
  ],
  // Darkened to black (a palette fade of 0 to 16) and seen through down to 1 of 31 over 16 frames; the Pokémon put 8
  // across, wholly seen, and slid back to its place over 16.
  goes: [
    { frames: 16, shows: 'doll', darken: [0, 1], opacity: [1, 1 / 31] },
    { frames: 1, shows: 'doll', darken: [1, 1], opacity: [1 / 31, 1 / 31], across: [0, fx(0x8000)] },
    { frames: 16, shows: 'pokemon', across: [fx(0x8000), 0] },
  ],
}

/** Where a Pokémon stands in the games' scene when it is alone on its side (`DEFAULT_POSITION_SINGLE`). */
const STANDS: Record<SceneSide, Vector> = { near: [fx(0x800), fx(0x666), fx(0x7000)], far: [fx(0x4cd), fx(0x666), fx(-0xa000)] }
/** The battle camera as a fight begins: where it is, what it looks at, the tangent of half its height (13°), its width for a height. */
const CAMERA = { position: [6.7, 6.7, 17.3] as Vector, target: [0, 2.6, 0] as Vector, tangent: 0x399 / 0xf97, aspect: 1.35 }
const SCREEN = { width: 256, height: 192 }

const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: Vector): Vector => {
  const length = Math.hypot(...a)
  return [a[0] / length, a[1] / length, a[2] / length]
}
const ahead = unit(minus(CAMERA.target, CAMERA.position))
const right = unit(cross(ahead, [0, 1, 0]))
const up = cross(right, ahead)

/** Where a point of the games' scene is on their screen. */
function onScreen(point: Vector): ScenePoint {
  const seen = minus(point, CAMERA.position)
  const depth = dot(seen, ahead)
  return {
    x: SCREEN.width / 2 + (dot(seen, right) / depth / (CAMERA.tangent * CAMERA.aspect)) * (SCREEN.width / 2),
    y: SCREEN.height / 2 - (dot(seen, up) / depth / CAMERA.tangent) * (SCREEN.height / 2),
  }
}

const between = (span: Span | undefined, rest: number, progress: number): number => (span ? span[0] + (span[1] - span[0]) * progress : rest)

/** How long a moment lasts, in milliseconds. */
export function dollLength(moment: DollMoment): number {
  return (SCRIPTS[moment].reduce((sum, segment) => sum + segment.frames, 0) * 1000) / GAME_FPS
}

/** The doll's moment `ms` milliseconds after it began, for a Pokémon on that side; nothing once it is over. */
export function dollAt(moment: DollMoment, side: SceneSide, ms: number): DollFrame | undefined {
  let frame = Math.max(0, (ms * GAME_FPS) / 1000)
  for (const segment of SCRIPTS[moment]) {
    if (frame < segment.frames) return drawn(segment, frame / segment.frames, side)
    frame -= segment.frames
  }
  return undefined
}

function drawn(segment: Segment, progress: number, side: SceneSide): DollFrame {
  const stand = STANDS[side]
  // A step across is turned round on the far side, as the games' MOVE_STEP turns it for the foe's positions.
  const across = between(segment.across, 0, progress) * (side === 'near' ? -1 : 1)
  const place = onScreen(stand)
  const moved = onScreen([stand[0] + across, stand[1] + between(segment.up, 0, progress), stand[2]])
  return {
    shows: segment.shows,
    x: moved.x - place.x,
    y: moved.y - place.y,
    scaleX: between(segment.scaleX, 1, progress),
    opacity: between(segment.opacity, 1, progress),
    darken: between(segment.darken, 0, progress),
  }
}
