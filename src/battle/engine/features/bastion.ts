/**
 * The Bastion's features in a fight (decisions 614 and 641 to 646).
 */
import type { ActiveMove, Battle, Condition, Pokemon, SparseBoostsTable } from '@pkmn/sim'
import {
  LOOK_AT_ME_ATTACKS,
  LOOK_AT_ME_PLUS_ATTACKS,
  LOOK_AT_ME_PLUS_SHARE,
  LOOK_AT_ME_SHARE,
  NATURAL_ADAPTATION_DIVISOR,
  NATURAL_ADAPTATION_HITS,
  PRIDE_AND_PENANCE_SHARE,
  PRIDE_AND_PENANCE_STAGES,
  WALL_OF_TRANQUILITY_ONE_IN,
} from '../../../game-rules/class-features'
import { REDIRECTING_ABILITIES, REDIRECTING_MOVES } from '../../../game-rules/class-lists'
import { halved, hasFeature, isNotedOnMove, keptFor, leaveAsTheyWere, loweredIn, name, noteOnMove, restore, shareOf, tell, tierOf } from './state'


/**
 * Natural Adaptation, as a hit lands: three super-effective damaging hits of one type in a row, with no other damaging
 * hit between them, and it adapts to that type, until three in a row of another (decision 642). A move that hits
 * several times counts once (decision 643); a move of fixed damage is no super-effective hit, and breaks the row.
 */
export function countHit(battle: Battle, target: Pokemon, move: ActiveMove): void {
  const kept = keptFor(target, 'naturaladaptation')
  if (!kept || noteOnMove(move, 'counted', target)) return
  const adapt = (kept.adapt ??= { row: 0 })
  if (target.getMoveHitData(move).typeMod <= 0) {
    adapt.row = 0
    delete adapt.rowType
    return
  }
  adapt.row = adapt.rowType === move.type ? adapt.row + 1 : 1
  adapt.rowType = move.type
  if (adapt.row < NATURAL_ADAPTATION_HITS || adapt.to === move.type) return
  adapt.to = move.type
  // The move that completes the row is taken whole: its later hits are not halved yet.
  noteOnMove(move, 'adapted', target)
  tell(battle, target, 'naturaladaptation', { moveType: battle.toID(move.type) })
}

/** Natural Adaptation, as damage is dealt: a move of the type it is adapted to deals it half. */
export function adaptedDamage(target: Pokemon, move: ActiveMove, damage: number): number {
  const kept = keptFor(target, 'naturaladaptation')
  if (!kept || damage <= 0 || isNotedOnMove(move, 'adapted', target)) return damage
  return kept.adapt?.to === move.type ? Math.max(1, Math.floor(damage / NATURAL_ADAPTATION_DIVISOR)) : damage
}

/**
 * Pride and penance: once a fight, when its HP go from half or more to under half, by whatever takes them, its Attack,
 * Sp. Atk, Defense and Sp. Def each rise (decision 643). It is looked at whenever the engine looks at every Pokémon on
 * the field, and first as the fight starts: one that starts under half has not crossed anything.
 */
export function prideAndPenance(battle: Battle, pokemon: Pokemon): void {
  const kept = keptFor(pokemon, 'prideandpenance')
  if (!kept) return
  const pride = (kept.pride ??= { above: false, done: false })
  if (pride.done) return
  if (pokemon.hp * PRIDE_AND_PENANCE_SHARE >= pokemon.maxhp) {
    pride.above = true
    return
  }
  if (!pride.above) return
  pride.done = true
  name(battle, pokemon, 'prideandpenance')
  const stages = PRIDE_AND_PENANCE_STAGES
  battle.boost({ atk: stages, spa: stages, def: stages, spd: stages }, pokemon, pokemon, battle.format)
}

/**
 * Wall of tranquility: of the times another Pokémon should give it a status, confuse it, make it flinch or lower its
 * stats, it is affected one in two (decisions 644 and 645). The engine's own random numbers decide, and only a Bastion
 * that has it draws one. What it does to itself is not concerned.
 */
function holdsCalm(battle: Battle, target: Pokemon, source: Pokemon | null): boolean {
  if (!hasFeature(target, 'walloftranquility') || !source || source === target) return false
  if (battle.randomChance(1, WALL_OF_TRANQUILITY_ONE_IN)) return false
  tell(battle, target, 'walloftranquility')
  return true
}

/** The volatile conditions the Wall concerns: confusion and a flinch (decision 645). */
const WALLED_VOLATILES: readonly string[] = ['confusion', 'flinch']

/** Wall of tranquility, as a status is about to be given: whether it is stopped. */
export function wallsStatus(battle: Battle, target: Pokemon, source: Pokemon | null): boolean {
  return holdsCalm(battle, target, source)
}

/** Wall of tranquility, as a volatile condition is about to be added: whether it is stopped. */
export function wallsVolatile(battle: Battle, target: Pokemon, source: Pokemon | null, condition: Condition): boolean {
  return WALLED_VOLATILES.includes(condition.id) && holdsCalm(battle, target, source)
}

/** Wall of tranquility, as stats are about to change: the stats another Pokémon lowers are left as they were, one time in two. */
export function wallsDrops(battle: Battle, target: Pokemon, source: Pokemon | null, boost: SparseBoostsTable): void {
  const lowered = loweredIn(boost)
  if (lowered.length > 0 && holdsCalm(battle, target, source)) leaveAsTheyWere(boost, lowered)
}

/** The type of move each redirecting Ability draws to its holder, as the engine plays them. */
const DRAWN_BY_ABILITY: Readonly<Record<(typeof REDIRECTING_ABILITIES)[number], string>> = { lightningrod: 'Electric', stormdrain: 'Water' }

/** Whether a move that came to a Pokémon came by its own doing: its Follow Me or Rage Powder, or its Ability drawing a move of that type. */
function drewIt(pokemon: Pokemon, move: ActiveMove): boolean {
  if (REDIRECTING_MOVES.some((used) => pokemon.volatiles[used] !== undefined)) return true
  return REDIRECTING_ABILITIES.some((ability) => pokemon.hasAbility(ability) && DRAWN_BY_ABILITY[ability] === move.type)
}

/**
 * Look at me, as a move's target is settled: a damaging attack that was aimed at an ally and comes to the Bastion by
 * its move or its Ability is one it drew. The first of a round is softened, the first two with Look at me+, whichever
 * foes they come from (decisions 641 and 646). An attack aimed at the Bastion itself is not drawn.
 */
export function lookAtMe(battle: Battle, aimedAt: Pokemon, comesTo: Pokemon, move: ActiveMove): void {
  if (aimedAt === comesTo || move.category === 'Status' || !aimedAt.isAlly(comesTo)) return
  const tier = tierOf(comesTo, 'lookatme', 'lookatmeplus')
  const kept = tier === 2 ? keptFor(comesTo, 'lookatmeplus') : keptFor(comesTo, 'lookatme')
  if (!kept || !drewIt(comesTo, move)) return
  const before = kept.drawn?.round === battle.turn ? kept.drawn.count : 0
  if (before >= (tier === 2 ? LOOK_AT_ME_PLUS_ATTACKS : LOOK_AT_ME_ATTACKS)) return
  kept.drawn = { round: battle.turn, count: before + 1 }
  noteOnMove(move, 'drawn', comesTo)
}

/** Look at me, as damage is dealt: an attack it drew deals it half, every hit of it; said once. */
export function drawnDamage(battle: Battle, target: Pokemon, move: ActiveMove, damage: number): number {
  if (damage <= 0 || !isNotedOnMove(move, 'drawn', target)) return damage
  const tier = tierOf(target, 'lookatme', 'lookatmeplus')
  if (tier === 0) return damage
  if (!noteOnMove(move, 'softened', target)) tell(battle, target, tier === 2 ? 'lookatmeplus' : 'lookatme')
  return halved(damage)
}

/**
 * Look at me, at the steps where the engine finds a target immune to a move or its Ability taking the move: an attack
 * the Bastion drew that deals it nothing for that is noted, for what follows the move.
 */
export function noteStopped(move: ActiveMove, targets: readonly Pokemon[], results: readonly unknown[]): void {
  for (const [at, target] of targets.entries()) {
    if (results[at] === false && isNotedOnMove(move, 'drawn', target)) noteOnMove(move, 'stopped', target)
  }
}

/** Look at me, once the move is over: an attack it drew that dealt it nothing, by its immunity or its Ability, gives it HP instead. */
export function lookAtMeHeals(battle: Battle, move: ActiveMove): void {
  for (const pokemon of battle.getAllActive()) {
    if (!isNotedOnMove(move, 'stopped', pokemon)) continue
    const tier = tierOf(pokemon, 'lookatme', 'lookatmeplus')
    if (tier === 2) restore(battle, pokemon, 'lookatmeplus', pokemon, shareOf(pokemon, LOOK_AT_ME_PLUS_SHARE))
    else if (tier === 1) restore(battle, pokemon, 'lookatme', pokemon, shareOf(pokemon, LOOK_AT_ME_SHARE))
  }
}
