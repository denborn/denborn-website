/**
 * The Pokémon a character or an enemy is, as it is (decision 409): its
 * species, or, for a female of a species the engine splits by gender, that
 * species' female form. Its stats, its Abilities and the moves it may know are
 * worked out from what this gives, and the engine plays it by the name it
 * gives. Its name, number, evolutions and pictures stay its species'.
 */
import type { DataPack, Gender, GenderFormData, SpeciesData } from '../data/types.ts'

export interface PokemonNow extends SpeciesData {
  /** The engine's name for it: its species', or its form's. */
  engineSpecies: string
}

/** The female form of a species, when the game data has one. */
function femaleFormOf(pack: DataPack, species: string): GenderFormData | undefined {
  return Object.values(pack.forms).find((form): form is GenderFormData => form.kind === 'gender' && form.of === species)
}

/** Nothing when the game data has no such species. */
export function pokemonNow(pack: DataPack, species: string, gender: Gender): PokemonNow | undefined {
  const base = pack.species[species]
  if (!base) return undefined
  const form = gender === 'F' ? femaleFormOf(pack, species) : undefined
  if (!form) return { ...base, engineSpecies: base.id }
  const now: PokemonNow = { ...base, types: form.types, baseStats: form.baseStats, abilities: form.abilities, learnset: form.learnset, engineSpecies: form.id }
  if (form.hiddenAbility === undefined) delete now.hiddenAbility
  else now.hiddenAbility = form.hiddenAbility
  return now
}
