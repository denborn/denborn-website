/**
 * A campaign's playable Pokémon, from how its game master chose them
 * (decision 577): those the filters leave, narrowed to a handpick when one
 * was made. The rules keep the species this gives; the choice itself is the
 * editor's memory, and is read back so that the editor opens on exactly the
 * species the rules have, whatever was kept of it.
 */
import { generationOf } from '../data/generations.ts'
import type { DataPack, SpeciesData } from '../data/types.ts'
import type { ChoiceFilters, SpeciesChoice } from '../shared/schema/species-choice.ts'
import { isFinalStage, isFirstStage, isLegendary, statTotalOf } from './species-search.ts'

/** Every Pokémon passes. */
export const NO_FILTERS: ChoiceFilters = { generations: [], stage: 'any', legendary: 'any', types: [] }

/** Filters with the stat total held to a number on one side, or to none. */
export function withStatTotal(filters: ChoiceFilters, statTotal: ChoiceFilters['statTotal']): ChoiceFilters {
  const { generations, stage, legendary, types } = filters
  return { generations, stage, legendary, types, ...(statTotal ? { statTotal } : {}) }
}

export function passesFilters(species: SpeciesData, filters: ChoiceFilters, pack: DataPack): boolean {
  if (filters.generations.length > 0 && !filters.generations.includes(generationOf(species.num))) return false
  if (filters.stage === 'first' && !isFirstStage(species, pack)) return false
  if (filters.stage === 'final' && !isFinalStage(species)) return false
  if (filters.legendary !== 'any' && isLegendary(species) !== (filters.legendary === 'only')) return false
  // A Pokémon of any of the types kept passes, whichever of its two it is.
  if (filters.types.length > 0 && !species.types.some((type) => filters.types.includes(type.toLowerCase()))) return false
  if (filters.statTotal) {
    const total = statTotalOf(species)
    if (filters.statTotal.side === 'atMost' ? total > filters.statTotal.total : total < filters.statTotal.total) return false
  }
  return true
}

/** The species the filters leave, in Pokédex order. */
export function speciesFiltered(pack: DataPack, filters: ChoiceFilters): SpeciesData[] {
  return Object.values(pack.species)
    .filter((species) => passesFilters(species, filters, pack))
    .sort((a, b) => a.num - b.num)
}

/** The playable species a choice gives, in Pokédex order: what the filters leave, and of those only the handpicked when there is a handpick. */
export function speciesChosen(choice: SpeciesChoice, pack: DataPack): string[] {
  const left = speciesFiltered(pack, choice.filters).map((species) => species.id)
  if (choice.handpick === undefined) return left
  const picked = new Set(choice.handpick)
  return left.filter((id) => picked.has(id))
}

/** Whether one of the Pokémon the filters leave is kept: all of them are, until some are picked by hand. */
export function isHandpicked(choice: SpeciesChoice, species: string): boolean {
  return choice.handpick === undefined || choice.handpick.includes(species)
}

/**
 * A choice with one Pokémon kept or let go by hand. The first one let go makes the handpick: every other Pokémon the
 * filters leave. The filters stay as they are.
 */
export function withHandpicked(choice: SpeciesChoice, species: string, kept: boolean, pack: DataPack): SpeciesChoice {
  const before = choice.handpick ?? speciesFiltered(pack, choice.filters).map((entry) => entry.id)
  const without = before.filter((id) => id !== species)
  return { ...choice, handpick: kept ? speciesChosen({ filters: NO_FILTERS, handpick: [...without, species] }, pack) : without }
}

const inOrder = <T extends string | number>(values: readonly T[]): T[] => [...new Set(values)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))

/**
 * A choice as it is kept: its generations and types each once and in order, its handpick held to what the filters leave,
 * in Pokédex order, and dropped when it is all of it. A handpick of every Pokémon the filters leave of some generations is
 * no handpick either: those generations are the choice (decision 602), so that choosing more of them afterwards brings
 * their Pokémon in. It gives the same species as before.
 */
export function tidyChoice(choice: SpeciesChoice, pack: DataPack): SpeciesChoice {
  const filters: ChoiceFilters = { ...choice.filters, generations: inOrder(choice.filters.generations), types: inOrder(choice.filters.types) }
  if (choice.handpick === undefined) return { filters }
  const left = speciesFiltered(pack, filters)
  const byHand = new Set(choice.handpick)
  const picked = left.filter((species) => byHand.has(species.id))
  if (picked.length === left.length) return { filters }
  const theirGenerations: ChoiceFilters = { ...filters, generations: inOrder(picked.map((species) => generationOf(species.num))) }
  if (picked.length > 0 && speciesFiltered(pack, theirGenerations).length === picked.length) return { filters: theirGenerations }
  return { filters, handpick: picked.map((species) => species.id) }
}

const sameList = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((value, at) => value === b[at])

/**
 * The choice an editor opens on for rules that keep these species: what was remembered when it still gives exactly them;
 * else its filters with those species handpicked, when the filters still leave them all; else no filter and those species
 * handpicked. So a campaign made before choices were remembered, or whose filters leave other Pokémon since the game data
 * changed, opens on the species its rules have. Species the game data does not have are left out: nobody can play them.
 * Whichever it is, it is as a choice is kept: a campaign of the whole first generation, made when the game data had no
 * other, opens on that generation chosen and not on its Pokémon picked one by one (decision 602).
 */
export function speciesChoiceFor(species: readonly string[], memory: SpeciesChoice | undefined, pack: DataPack): SpeciesChoice {
  const playable = new Set(species)
  const kept = Object.values(pack.species)
    .filter((entry) => playable.has(entry.id))
    .sort((a, b) => a.num - b.num)
  const ids = kept.map((entry) => entry.id)
  if (memory && sameList(speciesChosen(memory, pack), ids)) return tidyChoice(memory, pack)
  const filters = memory && kept.every((entry) => passesFilters(entry, memory.filters, pack)) ? memory.filters : NO_FILTERS
  return tidyChoice({ filters, handpick: ids }, pack)
}
