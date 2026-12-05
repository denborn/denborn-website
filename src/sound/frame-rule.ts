/**
 * What is heard of the cues asked for within one frame. One press can be told
 * several times over: the key is pressed, the popup it opens opens, and the
 * game master's answer may refuse it. The games make one sound for it, the
 * one that says most; so of the interface's cues only the strongest is
 * heard. Any other cue asked twice in the frame (a screen drawn twice, as
 * React does in development) is heard once.
 */
import type { CueName, SoundCue } from './cues'

/** The interface's cues, the strongest first. */
const INTERFACE: readonly CueName[] = ['refused', 'open', 'close', 'back', 'pick', 'press', 'cursor']

const rankOf = (cue: SoundCue): number => INTERFACE.indexOf(cue.cue)

export function heardInFrame(cues: readonly SoundCue[]): SoundCue[] {
  let strongest: SoundCue | undefined
  const others: SoundCue[] = []
  const seen = new Set<string>()
  for (const cue of cues) {
    const rank = rankOf(cue)
    if (rank >= 0) {
      if (!strongest || rank < rankOf(strongest)) strongest = cue
      continue
    }
    const key = JSON.stringify(cue)
    if (seen.has(key)) continue
    seen.add(key)
    others.push(cue)
  }
  return strongest ? [strongest, ...others] : others
}
