/**
 * The clock of an animation playing (decision 438): Motion's frame loop, read
 * as Essentials' 20 frames a second. It gives the frame to draw, and hands
 * over each sound as its frame comes (timeline.ts leaves one that would be
 * heard late). A new key starts it again; past its last frame it gives
 * nothing.
 */
import { useAnimationFrame } from 'motion/react'
import { useRef, useState } from 'react'
import type { AnimationData, AnimationTiming } from './animation'
import { frameAt, soundsDue } from './timeline'

export interface ClockedAnimation {
  /** Which playing this is: the same animation played again is another. */
  key: string
  data: AnimationData
  /** How long after the key comes it begins, in milliseconds: a doll steps aside first (decision 471). */
  delay?: number
}

/**
 * The frame to draw, with what `measure` found as that frame came (where the Pokémon stand, which the camera moves);
 * nothing before the first frame and after the last.
 */
export function useAnimationClock<T = undefined>(
  playing: ClockedAnimation | undefined,
  onSounds: (due: Extract<AnimationTiming, { kind: 'sound' }>[]) => void,
  measure?: () => T,
): { frame: number; measured: T | undefined } | undefined {
  const [shown, setShown] = useState<{ key: string; frame: number; measured: T | undefined } | undefined>(undefined)
  const run = useRef<{ key: string; start: number | undefined; last: number; done: boolean } | undefined>(undefined)
  useAnimationFrame((time) => {
    if (!playing) return
    if (run.current?.key !== playing.key) run.current = { key: playing.key, start: undefined, last: -1, done: false }
    const current = run.current
    if (current.done) return
    current.start ??= time
    const elapsed = time - current.start - (playing.delay ?? 0)
    if (elapsed < 0) return
    const frame = frameAt(elapsed)
    if (frame === current.last) return
    const due = soundsDue(playing.data, current.last, frame)
    if (due.length > 0) onSounds(due)
    current.last = frame
    if (frame >= playing.data.frames.length) {
      current.done = true
      setShown(undefined)
    } else setShown({ key: current.key, frame, measured: measure?.() })
  })
  return playing && shown?.key === playing.key ? { frame: shown.frame, measured: shown.measured } : undefined
}
