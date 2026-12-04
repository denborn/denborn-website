/**
 * Which Pokémon are in the game data (decision 378): every species the
 * generations in play brought in, in its base form, and the forms a fight
 * brings of them (decision 383). The build of the game data and the artwork
 * it fetches both ask here, so that neither can have a Pokémon the other lacks.
 */
import { Dex, type Species } from '@pkmn/dex'
import { LAST_GENERATION, lastNumberOf } from '../../../src/data/generations.ts'
import { type FightForm, type FightFormRuling, fightForms } from './forms.ts'

/** The playable Pokémon, in National Pokédex order. */
export function playableSpecies(): Species[] {
  const last = lastNumberOf(LAST_GENERATION)
  return Dex.species
    .all()
    .filter((entry) => entry.num >= 1 && entry.num <= last && !entry.forme)
    .sort((a, b) => a.num - b.num)
}

/** The forms a fight brings of the playable Pokémon given, those the owner ruled in among them (decisions 383 and 412). */
export function playableFightForms(playable: readonly Species[], ruled: Readonly<Record<string, FightFormRuling>>): FightForm<Species>[] {
  return fightForms(Dex.species.all(), new Set(playable.map((entry) => entry.id)), ruled)
}
