/**
 * Which music plays (decisions 453 to 456): the menu's outside a session; in
 * a session, the game master's pick, else the session's own track; in a
 * fight, the game master's pick for it, else Vs. Wild Pokémon, then the
 * victory's once won; after the fight, the session's again. One music plays
 * at a time, and each device works it out from the game master's picks and
 * its own state, so that a device still telling the last round keeps its own
 * battle music until its own end.
 */

/** A track by its id among the sounds kept: where it comes from, then its name ("bw.pokemon-center"). */
export type TrackId = `${string}.${string}`
/** The game master's SILENCE (decision 456): having no dot, no track is called so. */
export const SILENCE = 'silence'
export type MusicChoice = TrackId | typeof SILENCE

/** The tracks that play when nobody picked one: the menu's (decision 458), the session's (454), the fight's and the victory's (455), the evolution's. */
export interface MusicDefaults {
  /** SILENCE while the menu's music is not yet pinned. */
  menu: MusicChoice
  session: TrackId
  wild: TrackId
  victory: TrackId
  evolution: TrackId
}

export type MusicPlace =
  | { at: 'outside' }
  | {
      at: 'session'
      /** The game master's pick for the session, held until changed (decision 456). */
      pick?: MusicChoice | undefined
      fight?: FightMusic | undefined
      /** A Pokémon of the party is evolving on the den: the games' evolution music plays over it. */
      evolving?: boolean | undefined
    }

export interface FightMusic {
  /** The game master's pick during this fight. */
  pick?: MusicChoice | undefined
  /** How the fight ended, once this device shows its end. A fight not won ends its music, as a loss does in the games. */
  end?: 'won' | 'lost' | undefined
}

export function musicNow(place: MusicPlace, defaults: MusicDefaults): MusicChoice {
  if (place.at === 'outside') return defaults.menu
  const { fight } = place
  if (place.evolving) return defaults.evolution
  if (!fight) return place.pick ?? defaults.session
  if (fight.end === 'won') return defaults.victory
  if (fight.end === 'lost') return SILENCE
  return fight.pick ?? defaults.wild
}

/**
 * Where a track loops back to and from, in seconds, and over how long the
 * jump is crossfaded: a soundtrack's loop comes back alike, not identical
 * (scripts/assets/lib/loop-finder.ts), and the blend hides what differs; a
 * loop made to repeat exactly needs none.
 */
export interface Loop {
  start: number
  end: number
  crossfade?: number
}

/** How long the jump of a loop that only comes back alike is crossfaded, in seconds: its start is pinned at least this far into the likeness. */
export const LOOP_CROSSFADE = 0.1
