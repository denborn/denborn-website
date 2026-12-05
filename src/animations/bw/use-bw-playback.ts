/**
 * The clock of one of Black and White's own animations playing (decision
 * 483): Motion's frame loop, read as the games' 60 frames a second. The
 * script machine is stepped up to the frame the time has reached (several
 * at once after a slow frame) and the last is shown. It says when the
 * script starts its first sound, where the fan project's sound for the move
 * starts in its place, and each cry it plays. A new key starts it again.
 */
import { useAnimationFrame } from 'motion/react'
import { useRef, useState } from 'react'
import { type BwFrame, BwPlayback, type BwSide, type BwStart, type BwWorld } from './vm'

/** The games' frames a second. */
export const BW_FPS = 60

export interface BwPlaying {
  /** Which playing this is: the same animation played again is another. */
  key: string
  world: BwWorld
  start: BwStart
  /** How long after the key comes it begins, in milliseconds: a doll steps aside first (decision 471). */
  delay?: number
}

export interface BwEvents {
  /** The script starts its first sound. */
  onFirstSound?: () => void
  /** The script plays a side's Pokémon's cry. */
  onCry?: (side: BwSide) => void
}

/** The frame to show; nothing before the first and after the last. */
export function useBwPlayback(playing: BwPlaying | undefined, events: BwEvents = {}): BwFrame | undefined {
  const [shown, setShown] = useState<{ key: string; frame: BwFrame } | undefined>(undefined)
  const run = useRef<{ key: string; playback: BwPlayback; start: number | undefined; sounded: boolean; cries: number; done: boolean } | undefined>(undefined)
  useAnimationFrame((time) => {
    if (!playing) return
    if (run.current?.key !== playing.key) run.current = { key: playing.key, playback: new BwPlayback(playing.world, playing.start), start: undefined, sounded: false, cries: 0, done: false }
    const current = run.current
    if (current.done) return
    current.start ??= time
    const elapsed = time - current.start - (playing.delay ?? 0)
    if (elapsed < 0) return
    const reached = Math.floor((elapsed * BW_FPS) / 1000)
    const { playback } = current
    let going = true
    while (going && playback.frame <= reached) going = playback.step()
    if (!current.sounded && playback.sounds.length > 0) {
      current.sounded = true
      events.onFirstSound?.()
    }
    for (; current.cries < playback.cries.length; current.cries++) {
      const cry = playback.cries[current.cries]
      if (cry) events.onCry?.(cry.side)
    }
    const frame = playback.shownFrame
    if (!going) {
      current.done = true
      setShown(undefined)
    } else if (frame) setShown({ key: current.key, frame })
  })
  return playing && shown?.key === playing.key ? shown.frame : undefined
}
