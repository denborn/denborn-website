/**
 * What a Pokémon's own Run sets off (decisions 414 and 648). The adapter sends
 * the event to the Pokémon that ran, and to none it traded places with.
 */
import type { Battle, Pokemon } from '@pkmn/sim'
import { ranForHisLife } from './features/warden'

export const runHandlers = {
  /**
   * Zero to Hero: the engine turns Palafin Hero as it leaves the field, which
   * nobody does in Denborn. Here it is the first time it repositions with its
   * own Run, with the games' message; it stays Hero for the fight.
   */
  onDenbornRun(this: Battle, pokemon: Pokemon): void {
    // A Warden's Run for his life starts with its Run (decision 648).
    ranForHisLife(this, pokemon)
    if (!pokemon.hasAbility('zerotohero') || pokemon.baseSpecies.baseSpecies !== 'Palafin' || pokemon.species.forme === 'Hero') return
    pokemon.formeChange('Palafin-Hero', this.dex.abilities.get('zerotohero'), true)
    this.add('-activate', pokemon, 'ability: Zero to Hero')
    pokemon.heroMessageDisplayed = true
  },
}
