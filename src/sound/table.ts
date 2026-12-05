/**
 * Which sound answers what happened: the one table of decision 440's "same
 * sound system as in the games". A cue is answered by one of the sounds the
 * build keeps (by its name here; the lock says which file it is), by a
 * Pokémon's cry, or by a sound made in code.
 */
import type { SoundCue } from './cues'
import type { SoundKind } from './volume'

/** The sounds the table names, by kind of sound: the build refuses a lock that lacks one. */
export const SOUND_FILES = [
  // Pokémon Essentials' (decision 449).
  'interface.cursor',
  'interface.decision',
  'interface.cancel',
  'interface.buzzer',
  'interface.open',
  'interface.close',
  // Essentials' hits and fall, the fan project's stats (decision 450).
  'effects.hitNormal',
  'effects.hitSuper',
  'effects.hitWeak',
  'effects.faint',
  'effects.statUp',
  'effects.statDown',
  // Black and White's own (decision 447).
  'jingle.healed',
  'jingle.levelUp',
  'jingle.item',
  'jingle.evolved',
] as const
export type SoundFile = (typeof SOUND_FILES)[number]

export type SoundRef =
  | { kind: SoundKind; file: SoundFile }
  /** A jingle: the music pauses for it and comes back after (decision 447). */
  | { kind: 'music'; jingle: SoundFile }
  /** A Pokémon's cry, by its species or form: the lock says which file is whose (decision 448). */
  | { kind: 'cries'; cry: string; lowered: boolean }
  /** Made in code (decision 459). */
  | { kind: 'effects'; made: 'thunder' }
  /** A sound of a fight's animation, by its id in the animations' list (decision 438): its volume and pitch are the animation's. */
  | { kind: 'effects'; animation: string; volume: number; pitch: number }

const JINGLE_FILES = { healed: 'jingle.healed', levelUp: 'jingle.levelUp', item: 'jingle.item', evolved: 'jingle.evolved' } as const satisfies Record<string, SoundFile>
const HIT_FILES = { normal: 'effects.hitNormal', super: 'effects.hitSuper', weak: 'effects.hitWeak' } as const satisfies Record<string, SoundFile>

export function soundOf(cue: SoundCue): SoundRef {
  switch (cue.cue) {
    case 'press':
    case 'pick':
      return { kind: 'interface', file: 'interface.decision' }
    case 'back':
      return { kind: 'interface', file: 'interface.cancel' }
    case 'cursor':
      return { kind: 'interface', file: 'interface.cursor' }
    case 'open':
      return { kind: 'interface', file: 'interface.open' }
    case 'close':
      return { kind: 'interface', file: 'interface.close' }
    case 'refused':
      return { kind: 'interface', file: 'interface.buzzer' }
    case 'hit':
      return { kind: 'effects', file: HIT_FILES[cue.effect] }
    case 'faint':
      return { kind: 'effects', file: 'effects.faint' }
    case 'statUp':
      return { kind: 'effects', file: 'effects.statUp' }
    case 'statDown':
      return { kind: 'effects', file: 'effects.statDown' }
    case 'cry':
      return { kind: 'cries', cry: cue.species, lowered: cue.lowered }
    case 'jingle':
      return { kind: 'music', jingle: JINGLE_FILES[cue.jingle] }
    case 'thunder':
      return { kind: 'effects', made: 'thunder' }
    case 'animation':
      return { kind: 'effects', animation: cue.sound, volume: cue.volume, pitch: cue.pitch }
  }
}
