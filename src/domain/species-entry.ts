/**
 * A species as the Pokédex has it: its name, its number, its evolutions, its
 * place in a campaign's list. Never what a character's or an enemy's Pokémon
 * is now (its types, stats, Abilities, moves, picture): that is
 * `pokemonNow`, which knows its gender and, later, its form. The game data's
 * species are read through one of the two, so that a reading says which it
 * means (eslint.config.js holds the others to it).
 */
import type { DataPack, SpeciesData } from '../data/types.ts'

/** Nothing when the game data has no such species. */
export function speciesEntry(pack: DataPack, id: string): SpeciesData | undefined {
  return pack.species[id]
}
