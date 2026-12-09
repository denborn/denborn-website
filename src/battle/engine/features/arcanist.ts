/**
 * The Arcanist's features in a fight (decisions 617 and 659 to 661).
 */
import type { ActiveMove, Battle, Effect, Pokemon } from '@pkmn/sim'
import { MYSTICAL_ENERGY_CHANCE, MYSTICAL_ENERGY_PLUS_CHANCE, RIP_ACCURACY_POINTS, RIP_HP_SHARE } from '../../../game-rules/class-features'
import { HEAL_OTHER_MOVES } from '../../../game-rules/class-lists'
import { hasFeature, isNotedOnMove, keptFor, name, noteOnMove, tell, tierOf } from './state'

/**
 * Mystical energy: after a Special or Status move of its that worked, a chance of one stage of Sp. Atk (decisions 617
 * and 661). The engine's own random numbers decide, and only an Arcanist draws one.
 */
export function mysticalEnergy(battle: Battle, pokemon: Pokemon, move: ActiveMove): void {
  const tier = tierOf(pokemon, 'mysticalenergy', 'mysticalenergyplus')
  if (tier === 0 || move.category === 'Physical') return
  // The engine names the move that just worked: it hit, or took effect on, at least one target.
  if (battle.lastSuccessfulMoveThisTurn !== move.id) return
  if (!battle.randomChance(tier === 2 ? MYSTICAL_ENERGY_PLUS_CHANCE : MYSTICAL_ENERGY_CHANCE, 100)) return
  name(battle, pokemon, tier === 2 ? 'mysticalenergyplus' : 'mysticalenergy')
  battle.boost({ spa: 1 }, pokemon, pokemon, battle.format)
}

/** RIP, the status Rippling energy gives (decisions 634 and 659), by the name the engine and a character's file know it by. */
export const RIP = 'rip'

/**
 * RIP in the engine: a status as the games' are, one at a time, kept after the fight, cured by what cures any. Its
 * Pokémon loses a share of its maximum HP at each round's end, where a burn takes its own; the points of accuracy its
 * moves lose are counted with the other points of accuracy (engine/events.ts).
 */
export const ripCondition = {
  name: RIP,
  effectType: 'Status' as const,
  onStart(this: Battle, target: Pokemon, source: Pokemon | null, sourceEffect: Effect | null) {
    // Rippling energy is named as its status takes, as the games name the Ability that gives one: not when it is stopped.
    if (source && sourceEffect === this.format) name(this, source, 'ripplingenergy')
    this.add('-status', target, RIP)
  },
  onResidualOrder: 10,
  onResidual(this: Battle, pokemon: Pokemon) {
    this.damage(pokemon.baseMaxhp / RIP_HP_SHARE)
  },
}

/**
 * Rippling energy: a Pokémon the Arcanist hits critically with a special move is rippled, if it has no status
 * (decisions 617 and 659). What stops any status stops it.
 */
export function ripplingEnergy(battle: Battle, source: Pokemon, target: Pokemon, move: ActiveMove): void {
  if (!hasFeature(source, 'ripplingenergy') || move.category !== 'Special' || !target.getMoveHitData(move).crit) return
  if (target.status || !target.hp) return
  target.trySetStatus(RIP, source, battle.format)
}

/** RIP: the points of accuracy a rippled Pokémon's moves lose (decision 659), whoever the Pokémon is. */
export function rippledPoints(attacker: Pokemon): number {
  return attacker.status === RIP ? RIP_ACCURACY_POINTS : 0
}

const helpingMoves: readonly string[] = HEAL_OTHER_MOVES

/**
 * Mystical barrier, as a move is about to hit: the first move of a foe's, or attack of an ally's, that would hit the
 * Arcanist in a fight meets its barrier, and spends it (decision 660). A move that misses it, or that it is immune to,
 * never comes here. An ally's helping move goes through and spends nothing. Says whether the move is kept from it
 * altogether: one that deals no damage is; one that does goes on, to deal 1 a hit and nothing else.
 */
export function mysticalBarrier(battle: Battle, target: Pokemon, user: Pokemon, move: ActiveMove): boolean {
  const kept = keptFor(target, 'mysticalbarrier')
  if (!kept || kept.barrier || target === user) return false
  const damaging = move.category !== 'Status'
  if (target.isAlly(user) && (!damaging || helpingMoves.includes(move.id))) return false
  kept.barrier = true
  tell(battle, target, 'mysticalbarrier')
  if (!damaging) return true
  noteOnMove(move, 'barred', target)
  return false
}

/** Whether a move is the one a Pokémon's Mystical barrier met: it does that Pokémon nothing but its damage. */
export function isBarred(move: ActiveMove | null | undefined, target: Pokemon): boolean {
  return move != null && isNotedOnMove(move, 'barred', target)
}

/** Mystical barrier, as damage is dealt: each hit of the move it met deals 1 (decision 660). */
export function barredDamage(target: Pokemon, move: ActiveMove, damage: number): number {
  return damage > 0 && isBarred(move, target) ? 1 : damage
}
