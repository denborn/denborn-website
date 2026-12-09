/**
 * The Fighter's features in a fight (decisions 617, 656, 657 and 663).
 */
import type { Battle, Pokemon, SparseBoostsTable } from '@pkmn/sim'
import { LIMITLESS_STRUGGLE_SHARE, SECOND_WIND_PLUS_SHARE, SECOND_WIND_SHARE } from '../../../game-rules/class-features'
import { hasFeature, keptFor, leaveAsTheyWere, loweredIn, restore, shareOf, tell, tierOf } from './state'

/**
 * Second Wind: as a fight starts, a Fighter that enters it is healed a share of its maximum HP, never above it
 * (decision 656). A Pokémon at 0 HP sits the fight out, so none is healed from there.
 */
export function secondWind(battle: Battle, pokemon: Pokemon): void {
  const tier = tierOf(pokemon, 'secondwind', 'secondwindplus')
  if (tier === 0) return
  if (tier === 2) restore(battle, pokemon, 'secondwindplus', pokemon, shareOf(pokemon, SECOND_WIND_PLUS_SHARE))
  else restore(battle, pokemon, 'secondwind', pokemon, shareOf(pokemon, SECOND_WIND_SHARE))
}

/**
 * Présence of Mind: once a fight, the first status it should be given, or the first time its stats should be lowered,
 * is ignored, whatever does it, itself included (decisions 657 and 663). Whether this one is: it is then spent.
 */
function ignores(battle: Battle, pokemon: Pokemon): boolean {
  const kept = keptFor(pokemon, 'presenceofmind')
  if (!kept || kept.presence) return false
  kept.presence = true
  tell(battle, pokemon, 'presenceofmind')
  return true
}

/** Présence of Mind, as a status is about to be given: whether it is ignored. */
export function ignoresStatus(battle: Battle, target: Pokemon): boolean {
  return ignores(battle, target)
}

/** Présence of Mind, as stats are about to change: every stat one source lowers at once is left as it was (decision 617). */
export function ignoresDrops(battle: Battle, target: Pokemon, boost: SparseBoostsTable): void {
  const lowered = loweredIn(boost)
  if (lowered.length > 0 && ignores(battle, target)) leaveAsTheyWere(boost, lowered)
}

/**
 * Limitless struggle: whether a Pokémon may use its moves that have no PP left (decisions 617 and 657). Not while it
 * is Dynamaxed: a Max Move is no move of its own, and still asks for its move's PP.
 */
export function strugglesOn(pokemon: Pokemon): boolean {
  return hasFeature(pokemon, 'limitlessstruggle') && !pokemon.volatiles['dynamax']
}

/** Limitless struggle, as it uses a move with no PP: the use is owed, and paid for once the move is over. */
export function owesForMove(pokemon: Pokemon): void {
  const kept = keptFor(pokemon, 'limitlessstruggle')
  if (kept) kept.unpaid = true
}

/**
 * Limitless struggle, once the move is over, whether it hit or missed: the use costs a share of its maximum HP, which
 * may bring it to 0 (decision 657). Nothing waives it: it is no damage dealt to it, but HP it spends.
 */
export function limitlessStruggle(battle: Battle, pokemon: Pokemon): void {
  const kept = keptFor(pokemon, 'limitlessstruggle')
  if (!kept?.unpaid) return
  delete kept.unpaid
  const cost = shareOf(pokemon, LIMITLESS_STRUGGLE_SHARE)
  tell(battle, pokemon, 'limitlessstruggle', { amount: Math.min(cost, pokemon.hp) })
  battle.directDamage(cost, pokemon, pokemon)
}
