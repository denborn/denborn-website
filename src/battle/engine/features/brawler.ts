/**
 * The Brawler's features in a fight (decisions 651 to 654). Its punch moves
 * are a list (`PUNCH_MOVES`): a Max Move is not one.
 */
import type { ActiveMove, Battle, Pokemon, Species } from '@pkmn/sim'
import {
  CHAMPIONS_FURY_PRIORITY,
  CHAMPIONS_PRIDE_STAGES,
  type FeatureId,
  KATA_POWER,
  LETS_BRAWL_POINTS,
  enragedAttack,
} from '../../../game-rules/class-features'
import { PUNCH_MOVES } from '../../../game-rules/class-lists'
import type { CombatantState } from '../state'
import { hasFeature, isNotedOnMove, keptFor, name, noteOnMove } from './state'

const punches: readonly string[] = PUNCH_MOVES

export function isPunch(move: Pick<ActiveMove, 'id'>): boolean {
  return punches.includes(move.id)
}

/** Champion's fury: a punch move of one of its own types has one more priority. */
export function championsFury(pokemon: Pokemon, move: ActiveMove, priority: number): number {
  return hasFeature(pokemon, 'championsfury') && isPunch(move) && pokemon.hasType(move.type) ? priority + CHAMPIONS_FURY_PRIORITY : priority
}

/**
 * Enraged: its base Attack is higher for each punch move among the moves it brought (decision 653). It is asked as the
 * engine works out a Pokémon's stats, which it does before the fight has set the Pokémon up and again at each change
 * of form: so it reads the features the Pokémon was given, not its state.
 */
export function enraged(battle: Battle, pokemon: Pokemon, species: Species): Species | undefined {
  const given = (pokemon.set as { denborn?: { features?: readonly FeatureId[] } }).denborn?.features
  if (!given?.includes('enraged')) return undefined
  const gain = enragedAttack(pokemon.set.moves.map((move) => battle.toID(move)))
  if (gain === 0) return undefined
  // A copy, as the engine's own rules that change a species' stats make one: the species itself is everyone's.
  const stronger = battle.dex.deepClone(species) as Species
  stronger.baseStats.atk += gain
  return stronger
}

/** Champion's Pride, as a hit lands: a punch move of its that hits critically is noted until the move is over. */
export function noteCriticalPunch(source: Pokemon, target: Pokemon, move: ActiveMove): void {
  if (hasFeature(source, 'championspride') && isPunch(move) && target.getMoveHitData(move).crit) noteOnMove(move, 'critical', source)
}

/** Champion's Pride, once the move is over: one stage of Attack for a punch move that hit critically, once a move (decision 653). */
export function championsPride(battle: Battle, pokemon: Pokemon, move: ActiveMove): void {
  if (!hasFeature(pokemon, 'championspride') || !isNotedOnMove(move, 'critical', pokemon)) return
  name(battle, pokemon, 'championspride')
  battle.boost({ atk: CHAMPIONS_PRIDE_STAGES }, pokemon, pokemon, battle.format)
}

/**
 * A Brawler's row of punch moves, which Let's brawl and Kata count on (decision 653): the punch moves it has used one
 * after the other. A punch that misses is one used all the same. Any other move breaks it, a Bag use or a wait too; a
 * round in which it could not act does not; it ends with the fight.
 */
function rowOf(pokemon: Pokemon): { count: number; types: string[] } | undefined {
  // Kept whether or not the Pokémon stands: a Brawler that falls and is brought back had used what it had used.
  const kept = (pokemon.m.denborn as CombatantState | undefined)?.features
  if (!kept || !(kept.has.includes('letsbrawl') || kept.has.includes('kata'))) return undefined
  return (kept.punches ??= { count: 0, types: [] })
}

/** The row, once a move of its is over: one punch longer, or broken. */
export function rowAfterMove(pokemon: Pokemon, move: ActiveMove): void {
  const row = rowOf(pokemon)
  if (!row) return
  if (!isPunch(move)) {
    row.count = 0
    row.types = []
    return
  }
  row.count += 1
  row.types.push(move.type)
}

/** The row, once it has used the Bag or waited: broken. */
export function rowBroken(pokemon: Pokemon): void {
  const row = rowOf(pokemon)
  if (!row) return
  row.count = 0
  row.types = []
}

/** Let's brawl: its punch moves have a point of accuracy more for each punch move used before them in the row. */
export function letsBrawlPoints(attacker: Pokemon, move: ActiveMove): number {
  return isPunch(move) ? LETS_BRAWL_POINTS * (keptFor(attacker, 'letsbrawl')?.punches?.count ?? 0) : 0
}

/**
 * Kata: its punch moves gain power for each type new to the row, this punch's own counted, the row's first type giving
 * nothing: Fire Punch, then Dynamic Punch with 5 more, then Ice Punch with 10 more. A type gives it once (decision 654).
 */
export function kata(source: Pokemon, move: ActiveMove, basePower: number): number {
  const kept = keptFor(source, 'kata')
  if (!kept || !isPunch(move)) return basePower
  const types = new Set([...(kept.punches?.types ?? []), move.type])
  return basePower + KATA_POWER * (types.size - 1)
}
