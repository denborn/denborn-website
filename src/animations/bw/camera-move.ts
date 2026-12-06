/**
 * A move of Black and White's battle camera (view_camera.c, as Denborn's script machine plays it): from where it is to
 * a position and a target, one step a frame (every `wait + 1` frames), each step halved once `brake` steps are done,
 * every axis stopping on its goal. Read in the B2W2 decompilation and written anew; none of its code taken.
 */
import type { BwCamera } from './camera'
import type { Vec } from './fixed'

export interface CameraMove {
  position: Vec
  target: Vec
  /** What each of the six figures (position, then target) moves a step, in 4096ths. */
  step: readonly number[]
  wait: number
  counter: number
  brake: number
}

/** A move begun from `from`: each step the distance over `frames`, rounded as the games' FX_Div. */
export function cameraMove(from: BwCamera, to: BwCamera, frames: number, wait: number, brake: number): CameraMove {
  const goal = [...to.position, ...to.target]
  const step = [...from.position, ...from.target].map((value, at) => {
    const end = goal[at] ?? value
    if (end === value) return 0
    const each = Math.floor(((end - value) * 4096) / (Math.max(1, frames) * 4096) + 0.5)
    return each === 0 ? Math.sign(end - value) : each
  })
  return { position: [...to.position], target: [...to.target], step, wait, counter: wait, brake }
}

/** One frame of a move: where the camera is after it, and the move still going, none once it has arrived. */
export function stepCameraMove(camera: BwCamera, move: CameraMove): { camera: BwCamera; move: CameraMove | undefined } {
  if (move.counter > 0) return { camera, move: { ...move, counter: move.counter - 1 } }
  let { step, brake } = move
  if (brake > 0) {
    brake -= 1
    if (brake === 0) step = step.map((each) => (each >> 1 === 0 ? each : each >> 1))
  }
  const now = [...camera.position, ...camera.target]
  const goal = [...move.position, ...move.target]
  const next = now.map((value, at) => {
    const end = goal[at] ?? value
    const each = step[at] ?? 0
    const moved = value + each
    return each === 0 || (each > 0 ? moved >= end : moved <= end) ? end : moved
  })
  const moved: BwCamera = { position: [next[0] ?? 0, next[1] ?? 0, next[2] ?? 0], target: [next[3] ?? 0, next[4] ?? 0, next[5] ?? 0] }
  const arrived = next.every((value, at) => value === goal[at])
  return { camera: moved, move: arrived ? undefined : { ...move, step, brake, counter: move.wait } }
}
