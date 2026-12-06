/**
 * While a fight waits, the camera as Black 2 and White 2 move it (decision 499): it rests, and after 900 frames
 * (effect.c:367-371) one of six idle scripts plays, picked at random but never the one before, the first never the
 * first (effect.c:296, 1398-1444); each ends back on the saved camera and the next follows at once. Each script's figures
 * are read from `res/battle/animations/effects/idle_camera_1.s` to `_6.s` (their first variant, the only one played:
 * vm.c:655-660, effect.c:431); the camera steps as view_camera.c steps it (camera-move.ts). Read in the B2W2 decompilation
 * and written anew; none of its code taken.
 */
import type { BwCamera } from '../animations/bw/camera'
import { type CameraMove, cameraMove, stepCameraMove } from '../animations/bw/camera-move'

/** The frames a fight waits before its first idle script. */
export const IDLE_WAIT = 900

/**
 * A step of an idle script: a camera move (`CameraMove 1`, absolute, no wait between steps), waited for, and in one
 * script waited for at least so many frames (`WaitFrames` before the `Wait`); a hold (`WaitFrames` after it); or the move
 * back to the saved camera (`CameraMovePreset 1, 13`).
 */
type IdleStep =
  | { to: BwCamera; frames: number; brake: number; atLeast?: number }
  | { hold: number }
  | { back: true; frames: number; brake: number }

const to = (px: number, py: number, pz: number, tx: number, ty: number, tz: number): BwCamera => ({ position: [px, py, pz], target: [tx, ty, tz] })
const back = (frames: number, brake: number): IdleStep => ({ back: true, frames, brake })

export const IDLE_SCRIPTS: readonly (readonly IdleStep[])[] = [
  [
    { to: to(0xab33, 0x6b33, 0x114cd, 0x4000, 0x299a, 0), frames: 90, brake: 82 },
    { to: to(0xb33, 0x5b33, 0x144cd, -0x1000, 0x199a, 0x3000), frames: 500, brake: 480 },
    { to: to(0xb33, 0x5b33, 0x14800, -0x1000, 0x199a, 0x3333), frames: 30, brake: 20 },
    back(50, 40),
  ],
  [
    { to: to(0x8b33, 0x6b33, 0x114cd, 0x4000, 0x299a, 0), frames: 40, brake: 30, atLeast: 65 },
    { to: to(0xb33, 0x5b33, 0x114cd, -0x4000, 0x199a, 0), frames: 450, brake: 430, atLeast: 480 },
    back(50, 40),
  ],
  [
    { to: to(0x1b33, 0x5333, 0x114cd, -0x5000, 0x119a, 0), frames: 100, brake: 90 },
    { to: to(0x8b33, 0x4333, 0x114cd, 0x2000, 0x19a, 0), frames: 400, brake: 380 },
    back(50, 40),
  ],
  [
    { to: to(0x7b33, 0x7b33, 0x114cd, 0x1000, 0x499a, 0), frames: 45, brake: 35 },
    { to: to(0x7b33, 0x5333, 0x12ccd, 0x1000, 0x219a, 0x1800), frames: 120, brake: 100 },
    { hold: 100 },
    back(50, 40),
  ],
  [
    { to: to(0x4b33, 0x4333, 0x134cd, -0x2000, 0x19a, 0x2000), frames: 30, brake: 20 },
    { to: to(0xab33, 0x8333, 0x134cd, 0x4000, 0x419a, 0x2000), frames: 80, brake: 70 },
    { to: to(0xbb33, 0x9333, 0x134cd, 0x5000, 0x519a, 0x2000), frames: 150, brake: 140 },
    back(50, 40),
  ],
  [
    { to: to(0xab33, 0x8b33, 0x104cd, 0x4000, 0x499a, -0x1000), frames: 100, brake: 90 },
    { hold: 50 },
    { to: to(0x8b33, 0x6333, 0x11ccd, 0x2000, 0x219a, 0x800), frames: 50, brake: 42 },
    { hold: 50 },
    { to: to(0x2b33, 0x6333, 0x11ccd, -0x3000, 0x219a, 0x800), frames: 120, brake: 110 },
    { hold: 120 },
    { to: to(0x6b33, 0x5999, 0x11ccd, 0x1000, 0x1800, 0x800), frames: 150, brake: 100 },
    { to: to(0x7333, 0x54cc, 0x11ccd, 0x1800, 0x1333, 0x800), frames: 100, brake: 0 },
    { hold: 50 },
    back(100, 90),
  ],
]

/** A fight waiting: where its camera is, how long it has waited, which script plays and where in it. */
export interface Waiting {
  camera: BwCamera
  /** The camera it rests on and that the scripts go back to: the command zoom while a command is chosen, the default once the choice is made. */
  saved: BwCamera
  waited: number
  /** The script played last, 0 to 5: 0 before any (the games' work starts zeroed), so the first is never the first. */
  last: number
  playing?: { script: number; step: number; move: CameraMove | undefined; frames: number }
}

export function startWaiting(saved: BwCamera): Waiting {
  return { camera: saved, saved, waited: 0, last: 0 }
}

/** The script after `last`: any other of the six, each as likely, `random` giving a number from 0 to 1. */
export function nextScript(last: number, random: () => number): number {
  const pick = Math.min(IDLE_SCRIPTS.length - 2, Math.floor(random() * (IDLE_SCRIPTS.length - 1)))
  return pick >= last ? pick + 1 : pick
}

/** One of the games' frames of waiting. */
export function waitFrame(waiting: Waiting, random: () => number): Waiting {
  if (!waiting.playing && waiting.waited < IDLE_WAIT) return { ...waiting, waited: waiting.waited + 1 }
  const playing = waiting.playing ?? { script: nextScript(waiting.last, random), step: 0, move: undefined, frames: 0 }
  const script = IDLE_SCRIPTS[playing.script] ?? []
  const step = script[playing.step]
  if (!step) return waitFrame({ ...waiting, last: playing.script, playing: undefined }, random)
  // A step begins: its move starts from where the camera is.
  const move = playing.frames === 0 && !('hold' in step) ? cameraMove(waiting.camera, 'back' in step ? waiting.saved : step.to, step.frames, 0, step.brake) : playing.move
  const moved = move ? stepCameraMove(waiting.camera, move) : { camera: waiting.camera, move: undefined }
  const frames = playing.frames + 1
  const needed = 'hold' in step ? step.hold : 'atLeast' in step ? (step.atLeast ?? 0) : 0
  const done = moved.move === undefined && frames >= needed
  return {
    ...waiting,
    camera: moved.camera,
    playing: done ? { script: playing.script, step: playing.step + 1, move: undefined, frames: 0 } : { ...playing, move: moved.move, frames },
  }
}
