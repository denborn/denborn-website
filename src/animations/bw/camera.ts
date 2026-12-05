/**
 * Black and White's battle camera (decision 483): where it stands and looks
 * as a fight begins, the places its move scripts take it to in a single
 * battle, and how a point of the battle's world lands on the 256 by 192
 * screen. Read in the B2W2 decompilation (fuddlesworth/pokebw2 at commit
 * 0d9be105: `src/battle/view/view_camera.c`, the camera tables of
 * `src/move_effect/move_effect_battle_view_effect_vm.c`, the SDK's look-at
 * and perspective) and written anew; none of its code taken. World units are
 * the games' 4096ths.
 */
import type { Vec } from './fixed'

export interface BwCamera {
  position: Vec
  target: Vec
}

/** A point of the world on the screen: in pixels, and how far in front of the camera it is, in world units. */
export interface ScreenPoint {
  x: number
  y: number
  depth: number
}

const fx = (value: number): number => Math.round(value * 4096)

/** Where the camera is as a fight begins (`BattleViewCamera_GetDefaultPositionTarget`). */
export const DEFAULT_CAMERA: BwCamera = { position: [fx(6.7), fx(6.7), fx(17.3)], target: [0, fx(2.6), 0] }

/** The single battle's two cameras, on the player's Pokémon and on the foe (`sCameraPositionSingle`, `sCameraTargetSingle`). */
export const SINGLE_CAMERAS: readonly [BwCamera, BwCamera] = [
  { position: [0x5ca6, fx(5.95), 0x13cc3], target: [-0xe8d, fx(1.85), 0x27f6] },
  { position: [0x6994, fx(6.95), 0x6e79], target: [-0x19f, fx(2.85), -0xa654] },
]

/** Where each side's Pokémon stands in a single battle, at its feet (`DEFAULT_POSITION_SINGLE`): the player's 0, the foe's 1. */
export const SINGLE_POSITIONS: readonly [Vec, Vec] = [
  [0x800, 0x666, 0x7000],
  [0x4cd, 0x666, -0xa000],
]

/** The tangent of half the camera's height (13°: sin 0x399, cos 0xf97) and its width for a height. */
const TANGENT = 0x399 / 0xf97
const ASPECT = 5530 / 4096

const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const crossOf = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: Vec): Vec => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / length, a[1] / length, a[2] / length]
}

/** The camera's three axes: across, up and backwards (the SDK's look-at). */
export function cameraAxes(camera: BwCamera): { side: Vec; up: Vec; back: Vec } {
  const back = unit(minus(camera.position, camera.target))
  const side = unit(crossOf([0, 1, 0], back))
  return { side, up: crossOf(back, side), back }
}

/** A point of the world (4096ths) in the camera's own frame, in world units: x across, y up, z backwards (negative in front). */
export function inView(point: Vec, camera: BwCamera): Vec {
  const { side, up, back } = cameraAxes(camera)
  const seen: Vec = minus(point, camera.position).map((value) => value / 4096) as Vec
  return [dot(seen, side), dot(seen, up), dot(seen, back)]
}

/** A point of the camera's frame on the screen. */
export function viewOnScreen(view: Vec): ScreenPoint {
  const depth = -view[2]
  const x = view[0] / depth / (TANGENT * ASPECT)
  const y = view[1] / depth / TANGENT
  return { x: (x + 1) * 128, y: (1 - y) * 96, depth }
}

/** A point of the world on the screen. */
export function onScreen(point: Vec, camera: BwCamera): ScreenPoint {
  return viewOnScreen(inView(point, camera))
}

/** How many screen pixels a world unit across is, at a depth. */
export function pixelsPerUnit(depth: number): { x: number; y: number } {
  return { x: 128 / (TANGENT * ASPECT * depth), y: 96 / (TANGENT * depth) }
}

/**
 * A world point as the ortho particle camera sees it (`BattleViewEffectVM_ProjectToScreen`): x from −4 to 4 across the
 * screen, y from −3 to 3 up it, in 4096ths; z the perspective's clip depth, not divided.
 */
export function onOrthoScreen(point: Vec, camera: BwCamera): Vec {
  const view = inView(point, camera)
  const depth = -view[2]
  const x = view[0] / depth / (TANGENT * ASPECT)
  const y = view[1] / depth / TANGENT
  // The clip depth of the SDK's perspective (near 1, far 512): z·(f + n)/(n − f) + 2nf/(n − f), negated.
  const clip = view[2] * (513 / -511) + (2 * 512) / -511
  return [Math.round(x * 4 * 4096), Math.round(y * 3 * 4096), Math.round(-clip * 4096)]
}

/** A point of the ortho particle camera on the screen: 32 pixels a unit; its depth recovered from the clip depth. */
export function orthoOnScreen(point: Vec): ScreenPoint {
  const z = point[2] / 4096
  return { x: (point[0] / 4096 + 4) * 32, y: (3 - point[1] / 4096) * 32, depth: (1024 - 511 * z) / 513 }
}

/** The camera a `CameraMovePreset` goes to in a single battle; none for a preset that does not move it there. */
export function presetCamera(preset: number, attacker: 0 | 1, defender: 0 | 1): BwCamera | undefined {
  switch (preset) {
    case 8:
    case 17:
      return DEFAULT_CAMERA
    case 0:
    case 1:
      return SINGLE_CAMERAS[preset]
    case 9:
    case 10:
    case 21:
      return SINGLE_CAMERAS[attacker]
    case 11:
    case 12:
      return SINGLE_CAMERAS[defender]
    default:
      return undefined
  }
}
