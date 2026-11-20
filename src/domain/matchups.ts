/**
 * What a move of each type does to a Pokémon, by its types alone: the
 * effectiveness of the game data (`TypeData.against`), multiplied over its
 * one or two types. An Ability that changes it (Levitate, Thick Fat…) is not
 * counted: the sheet says so.
 */
import type { TypeData } from '../data/types.ts'

/** The multipliers the sheet shows, strongest first. ×1 is left out: it is what is not said. */
export const MATCHUP_STEPS = [4, 2, 0.5, 0.25, 0] as const

export type MatchupStep = (typeof MATCHUP_STEPS)[number]

export interface Matchup {
  multiplier: MatchupStep
  /** The attacking types, by their ids, in the order of the game data. */
  types: string[]
}

/** The attacking types grouped by what they do to `defending` (type names as a species has them), ×1 left out, empty groups too. */
export function matchupsOf(defending: readonly string[], types: Readonly<Record<string, TypeData>>): Matchup[] {
  const ids = defending.map((type) => type.toLowerCase())
  const groups = new Map<number, string[]>()
  for (const attack of Object.values(types)) {
    const multiplier = ids.reduce((product, id) => product * (attack.against[id] ?? 1), 1)
    groups.set(multiplier, [...(groups.get(multiplier) ?? []), attack.id])
  }
  return MATCHUP_STEPS.flatMap((multiplier) => {
    const found = groups.get(multiplier)
    return found ? [{ multiplier, types: found }] : []
  })
}
