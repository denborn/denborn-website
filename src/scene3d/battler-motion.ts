/**
 * How a Pokémon moves on the 2.5D scene, as the Battler moved it (decisions 257, 466 and 519): it slides in from its
 * own side, leaves by it, sinks and greys when downed, drops out of sight when gone, lunges when it uses a move and
 * blinks when it takes a hit. Times in milliseconds; offsets in DS pixels. The timings are the kit's (`src/ui/motion.ts`).
 * With less motion everything stands where it ends, and nothing lunges or blinks.
 */
import { DURATION, EASE, HOLD } from '../ui/motion'

export type Pose = 'standing' | 'downed' | 'gone'

/** What a Pokémon looks like at a moment, apart from a move's animation. */
export interface BattlerLook {
  dx: number
  dy: number
  opacity: number
  /** How grey (0 to 1) and how bright (1 as it is). */
  grey: number
  bright: number
}

interface Posed {
  dy: number
  opacity: number
  grey: number
  bright: number
}

const POSES: Readonly<Record<Pose, Posed>> = {
  standing: { dy: 0, opacity: 1, grey: 0, bright: 1 },
  downed: { dy: 5, opacity: 1, grey: 0.85, bright: 0.6 },
  gone: { dy: 28, opacity: 0, grey: 0.85, bright: 0.6 },
}
const SLIDE = 48
const LUNGE = { x: 8, y: -4 }
const BLINK = { seconds: 0.42, keys: [1, 0, 1, 0, 1, 0, 1] }

/** A cubic Bézier easing, as CSS and Motion draw it. */
export function bezier([x1, y1, x2, y2]: readonly [number, number, number, number]): (t: number) => number {
  const at = (a: number, b: number, s: number): number => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3
  return (t) => {
    if (t <= 0) return 0
    if (t >= 1) return 1
    let lo = 0
    let hi = 1
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2
      if (at(x1, x2, mid) < t) lo = mid
      else hi = mid
    }
    return at(y1, y2, (lo + hi) / 2)
  }
}
const OUT = bezier(EASE.out)
const IN = bezier(EASE.in)
const SNAP = bezier(EASE.snap)

const progress = (time: number, from: number, seconds: number): number => Math.min(1, Math.max(0, (time - from) / (seconds * 1000)))
const mix = (a: number, b: number, t: number): number => a + (b - a) * t

/** One Pokémon on one side: when it came, its pose and when that began, its last cue. */
export interface Track {
  key: string
  /** −1 slides in from the left (the player's side), 1 from the right. */
  from: -1 | 1
  entered: number
  pose: Pose
  posed: number
  /** Where its pose began from. */
  before: Posed
  cue?: { move: 'attack' | 'hit'; beat: string; at: number }
  /** Since when it leaves, by its own side. */
  left?: number
}

/** The track after a frame: a new Pokémon begins its entry, a new pose or cue begins at this time. */
export function follow(track: Track | undefined, key: string, side: 'near' | 'far', pose: Pose, cue: { move: 'attack' | 'hit'; beat: string } | undefined, time: number): Track {
  if (track?.key !== key) return { key, from: side === 'near' ? -1 : 1, entered: time, pose, posed: -Infinity, before: POSES[pose], ...(cue ? { cue: { ...cue, at: time } } : {}) }
  let next = track
  if (pose !== track.pose) next = { ...next, pose, posed: time, before: posedAt(track, time) }
  if (cue && cue.beat !== track.cue?.beat) next = { ...next, cue: { ...cue, at: time } }
  return next
}

/** Where a pose stands at a time, between where it began and where it goes. */
function posedAt(track: Track, time: number): Posed {
  const goal = POSES[track.pose]
  const standing = track.pose === 'standing'
  const t = (standing ? SNAP : IN)(progress(time, track.posed, standing ? DURATION.move : DURATION.slow))
  return { dy: mix(track.before.dy, goal.dy, t), opacity: mix(track.before.opacity, goal.opacity, t), grey: mix(track.before.grey, goal.grey, t), bright: mix(track.before.bright, goal.bright, t) }
}

/** What a tracked Pokémon looks like at a time. */
export function lookAt(track: Track, time: number, reduced: boolean): BattlerLook {
  if (reduced) {
    const pose = POSES[track.pose]
    return { dx: 0, dy: pose.dy, opacity: track.left === undefined ? pose.opacity : 0, grey: pose.grey, bright: pose.bright }
  }
  const posed = posedAt(track, time)
  // Its entry: from its side, seen more and more.
  const entry = OUT(progress(time, track.entered, DURATION.move))
  let dx = track.from * SLIDE * (1 - entry)
  let dy = posed.dy
  let opacity = posed.opacity * entry
  const cue = track.cue
  if (cue?.move === 'attack') {
    // Out and back, each half eased out; the foe's lunge is turned the other way.
    const t = progress(time, cue.at, DURATION.move)
    const reach = t < 0.5 ? OUT(t * 2) : 1 - OUT((t - 0.5) * 2)
    const toward = track.from === -1 ? 1 : -1
    dx += LUNGE.x * toward * reach
    dy += LUNGE.y * toward * reach
  }
  if (cue?.move === 'hit') {
    const t = progress(time, cue.at, BLINK.seconds)
    const step = (BLINK.keys.length - 1) * t
    const key = Math.min(BLINK.keys.length - 1, Math.floor(step) + HOLD(step - Math.floor(step)))
    opacity *= BLINK.keys[key] ?? 1
  }
  if (track.left !== undefined) {
    const t = IN(progress(time, track.left, DURATION.quick))
    dx += track.from * SLIDE * t
    opacity *= 1 - t
  }
  return { dx, dy, opacity, grey: posed.grey, bright: posed.bright }
}

/** Whether a Pokémon that left has finished leaving. */
export const gone = (track: Track, time: number, reduced: boolean): boolean => track.left !== undefined && (reduced || time - track.left >= DURATION.quick * 1000)
