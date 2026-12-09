/**
 * The engine's events the classes' features answer (decisions 610 to 665),
 * each handler defined once, here, calling the features in a set order.
 *
 * Every handler stands at a priority no handler of the engine has. Two
 * handlers of one priority are put in order by a random number, which would
 * change every fight, features or not: the engine's priorities are whole
 * numbers, ours are a half below 0, or a half above it for accuracy alone.
 * Below 0 they come after the Abilities and items of ordinary priority: what
 * an Ability stops first is not for a feature to stop, nor to be spent on.
 *
 * A handler that changes nothing answers nothing, and the engine goes on with
 * what it had: that is every answer for a Pokémon with no feature.
 */
import { Battle, Pokemon } from '@pkmn/sim'
import type { ActiveMove, Condition, Effect, Item, Side, SparseBoostsTable, Species } from '@pkmn/sim'
import { accuracyWithPoints } from '../../game-rules/class-features'
import { barredDamage, isBarred, mysticalEnergy, rippledPoints, ripplingEnergy } from './features/arcanist'
import { adaptedDamage, countHit, drawnDamage, lookAtMeHeals, noteStopped, prideAndPenance, wallsDrops, wallsStatus, wallsVolatile } from './features/bastion'
import { championsFury, championsPride, enraged, kata, letsBrawlPoints, noteCriticalPunch, rowAfterMove } from './features/brawler'
import { ignoresDrops, ignoresStatus, limitlessStruggle, owesForMove, strugglesOn } from './features/fighter'
import { afterHealing, beforeHealing, healed, noteMeant, overHpOf, takenAbove } from './features/lifekeeper'
import { isMove, leaveAsTheyWere, loweredIn } from './features/state'
import { grandOppening, openedDamage, precisionStrike, revealFlaw, strikeFlaw, tooFastForYou } from './features/striker'
import { MAGICAL_HOUSE_MODIFIER, isBehindMagicalHouse, magicalHouse, mirroredArenaPoints, ranFromDamage, screener } from './features/warden'

/** Below the engine's handlers of ordinary priority, and tied with none of them. */
const AFTER_THE_ENGINE = -0.5
/**
 * Just above them, and tied with none either: points of accuracy are added to the move's own accuracy (decision 647),
 * before what multiplies it (Gravity, then the Abilities, the items and the stages).
 */
const BEFORE_THE_ENGINE = 0.5

/** What the engine goes on with: the new value where a feature changed it, nothing where none did. */
const changed = <T>(before: T, after: T): T | undefined => (after === before ? undefined : after)

export const featureHandlers = {
  onModifySpeciesPriority: AFTER_THE_ENGINE,
  onModifySpecies(this: Battle, species: Species, pokemon: Pokemon) {
    return enraged(this, pokemon, species)
  },

  onModifyMovePriority: AFTER_THE_ENGINE,
  onModifyMove(this: Battle, move: ActiveMove, user: Pokemon) {
    beforeHealing(user, move)
  },

  onTryHealPriority: AFTER_THE_ENGINE,
  onTryHeal(this: Battle, amount: number) {
    noteMeant(this, amount)
  },

  onModifyPriorityPriority: AFTER_THE_ENGINE,
  onModifyPriority(this: Battle, priority: number, pokemon: Pokemon, _target: Pokemon | null, move: ActiveMove) {
    return changed(priority, championsFury(pokemon, move, tooFastForYou(pokemon, move, priority)))
  },

  onModifyCritRatioPriority: AFTER_THE_ENGINE,
  onModifyCritRatio(this: Battle, critRatio: number, source: Pokemon, target: Pokemon, move: ActiveMove) {
    return changed(critRatio, strikeFlaw(source, target, move, precisionStrike(source, move, critRatio)))
  },

  onModifyAccuracyPriority: BEFORE_THE_ENGINE,
  onModifyAccuracy(this: Battle, accuracy: number | true, _target: Pokemon, attacker: Pokemon, move: ActiveMove) {
    // A move that never misses has no accuracy to add to or take from.
    if (accuracy === true) return undefined
    const points = mirroredArenaPoints(attacker) + letsBrawlPoints(attacker, move) - rippledPoints(attacker)
    return changed(accuracy, accuracyWithPoints(accuracy, points))
  },

  onBasePowerPriority: AFTER_THE_ENGINE,
  onBasePower(this: Battle, basePower: number, source: Pokemon, _target: Pokemon, move: ActiveMove) {
    return changed(basePower, kata(source, move, basePower))
  },

  onModifyDamagePriority: AFTER_THE_ENGINE,
  onModifyDamage(this: Battle, _damage: number, attacker: Pokemon, target: Pokemon, move: ActiveMove) {
    if (isBehindMagicalHouse(this, attacker, target, move)) this.chainModify(MAGICAL_HOUSE_MODIFIER)
  },

  onDamagePriority: AFTER_THE_ENGINE,
  onDamage(this: Battle, damage: number, target: Pokemon, _source: Pokemon | null, effect: Effect | null) {
    if (!isMove(effect)) return undefined
    // What halves a hit first, then what adds to it; a Mystical barrier has the last word.
    const softened = drawnDamage(this, target, effect, ranFromDamage(this, target, effect, adaptedDamage(target, effect, damage)))
    return changed(damage, barredDamage(target, effect, openedDamage(this, target, effect, softened)))
  },

  onDamagingHitPriority: AFTER_THE_ENGINE,
  onDamagingHit(this: Battle, _damage: number, target: Pokemon, source: Pokemon, move: ActiveMove) {
    noteCriticalPunch(source, target, move)
    revealFlaw(this, source, target, move)
    grandOppening(this, source, target, move)
    countHit(this, target, move)
    ripplingEnergy(this, source, target, move)
  },

  onAfterMovePriority: AFTER_THE_ENGINE,
  onAfterMove(this: Battle, pokemon: Pokemon, _target: Pokemon | null, move: ActiveMove) {
    rowAfterMove(pokemon, move)
    championsPride(this, pokemon, move)
    mysticalEnergy(this, pokemon, move)
    lookAtMeHeals(this, move)
    afterHealing(this, pokemon, move)
    limitlessStruggle(this, pokemon)
  },

  onSideConditionStartPriority: AFTER_THE_ENGINE,
  onSideConditionStart(this: Battle, side: Side, source: Pokemon, condition: Condition) {
    screener(side, source, condition)
    magicalHouse(this, side, source, condition)
  },

  onSetStatusPriority: AFTER_THE_ENGINE,
  onSetStatus(this: Battle, _status: Condition, target: Pokemon, source: Pokemon | null, effect: Effect | null) {
    // Stopped with nothing more said than the feature's own sentence; the move a Mystical barrier met, with nothing said.
    if ((isMove(effect) && isBarred(effect, target)) || wallsStatus(this, target, source) || ignoresStatus(this, target)) return null
    return undefined
  },

  onTryAddVolatilePriority: AFTER_THE_ENGINE,
  onTryAddVolatile(this: Battle, condition: Condition, target: Pokemon, source: Pokemon | null, effect: Effect | null) {
    if ((isMove(effect) && isBarred(effect, target)) || wallsVolatile(this, target, source, condition)) return null
    return undefined
  },

  onTryBoostPriority: AFTER_THE_ENGINE,
  onTryBoost(this: Battle, boost: SparseBoostsTable, target: Pokemon, source: Pokemon | null, effect: Effect | null) {
    if (isMove(effect) && isBarred(effect, target)) leaveAsTheyWere(boost, loweredIn(boost))
    wallsDrops(this, target, source, boost)
    ignoresDrops(this, target, boost)
  },

  // What else the move a Mystical barrier met would do to the Arcanist (decision 660): its other effects, the item it would take.
  onModifySecondariesPriority: AFTER_THE_ENGINE,
  onModifySecondaries(this: Battle, secondaries: Secondary[], target: Pokemon) {
    return isBarred(this.activeMove, target) ? secondaries.filter((secondary) => Boolean(secondary.self)) : undefined
  },

  onTakeItemPriority: AFTER_THE_ENGINE,
  onTakeItem(this: Battle, _item: Item, pokemon: Pokemon) {
    // The move being used is another Pokémon's, and it is this one's item it would take (Knock Off names no taker).
    return isBarred(this.activeMove, pokemon) ? false : undefined
  },

  onUpdatePriority: AFTER_THE_ENGINE,
  onUpdate(this: Battle, pokemon: Pokemon) {
    prideAndPenance(this, pokemon)
  },
}

/** A secondary effect of a move, as far as it is read here: one with `self` is on the move's user. */
interface Secondary {
  self?: unknown
}

type Actions = Battle['actions']
type HitStep = (this: Actions, targets: Pokemon[], pokemon: Pokemon, move: ActiveMove) => unknown[]

/** A step of a move that says, target by target, whether the move goes on: watched for the attacks a Bastion drew, and otherwise the engine's own. */
function watched(step: 'hitStepTryHitEvent' | 'hitStepTypeImmunity'): HitStep {
  return function (this: Actions, targets: Pokemon[], pokemon: Pokemon, move: ActiveMove): unknown[] {
    // The engine's own step lives on the prototype; this one sits on the instance.
    const engine = Object.getPrototypeOf(this) as Record<typeof step, HitStep>
    const results = engine[step].call(this, targets, pokemon, move)
    noteStopped(move, targets, results)
    return results
  }
}

/**
 * A heal, as the engine makes one: a Lifekeeper's, for an ally, may go above the ally's maximum (decision 633). The
 * heal is the engine's own, called as it was; what it is given without being told, it reads as the engine does.
 */
export const featureBattleOverrides = {
  heal(this: Battle, damage: number, target?: Pokemon, source: Pokemon | null = null, effect: Effect | 'drain' | null = null) {
    const engine = () => Battle.prototype.heal.call(this, damage, target, source, effect)
    const event = this.event as { target?: Pokemon; source?: Pokemon | null } | null
    const by = effect ?? this.effect
    return typeof by === 'string' ? engine() : healed(this, target ?? event?.target, source ?? event?.source ?? null, by, engine)
  },
}

/**
 * A Pokémon's own functions the features change. Damage, as it takes it: what it holds above its maximum goes first
 * (decision 633), and the engine deals the rest. Its moves and their PP, for a Fighter's Limitless struggle (decision
 * 657): a move with no PP is not held back for that, and its use is paid for in HP.
 */
export const featurePokemonOverrides = {
  getMoves(this: Pokemon, lockedMove?: Parameters<Pokemon['getMoves']>[0], restrictData?: boolean) {
    const engine = () => Pokemon.prototype.getMoves.call(this, lockedMove, restrictData)
    const empty = strugglesOn(this) ? this.moveSlots.filter((slot) => slot.pp <= 0) : []
    if (empty.length === 0) return engine()
    // The engine holds a move back for its PP by reading them: asked as if each had one, it holds back only what
    // something else does (Disable, Taunt, a Choice item), and still says the PP they have.
    const left = empty.map((slot) => slot.pp)
    for (const slot of empty) slot.pp = 1
    try {
      const moves = engine()
      for (const move of moves) {
        const at = empty.findIndex((slot) => slot.id === move.id)
        if (at >= 0) move.pp = left[at] ?? 0
      }
      return moves
    } finally {
      for (const [at, slot] of empty.entries()) slot.pp = left[at] ?? 0
    }
  },

  deductPP(this: Pokemon, move: Parameters<Pokemon['deductPP']>[0], amount?: number | null, target?: Pokemon | null | false) {
    const paid = Pokemon.prototype.deductPP.call(this, move, amount, target)
    // The PP of the move it is using, asked with no amount: PP another Pokémon takes from it (Pressure, Spite) are not its use.
    if (paid || amount != null || !strugglesOn(this) || !this.getMoveData(move)) return paid
    owesForMove(this)
    return 1
  },

  damage(this: Pokemon, damage: number, source: Pokemon | null = null, effect: Effect | null = null): number {
    const engine = (amount: number): number => Pokemon.prototype.damage.call(this, amount, source, effect)
    if (overHpOf(this) === 0 || !this.hp || Number.isNaN(damage) || damage <= 0) return engine(damage)
    // As the engine counts it: whole, and at least 1.
    const whole = this.battle.trunc(Math.max(1, damage))
    const above = takenAbove(this.battle, this, whole)
    return above + (whole > above ? engine(whole - above) : 0)
  },
}

/**
 * The two steps where the engine finds that a move does a target nothing, by the target's Ability taking it or its
 * type's immunity: Look at me reads them (decision 614).
 */
export const featureActionOverrides = {
  hitStepTryHitEvent: watched('hitStepTryHitEvent'),
  hitStepTypeImmunity: watched('hitStepTypeImmunity'),
}
