/**
 * When a sound may be heard. A browser plays nothing before a first tap
 * (decision 440); an iPhone stops the audio for a call ("interrupted"); an
 * app left for another is hidden. A sound asked while it cannot be heard is
 * dropped, not kept: a wheel turned before the first tap is not heard all at
 * once after it. The music is held, and plays as soon as it can.
 */

/** The browser's audio as it stands, as its context says, or none at all. */
export type AudioState = 'suspended' | 'running' | 'closed' | 'interrupted' | 'unavailable'

export interface Gate {
  audio: AudioState
  /** The page is not shown: another app or tab is in front. */
  hidden: boolean
}

export type Fate = 'play' | 'hold' | 'drop'

export function fateOf(what: 'music' | 'sound', gate: Gate): Fate {
  if (gate.audio === 'unavailable' || gate.audio === 'closed') return 'drop'
  if (gate.audio === 'running' && !gate.hidden) return 'play'
  return what === 'music' ? 'hold' : 'drop'
}

/** Whether the audio waits for a tap or a key to start again: whenever it is not running, though it could, and the page is shown. */
export function awaitsGesture(gate: Gate): boolean {
  return !gate.hidden && (gate.audio === 'suspended' || gate.audio === 'interrupted')
}
