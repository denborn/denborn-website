/**
 * Dynamax and Gigantamax in Denborn (decisions 559 to 563, 567).
 *
 * The engine has Dynamax in Generation 8 only, once a side. In Denborn a Pokémon
 * holding the Dynamax Stone Dynamaxes once a fight, for three turns (decision
 * 562), whoever its allies are; an enemy that starts the fight giant stays so
 * to its end, like a Max Raid boss (decisions 560 and 561). The G-Max Factor is
 * the set's own (`gigantamax`, decision 563): the engine then gives its
 * G-Max Move.
 *
 * Dynamax Level 10 for everyone, as the engine has it: HP doubled.
 */
import { Dex, Pokemon } from '@pkmn/sim'
import type { Battle } from '@pkmn/sim'
import { DYNAMAX_STONE } from '../contract'
import { stateOf } from './state'

/** The engine's own Dynamax, whose start this wraps. */
const ENGINE_DYNAMAX = Dex.conditions.get('dynamax') as unknown as { onStart(this: Battle, pokemon: Pokemon): void }

/** Whether it may Dynamax with its move this round, by Denborn's rule; the engine's own then apply (see below). */
function holdsUnusedStone(pokemon: Pokemon): boolean {
  return pokemon.item === DYNAMAX_STONE && !stateOf(pokemon).dynamaxed && !pokemon.volatiles['dynamax']
}

export const dynamaxSideOverrides = {
  /**
   * Engine: Side.canDynamaxNow, true in Generation 8 only and until one Pokémon of the side has Dynamaxed.
   * Changed: always; each Pokémon is asked instead (getDynamaxRequest below).
   */
  canDynamaxNow(): boolean {
    return true
  },
}

export const dynamaxPokemonOverrides = {
  /**
   * Engine: Pokemon.getDynamaxRequest. Changed: a Pokémon may Dynamax only while it holds the Dynamax Stone and has not
   * Dynamaxed yet in this fight. What the engine forbids stays forbidden: a Mega, Primal or Ultra form, a Pokémon that
   * can Mega Evolve, Zacian, Zamazenta and Eternatus. Asked for its Max Moves (`skipChecks`), it answers as the engine.
   */
  getDynamaxRequest(this: Pokemon, skipChecks?: boolean) {
    if (!skipChecks && !holdsUnusedStone(this)) return undefined
    return Pokemon.prototype.getDynamaxRequest.call(this, skipChecks)
  },
}

/** The engine's Dynamax, with Denborn's count of it and the giant boss's turns. For the mod's conditions. */
export const dynamaxCondition = {
  inherit: true,
  /** As the engine's, and from then on it has Dynamaxed in this fight: once, even if it falls and is revived. */
  onStart(this: Battle, pokemon: Pokemon): void {
    stateOf(pokemon).dynamaxed = true
    ENGINE_DYNAMAX.onStart.call(this, pokemon)
  },
  /** Engine: one turn fewer at each round's end. Changed: none for an enemy giant to the end of the fight (decision 560). */
  onResidual(this: Battle, pokemon: Pokemon): void {
    if (stateOf(pokemon).giant) return
    const counted = this.effectState as { turns?: number }
    counted.turns = (counted.turns ?? 0) - 1
  },
}

export const dynamaxHandlers = {
  /**
   * A Pokémon that falls Dynamaxed comes back to its size first, as in the games: its Dynamax ends, its HP undoubled.
   * The engine would clear it with the other effects without ending it, leaving its maximum HP doubled for a revival.
   */
  onBeforeFaint(this: Battle, pokemon: Pokemon): void {
    const dynamax = pokemon.volatiles['dynamax']
    if (!dynamax) return
    // Engine: Pokemon.removeVolatile, which does nothing at 0 HP. Dynamax is linked to no other Pokémon.
    this.singleEvent('End', this.dex.conditions.get('dynamax'), dynamax, pokemon)
    delete pokemon.volatiles['dynamax']
  },
}

/**
 * Whether the engine lets it Dynamax at all, stone or none: not a Mega, Primal or Ultra form, not one that can Mega
 * Evolve or holds a Z-Crystal, not Zacian, Zamazenta or Eternatus; and it has a move left to use as a Max Move.
 */
export function canEverDynamax(pokemon: Pokemon): boolean {
  return Pokemon.prototype.getDynamaxRequest.call(pokemon) !== undefined
}

/** An enemy that starts the fight giant (decision 560): Dynamaxed once it is on the field, and so to the end of the fight. */
export function startGiant(pokemon: Pokemon): void {
  stateOf(pokemon).giant = true
  pokemon.addVolatile('dynamax')
}

/** Its Max Moves' rounds left, this one counted; undefined for one giant to the end of the fight. */
export function dynamaxTurnsLeft(pokemon: Pokemon): number | undefined {
  const dynamax = pokemon.volatiles['dynamax'] as { turns?: number } | undefined
  if (!dynamax || stateOf(pokemon).giant) return undefined
  return dynamax.turns
}
