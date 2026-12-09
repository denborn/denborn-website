/**
 * The Striker's features in a fight (decisions 616, 649 and 650). Its
 * priority attacks are a list (`PRIORITY_ATTACKS`): a Max Move is not one, so
 * a Dynamaxed Striker's features on them rest.
 */
import type { ActiveMove, Battle, Pokemon } from '@pkmn/sim'
import { GRAND_OPPENING_SHARE, PRECISION_STRIKE_STAGES, TOO_FAST_PRIORITY } from '../../../game-rules/class-features'
import { PRIORITY_ATTACKS } from '../../../game-rules/class-lists'
import { findCombatant, stateOf } from '../state'
import { hasFeature, isNotedOnMove, keptFor, noteOnMove, shareOf, tell, tierOf } from './state'

const priorityAttacks: readonly string[] = PRIORITY_ATTACKS

/** A critical ratio the engine reads as a sure critical hit, as its own Merciless gives. */
const SURE_CRITICAL = 5

export function isPriorityAttack(move: Pick<ActiveMove, 'id'>): boolean {
  return priorityAttacks.includes(move.id)
}

/** Too fast for you: its priority attacks have one more priority. */
export function tooFastForYou(pokemon: Pokemon, move: ActiveMove, priority: number): number {
  return hasFeature(pokemon, 'toofastforyou') && isPriorityAttack(move) ? priority + TOO_FAST_PRIORITY : priority
}

/** Precision strike: its priority attacks have one more stage of critical chance. */
export function precisionStrike(pokemon: Pokemon, move: ActiveMove, critRatio: number): number {
  return hasFeature(pokemon, 'precisionstrike') && isPriorityAttack(move) ? critRatio + PRECISION_STRIKE_STAGES : critRatio
}

/**
 * Reveal flaw, as a hit lands: the first time in a fight the Striker damages a Pokémon with a super-effective move,
 * that Pokémon's flaw is revealed; with Reveal flaw+, the first time for each Pokémon (decisions 616 and 649).
 */
export function revealFlaw(battle: Battle, source: Pokemon, target: Pokemon, move: ActiveMove): void {
  const tier = tierOf(source, 'revealflaw', 'revealflawplus')
  const kept = tier === 2 ? keptFor(source, 'revealflawplus') : keptFor(source, 'revealflaw')
  if (!kept || target.getMoveHitData(move).typeMod <= 0) return
  const flaw = (kept.flaw ??= { used: false, waiting: [], revealed: [] })
  const id = stateOf(target).id
  if (tier === 2 ? flaw.revealed.includes(id) : flaw.used) return
  flaw.used = true
  flaw.revealed.push(id)
  flaw.waiting.push(id)
  // The hit that reveals it is not the one that uses it: the flaw waits for the Striker's next priority attack.
  noteOnMove(move, 'revealed', target)
  tell(battle, source, tier === 2 ? 'revealflawplus' : 'revealflaw', { target })
}

/**
 * Reveal flaw, as the engine asks how likely a critical hit is: the Striker's next priority attack on a Pokémon whose
 * flaw waits is one, in one hit of the move (decision 653). It waits however long, and is spent by the hit it makes sure.
 */
export function strikeFlaw(source: Pokemon, target: Pokemon, move: ActiveMove, critRatio: number): number {
  const flaw = (keptFor(source, 'revealflawplus') ?? keptFor(source, 'revealflaw'))?.flaw
  if (!flaw || !isPriorityAttack(move) || isNotedOnMove(move, 'revealed', target)) return critRatio
  const at = flaw.waiting.indexOf(stateOf(target).id)
  if (at < 0) return critRatio
  flaw.waiting.splice(at, 1)
  return SURE_CRITICAL
}

/**
 * Grand Oppening, as a hit lands: a Pokémon the Striker damages with a priority attack is marked. One mark at a time;
 * once spent, a new priority hit marks it again (decision 649).
 */
export function grandOppening(battle: Battle, source: Pokemon, target: Pokemon, move: ActiveMove): void {
  if (!hasFeature(source, 'grandoppening') || !isPriorityAttack(move) || target.fainted) return
  const state = stateOf(target)
  // The move that marks does not spend the mark with its later hits.
  noteOnMove(move, 'opened', target)
  if (state.opened) return
  state.opened = { by: stateOf(source).id }
  tell(battle, source, 'grandoppening', { target })
}

/**
 * Grand Oppening, as damage is dealt: the next damaging attack a marked Pokémon takes, anyone's, deals a share of its
 * maximum HP more, and spends the mark (decision 649).
 */
export function openedDamage(battle: Battle, target: Pokemon, move: ActiveMove, damage: number): number {
  const state = stateOf(target)
  const mark = state.opened
  if (!mark || damage <= 0 || isNotedOnMove(move, 'opened', target)) return damage
  delete state.opened
  const more = shareOf(target, GRAND_OPPENING_SHARE)
  const striker = findCombatant(battle, mark.by)
  if (striker) tell(battle, striker, 'grandoppening', { target, amount: more })
  return damage + more
}
