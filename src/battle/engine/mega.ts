/**
 * Mega Evolution and Ultra Burst in Denborn (decisions 564 to 566).
 *
 * The engine lets one Pokémon of a side Mega Evolve, and one Ultra Burst, in a
 * battle. Denborn's party is one side: here each Pokémon holding its Mega
 * Stone may Mega Evolve once a fight, whoever of its allies did, and Necrozma
 * holding the Ultranecrozium Z may Ultra Burst once. It stays so until the
 * fight ends. Mega Rayquaza needs no stone, as in the games (the format's
 * `+Past` rule); Primal Reversion is the engine's own, as the Pokémon enters.
 */
import type { Pokemon } from '@pkmn/sim'

/** The engine's battle actions, whose own steps live on the prototype under the mod's overrides. */
type Actions = Pokemon['battle']['actions']

export const megaActionOverrides = {
  /**
   * Engine: BattleActions.runMegaEvo, which then takes the chance away from every Pokémon of the side. Changed: only
   * from the one that Mega Evolved or Ultra Burst.
   */
  runMegaEvo(this: Actions, pokemon: Pokemon): boolean {
    const engine = Object.getPrototypeOf(this) as Actions
    const allies = pokemon.side.pokemon.filter((ally) => ally !== pokemon).map((ally) => ({ ally, mega: ally.canMegaEvo, ultra: ally.canUltraBurst }))
    const done = engine.runMegaEvo.call(this, pokemon)
    for (const { ally, mega, ultra } of allies) {
      ally.canMegaEvo = mega
      ally.canUltraBurst = ultra
    }
    return done
  },
}
