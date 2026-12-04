/**
 * What a Pokémon's own Run sets off (decision 414). The adapter sends the
 * event to the Pokémon that ran, and to none it traded places with.
 */
import type { Battle, Pokemon } from '@pkmn/sim'

export const runHandlers = {
  /**
   * Zero to Hero: the engine turns Palafin Hero as it leaves the field, which
   * nobody does in Denborn. Here it is the first time it repositions with its
   * own Run, with the games' message; it stays Hero for the fight.
   */
  onDenbornRun(this: Battle, pokemon: Pokemon): void {
    if (!pokemon.hasAbility('zerotohero') || pokemon.baseSpecies.baseSpecies !== 'Palafin' || pokemon.species.forme === 'Hero') return
    pokemon.formeChange('Palafin-Hero', this.dex.abilities.get('zerotohero'), true)
    this.add('-activate', pokemon, 'ability: Zero to Hero')
    pokemon.heroMessageDisplayed = true
  },
}
