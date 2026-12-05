/**
 * The timing of a looping track, worked out apart from the audio that plays
 * it. A copy of the track plays from some point of it; a little before the
 * loop's end the next copy starts from as far before the loop's start, and
 * the two are crossfaded, so that the jump is not heard (src/sound/music.ts,
 * `Loop`). A loop made to repeat exactly has no crossfade: its next copy
 * starts the moment the first reaches the loop's end.
 */
import type { Loop } from './music'

/** A copy of a track playing: when it started, in the audio's own time, and from where in the track, both in seconds. */
export interface Copy {
  at: number
  from: number
}

/** When the copy playing hands over to the next, where the next starts, and how long the two are crossfaded. */
export function handover(playing: Copy, loop: Loop): Copy & { fade: number } {
  const fade = loop.crossfade ?? 0
  return { at: playing.at + (loop.end - fade - playing.from), from: loop.start - fade, fade }
}

/** Where in the track a copy stands at `now`, as heard: once past the loop's end, the next copy's place. */
export function standing(playing: Copy, now: number, length: number, loop?: Loop): number {
  const position = playing.from + Math.max(0, now - playing.at)
  if (!loop) return position % length
  if (position < loop.end) return position
  return loop.start + ((position - loop.start) % (loop.end - loop.start))
}
