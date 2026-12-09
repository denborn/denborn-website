/**
 * The Lifekeeper's features in a fight (decisions 613, 632, 633, 636 to 640). Its healing moves are a list
 * (`HEAL_OTHER_MOVES`); they act for an ally of the Lifekeeper's, never for the Lifekeeper itself nor for a foe.
 */
import type { ActiveMove, Battle, Effect, Pokemon } from '@pkmn/sim'
import { FOUNTAIN_OF_LIFE_SHARE, type FeatureId, LIFELINE_PLUS_SHARE, LIFELINE_SHARE, LIFE_REMNANTS_SHARE } from '../../../game-rules/class-features'
import { HEAL_OTHER_MOVES } from '../../../game-rules/class-lists'
import { type CombatantState, emit, stateOf } from '../state'
import { hasFeature, restore, shareOf, tell, tierOf } from './state'

const healingMoves: readonly string[] = HEAL_OTHER_MOVES

/** The HP a Pokémon holds above its maximum. */
export function overHpOf(pokemon: Pokemon): number {
  return (pokemon.m.denborn as CombatantState | undefined)?.overHp ?? 0
}

/** Sets the HP a Pokémon holds above its maximum, and says so in the fight's own lines: what shows its HP follows them. */
function setOverHp(battle: Battle, pokemon: Pokemon, value: number): void {
  const state = stateOf(pokemon)
  if (value > 0) state.overHp = value
  else delete state.overHp
  emit(battle, 'overhp', state.id, value)
}

/** Puts HP above a Pokémon's maximum, as far as Life remnants lets them go in all (decision 637); says how many went. */
function above(battle: Battle, pokemon: Pokemon, amount: number): number {
  const held = overHpOf(pokemon)
  const added = Math.min(amount, shareOf(pokemon, LIFE_REMNANTS_SHARE) - held)
  if (added <= 0) return 0
  setOverHp(battle, pokemon, held + added)
  return added
}

/**
 * Damage a Pokémon takes while it holds HP above its maximum comes off those first: what is left of it is the engine's
 * to deal. Says how much of it they took.
 */
export function takenAbove(battle: Battle, pokemon: Pokemon, damage: number): number {
  const held = overHpOf(pokemon)
  const taken = Math.min(held, damage)
  if (taken > 0) setOverHp(battle, pokemon, held - taken)
  return taken
}

/** A Pokémon that falls keeps nothing above its maximum. */
export function fallenAbove(pokemon: Pokemon): void {
  delete stateOf(pokemon).overHp
}

/** Whether a Pokémon has a feature of the Lifekeeper's that its healing moves set off. */
function isLifekeeper(pokemon: Pokemon): boolean {
  return tierOf(pokemon, 'lifeline', 'lifelineplus') > 0 || hasFeature(pokemon, 'liferemnants') || hasFeature(pokemon, 'fountainoflife')
}

/** Whether a Pokémon is one a Lifekeeper's healing acts for: an ally of its, standing, and not itself. */
const helps = (healer: Pokemon, pokemon: Pokemon): boolean => pokemon !== healer && pokemon.isAlly(healer) && pokemon.hp > 0

/** Gives an ally HP in a feature's name: up to its maximum, and above it where Life remnants allows. Says it first, then lets its HP move. */
function give(battle: Battle, healer: Pokemon, feature: FeatureId, ally: Pokemon, amount: number): void {
  if (!hasFeature(healer, 'liferemnants')) {
    restore(battle, healer, feature, ally, amount)
    return
  }
  const room = ally.maxhp - ally.hp
  const within = Math.min(room, amount)
  const beyond = Math.min(amount - within, shareOf(ally, LIFE_REMNANTS_SHARE) - overHpOf(ally))
  if (within + beyond <= 0) return
  tell(battle, healer, feature, { target: ally, amount: within + beyond })
  if (within > 0) {
    ally.heal(within)
    battle.add('-heal', ally, ally.getHealth, '[silent]')
  }
  if (beyond > 0) above(battle, ally, beyond)
}

/** Lifeline: an ally its healing move healed or cured regains a share of its maximum HP more (decisions 637 and 640). */
function lifeline(battle: Battle, healer: Pokemon, ally: Pokemon): void {
  const tier = tierOf(healer, 'lifeline', 'lifelineplus')
  if (tier === 2) give(battle, healer, 'lifelineplus', ally, shareOf(ally, LIFELINE_PLUS_SHARE))
  else if (tier === 1) give(battle, healer, 'lifeline', ally, shareOf(ally, LIFELINE_SHARE))
}

/**
 * Fountain of life: once its healing move has healed or cured an ally, the standing ally with the lowest share of its
 * HP, the Lifekeeper left out and the move's own target not, is healed a share of its maximum (decision 639). The
 * first of the line where two are as low.
 */
function fountainOfLife(battle: Battle, healer: Pokemon): void {
  if (!hasFeature(healer, 'fountainoflife')) return
  let lowest: Pokemon | undefined
  for (const ally of healer.side.active) {
    if (!helps(healer, ally)) continue
    if (!lowest || ally.hp * lowest.maxhp < lowest.hp * ally.maxhp) lowest = ally
  }
  if (lowest) restore(battle, healer, 'fountainoflife', lowest, shareOf(lowest, FOUNTAIN_OF_LIFE_SHARE))
}

/** How an ally stood before a Lifekeeper's healing move: its HP, those above its maximum counted, and its status. */
type Before = Record<string, { hp: number; status: string }>
type Healing = ActiveMove & { denbornBefore?: Before }

/**
 * As a Lifekeeper is about to use one of its healing moves: how its allies stand is noted, for what the move does to
 * them to be seen once it is over. With Life remnants, a move the engine heals with by a figure of its own (Life Dew,
 * Present) heals through the engine's heal instead, the same amount: an ally at its maximum is then not refused.
 */
export function beforeHealing(user: Pokemon, move: ActiveMove): void {
  if (!healingMoves.includes(move.id) || !isLifekeeper(user)) return
  const before: Before = {}
  for (const ally of user.side.active) {
    if (helps(user, ally)) before[stateOf(ally).id] = { hp: ally.hp + overHpOf(ally), status: ally.status }
  }
  ;(move as Healing).denbornBefore = before
  const [part, of] = move.heal ?? []
  if (part === undefined || of === undefined || !hasFeature(user, 'liferemnants')) return
  delete move.heal
  move.onHit = function (this: Battle, target: Pokemon, source: Pokemon, used: ActiveMove) {
    // As the engine does with the figure: a part of the target's maximum, rounded; refused, it says so of that target.
    if (this.heal(Math.round((target.baseMaxhp * part) / of), target, source, used)) return undefined
    this.add('-fail', target, 'heal')
    this.attrLastMove('[still]')
    return this.NOT_FAIL
  }
}

/**
 * Once a Lifekeeper's healing move is over: each ally it healed or cured has Lifeline's share, and Fountain of life
 * acts once (decision 640). Healed: its HP rose, those above its maximum counted. Cured: it had a status and has none.
 */
export function afterHealing(battle: Battle, user: Pokemon, move: ActiveMove): void {
  const before = (move as Healing).denbornBefore
  if (!before || user.fainted) return
  let healed = false
  for (const ally of user.side.active) {
    const was = helps(user, ally) ? before[stateOf(ally).id] : undefined
    if (!was) continue
    if (ally.hp + overHpOf(ally) <= was.hp && !(was.status !== '' && ally.status === '')) continue
    healed = true
    lifeline(battle, user, ally)
  }
  if (healed) fountainOfLife(battle, user)
}

/** The Lifekeeper whose healing a heal the engine is about to make is: its move's user, or the one whose Wish comes true. */
function healerOf(battle: Battle, source: Pokemon | null, effect: Effect | null): Pokemon | undefined {
  if (effect?.effectType === 'Move') return healingMoves.includes(effect.id) ? (source ?? undefined) : undefined
  if (effect?.id === 'wish') return (battle.effectState as { source?: Pokemon }).source
  return undefined
}

/** The amount a heal in a Lifekeeper's name means to give, as the engine has it once everything that changes a heal has spoken. */
const meant = new WeakMap<Battle, number>()

/** As the engine asks whether a heal may be made, the last to answer: notes what the heal means to give. */
export function noteMeant(battle: Battle, amount: number): void {
  if (meant.has(battle)) meant.set(battle, amount)
}

/**
 * A heal the engine makes, for a Lifekeeper's ally by its healing: with Life remnants, what the engine could not give,
 * the ally being at its maximum, goes above it (decisions 633 and 637). A Wish that comes true for an ally is such a
 * heal, made rounds after the move: Lifeline and Fountain of life act as it does. Otherwise, the engine's own heal.
 */
export function healed(battle: Battle, target: Pokemon | undefined, source: Pokemon | null, effect: Effect | null, heal: () => number | false | null | undefined): number | false | null | undefined {
  const healer = healerOf(battle, source, effect)
  if (!target || !healer || !helps(healer, target) || !isLifekeeper(healer) || healer.fainted) return heal()
  const before = target.hp
  meant.set(battle, 0)
  const result = heal()
  const wanted = meant.get(battle) ?? 0
  meant.delete(battle)
  const given = target.hp - before
  const beyond = hasFeature(healer, 'liferemnants') && target.hp > 0 ? above(battle, target, wanted - given) : 0
  if (effect?.id === 'wish' && given + beyond > 0) {
    lifeline(battle, healer, target)
    fountainOfLife(battle, healer)
  }
  // A heal that went above the maximum was made: the move that made it did not fail.
  return given + beyond > 0 ? given + beyond : result
}
