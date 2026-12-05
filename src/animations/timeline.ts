/**
 * An animation in time (decision 438): which frame shows, which sounds are
 * due, and what its two planes show. The rules are Essentials' (v21.1, read
 * at commit ea7b5d56; none of its code taken), with one change: Essentials
 * draws whatever frame the clock has reached and forgets the frames it
 * skipped, so that on a slow screen a plane may stay where a skipped frame
 * should have moved it. Here a plane is worked out from every frame up to the
 * one shown, so an animation ends the same on any device. A sound is not
 * caught up: one that should have played more than a moment ago is left.
 */
import { ANIMATION_FPS, type AnimationData, type AnimationPlane, type AnimationTiming } from './animation'

/** The frame shown after so many milliseconds; past the last, the animation is over. */
export function frameAt(elapsedMs: number): number {
  return Math.floor((Math.max(0, elapsedMs) * ANIMATION_FPS) / 1000)
}

/** How late a sound may still be played: two frames, a tenth of a second. */
const LATE_FRAMES = 2

/** The sounds due once the frame shown goes from `from` (already played) to `to`: those of the frames between, but none more than a moment late. */
export function soundsDue(animation: Pick<AnimationData, 'timings'>, from: number, to: number): Extract<AnimationTiming, { kind: 'sound' }>[] {
  return animation.timings.filter(
    (timing): timing is Extract<AnimationTiming, { kind: 'sound' }> => timing.kind === 'sound' && timing.frame > from && timing.frame <= to && timing.frame >= to - LATE_FRAMES,
  )
}

type Color = [number, number, number, number]

/**
 * What one plane shows: a picture tiled across it, moved by `x` and `y` (Essentials' `ox` and `oy`: the picture is
 * shifted by their opposite), drawn towards a colour and seen through by its opacity; or, with no picture, one colour,
 * which Essentials draws as black drawn towards that colour.
 */
export interface PlaneState {
  picture: string | null
  x: number
  y: number
  pictureOpacity: number
  pictureColor: Color
  colorOpacity: number
  color: Color
}

const EMPTY: PlaneState = { picture: null, x: 0, y: 0, pictureOpacity: 0, pictureColor: [0, 0, 0, 0], colorOpacity: 0, color: [0, 0, 0, 0] }

/** Where a change starts from: Essentials keeps one per plane, taken when a change's frame comes. */
interface Start {
  x: number
  y: number
  opacity: number
  color: Color
}

/** Both planes as they stand at a frame, every frame before it played in order. */
export function planesAt(animation: Pick<AnimationData, 'timings'>, frame: number): Record<AnimationPlane, PlaneState> {
  return { back: planeAt(animation.timings, 'back', frame), front: planeAt(animation.timings, 'front', frame) }
}

function planeAt(timings: readonly AnimationTiming[], plane: AnimationPlane, frame: number): PlaneState {
  const own = timings.filter((timing) => timing.kind !== 'sound' && timing.plane === plane)
  if (own.length === 0) return EMPTY
  let state: PlaneState = EMPTY
  let start: Start = { x: 0, y: 0, opacity: 0, color: [0, 0, 0, 0] }
  for (let at = 0; at <= frame; at++) {
    // First what changes over frames moves on, then what happens at this very frame: Essentials' order.
    for (const timing of own) {
      if (timing.kind !== 'change' || timing.over <= 0 || at <= timing.frame || at > timing.frame + timing.over) continue
      state = changed(state, timing, start, (at - timing.frame) / timing.over)
    }
    for (const timing of own) {
      if (timing.frame !== at) continue
      if (timing.kind === 'set') state = set(timing)
      else if (timing.kind === 'change') start = state.picture === null ? { x: 0, y: 0, opacity: state.colorOpacity, color: state.color } : { x: state.x, y: state.y, opacity: state.pictureOpacity, color: state.pictureColor }
    }
  }
  return state
}

function set(timing: Extract<AnimationTiming, { kind: 'set' }>): PlaneState {
  if (timing.picture === null) return { ...EMPTY, color: timing.color, colorOpacity: timing.opacity }
  return { ...EMPTY, picture: timing.picture, x: -timing.x, y: -timing.y, pictureColor: timing.color, pictureOpacity: timing.opacity }
}

/** RGSS keeps an opacity and a colour's channels within 0 and 255 each time it is given one. */
const byte = (value: number): number => Math.min(255, Math.max(0, value))

function changed(state: PlaneState, timing: Extract<AnimationTiming, { kind: 'change' }>, start: Start, fraction: number): PlaneState {
  const towards = (from: number, to: number | null): number => (to === null ? from : byte(from + (to - from) * fraction))
  const color: Color = [towards(start.color[0], timing.color[0]), towards(start.color[1], timing.color[1]), towards(start.color[2], timing.color[2]), towards(start.color[3], timing.color[3])]
  if (state.picture === null) return { ...state, colorOpacity: timing.opacity === null ? state.colorOpacity : towards(start.opacity, timing.opacity), color }
  return {
    ...state,
    // Essentials moves a picture from where it was by the gap to where it goes, the other way: kept as it does it.
    x: timing.x === null ? state.x : start.x - (timing.x - start.x) * fraction,
    y: timing.y === null ? state.y : start.y - (timing.y - start.y) * fraction,
    pictureOpacity: timing.opacity === null ? state.pictureOpacity : towards(start.opacity, timing.opacity),
    pictureColor: color,
  }
}
