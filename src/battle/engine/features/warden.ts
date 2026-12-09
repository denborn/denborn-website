/**
 * The Warden's features in a fight (decisions 615, 619, 647 and 648). A
 * screen is Reflect, Light Screen or Aurora Veil (`SCREEN_MOVES`); each is on
 * a side by a condition of its own name.
 */
import type { ActiveMove, Battle, Condition, Pokemon, Side } from '@pkmn/sim'
import { MAGICAL_HOUSE_DIVISOR, MIRRORED_ARENA_POINTS, SCREENER_TURNS } from '../../../game-rules/class-features'
import { SCREEN_MOVES, SCREEN_REMOVING_ATTACKS } from '../../../game-rules/class-lists'
import { halved, hasFeature, isNotedOnMove, keptFor, noteOnMove, tell, tierOf } from './state'

const screens: readonly string[] = SCREEN_MOVES

/** What a screen on a side keeps of ours: the round its Warden's Magical house holds in. */
interface ScreenState {
  duration?: number
  denbornHouse?: number
}

function screenOn(side: Side, screen: string): ScreenState | undefined {
  const state: ScreenState | undefined = side.sideConditions[screen]
  return state
}

/**
 * Screener: a screen it sets lasts one turn more for each screen move it has equipped as it sets it, on top of what a
 * Light Clay gives, which the engine has counted by then (decision 647).
 */
export function screener(side: Side, source: Pokemon, condition: Condition): void {
  if (!screens.includes(condition.id) || !hasFeature(source, 'screener')) return
  const set = screenOn(side, condition.id)
  if (set?.duration === undefined) return
  set.duration += SCREENER_TURNS * source.baseMoveSlots.filter((slot) => screens.includes(slot.id)).length
}

/** Whether a side has what Mirrored arena asks: Reflect and Light Screen both, or Aurora Veil, whoever set them. */
function isMirrored(side: Side): boolean {
  const on = (screen: string): boolean => screenOn(side, screen) !== undefined
  return (on('reflect') && on('lightscreen')) || on('auroraveil')
}

/**
 * Mirrored arena: while its side has the screens and a Warden of it stands, the moves of its team have ten points of
 * accuracy more, "90 becomes 100%" (decision 647).
 */
export function mirroredArenaPoints(attacker: Pokemon): number {
  return isMirrored(attacker.side) && attacker.side.active.some((ally) => hasFeature(ally, 'mirroredarena')) ? MIRRORED_ARENA_POINTS : 0
}

/**
 * Magical house, as a screen is set: the first screen the Warden sets in a fight is twice a screen until that round
 * ends (decisions 619 and 648). A screen already there is not set again, and spends nothing.
 */
export function magicalHouse(battle: Battle, side: Side, source: Pokemon, condition: Condition): void {
  const kept = keptFor(source, 'magicalhouse')
  const set = screenOn(side, condition.id)
  if (!kept || kept.house || !set || !screens.includes(condition.id)) return
  kept.house = true
  set.denbornHouse = battle.turn
  tell(battle, source, 'magicalhouse')
}

/** Which of a side's screens stand before a move of that category: Reflect before a physical one, Light Screen before a special one, Aurora Veil before both. */
const SCREENS_BEFORE: Readonly<Record<string, readonly string[]>> = { Physical: ['reflect', 'auroraveil'], Special: ['lightscreen', 'auroraveil'] }

/**
 * Magical house, as a hit's damage is worked out: behind the screen it made in this round, a hit the screen weakens is
 * halved again, so that the screen takes off two thirds where it takes off one. As the engine's own screens, it does
 * nothing against a critical hit, a move that goes through screens, or a Pokémon's own side.
 */
export function isBehindMagicalHouse(battle: Battle, attacker: Pokemon, target: Pokemon, move: ActiveMove): boolean {
  if (target.side === attacker.side || target.getMoveHitData(move).crit || move.infiltrates) return false
  const standing = SCREENS_BEFORE[battle.getCategory(move)] ?? []
  return standing.some((screen) => screenOn(target.side, screen)?.denbornHouse === battle.turn)
}

export const MAGICAL_HOUSE_MODIFIER = 1 / MAGICAL_HOUSE_DIVISOR

const screenBreakers: readonly string[] = SCREEN_REMOVING_ATTACKS

/** What a Warden keeps of its Run, when it ran in this round and has Run for his life or its "+" at work. */
function runOf(battle: Battle, pokemon: Pokemon): { round: number; spent: boolean } | undefined {
  const tier = tierOf(pokemon, 'runforhislife', 'runforhislifeplus')
  const ran = (tier === 2 ? keptFor(pokemon, 'runforhislifeplus') : keptFor(pokemon, 'runforhislife'))?.ran
  return ran?.round === battle.turn ? ran : undefined
}

/**
 * Run for his life, as a Pokémon runs: every Run is to a teammate's spot, a standing ally's it trades with or a dead
 * one's it takes (decision 648). It is the one that ran, not the one it traded with.
 */
export function ranForHisLife(battle: Battle, pokemon: Pokemon): void {
  const kept = keptFor(pokemon, 'runforhislife') ?? keptFor(pokemon, 'runforhislifeplus')
  if (kept && kept.ran?.round !== battle.turn) kept.ran = { round: battle.turn, spent: false }
}

/**
 * Run for his life, as damage is dealt: the first damaging attack it takes in the round it ran before is halved, every
 * hit of it (decision 648). Unused, it is lost with the round.
 */
export function ranFromDamage(battle: Battle, target: Pokemon, move: ActiveMove, damage: number): number {
  const ran = runOf(battle, target)
  if (!ran || damage <= 0) return damage
  if (ran.spent) return isNotedOnMove(move, 'ranfrom', target) ? halved(damage) : damage
  ran.spent = true
  noteOnMove(move, 'ranfrom', target)
  tell(battle, target, hasFeature(target, 'runforhislifeplus') ? 'runforhislifeplus' : 'runforhislife')
  return halved(damage)
}

/**
 * Run for his life+, as a move is about to hit: when the attack its Run would soften is one that removes screens, it
 * takes none of it, and its side's screens stay (decision 648): the move never reaches it.
 */
export function runsClear(battle: Battle, target: Pokemon, move: ActiveMove): boolean {
  if (!hasFeature(target, 'runforhislifeplus') || move.category === 'Status' || !screenBreakers.includes(move.id)) return false
  const ran = runOf(battle, target)
  if (!ran || ran.spent) return false
  ran.spent = true
  tell(battle, target, 'runforhislifeplus', { amount: 0 })
  return true
}
