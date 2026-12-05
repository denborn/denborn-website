/**
 * What happened, as the screens tell the sound (decision 440): a key was
 * pressed, a popup opened, a Pokémon was hit. A screen says what happened in
 * the app's own words and never which file answers it: the table
 * (table.ts) does. So "the same sound system as in the games" is one table
 * to fill, and a new screen gets its sounds by telling what happens on it.
 *
 * Sound is presentation: nothing of the game depends on a cue, and whatever a
 * sound says is also shown.
 */

/** How a hit landed: each has the games' own sound (decision 450). */
export type HitEffect = 'normal' | 'super' | 'weak'

/** The games' short pieces of music (decision 447): they follow the music's volume, and the music pauses for them. */
export const JINGLES = ['healed', 'levelUp', 'item', 'evolved'] as const
export type Jingle = (typeof JINGLES)[number]

export type SoundCue =
  /** A key was pressed: the games' decision. */
  | { cue: 'press' }
  /** A key that goes back or says no was pressed: the games' cancel. */
  | { cue: 'back' }
  /** The cursor moved: a wheel's row reached the middle, a carousel stepped. */
  | { cue: 'cursor' }
  /** A wheel's middle row was picked. */
  | { cue: 'pick' }
  /** A popup or a tray opened, or closed. */
  | { cue: 'open' }
  | { cue: 'close' }
  /** Something asked was refused: the games' buzzer. */
  | { cue: 'refused' }
  /** A Pokémon was hit by a move. */
  | { cue: 'hit'; effect: HitEffect }
  /** A Pokémon fell (decision 439). */
  | { cue: 'faint' }
  /** A stat went up or down (decision 439). */
  | { cue: 'statUp' }
  | { cue: 'statDown' }
  /** A Pokémon's cry, by the species or form it shows; lowered as it falls, as in the games. */
  | { cue: 'cry'; species: string; lowered: boolean }
  | { cue: 'jingle'; jingle: Jingle }
  /** A bolt struck the title screen (decision 459). */
  | { cue: 'thunder' }
  /**
   * A sound of a fight's animation (decision 438), by its id in the animations' list, at the animation's volume and
   * pitch (percent, as Essentials gives them). It is heard only if it is decoded already: never late.
   */
  | { cue: 'animation'; sound: string; volume: number; pitch: number }

export type CueName = SoundCue['cue']
