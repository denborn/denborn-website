/**
 * What a Pokémon's class features keep in a fight, and the questions every
 * feature asks of it. Plain data on the Pokémon's own state, so the engine's
 * snapshot carries it; a Pokémon with no feature has none of it.
 */
import type { ActiveMove, Battle, Pokemon, SparseBoostsTable } from '@pkmn/sim'
import type { FeatureId } from '../../../game-rules/class-features'
import { type CombatantState, emit, stateOf } from '../state'

export interface FeatureState {
  /** The features it has, as its class and level gave them when the fight began. */
  has: FeatureId[]
  /**
   * Reveal flaw: whether its one use of the fight is taken, the Pokémon whose flaw waits for its next priority attack,
   * and those whose flaw it has revealed already (Reveal flaw+, once for each).
   */
  flaw?: { used: boolean; waiting: string[]; revealed: string[] }
  /** Natural Adaptation: the type it is adapted to, and the type of the super-effective hits it is taking in a row and how many. Lost when it falls. */
  adapt?: { to?: string; rowType?: string; row: number }
  /** Pride and penance: whether it was last seen with half its HP or more, and whether it has acted in this fight. */
  pride?: { above: boolean; done: boolean }
  /** Présence of Mind and Magical house are once a fight. */
  presence?: true
  house?: true
  /** Its row of punch moves (Let's brawl, Kata): how many it has used in a row, and their types in order. */
  punches?: { count: number; types: string[] }
  /** Look at me: the attacks aimed at an ally that it drew to itself in a round, which the feature counts. */
  drawn?: { round: number; count: number }
  /** Run for his life: the round it ran in, and whether the attack it softens has come. */
  ran?: { round: number; spent: boolean }
  /** Mystical barrier is once a fight. */
  barrier?: true
  /** Limitless struggle: the move it is using has no PP, and is paid for in HP once it is over. */
  unpaid?: true
}

export function newFeatureState(features: readonly FeatureId[]): FeatureState {
  return { has: [...features] }
}

/**
 * What its features keep, for a Pokémon that has a feature at work: a downed Pokémon's features stop, as its Ability
 * does, and come back when it is revived (decision 662). Asked of any Pokémon at any moment, one the fight has not set
 * up yet included.
 */
function atWork(pokemon: Pokemon): FeatureState | undefined {
  if (pokemon.fainted) return undefined
  return (pokemon.m.denborn as CombatantState | undefined)?.features
}

export function hasFeature(pokemon: Pokemon, feature: FeatureId): boolean {
  return atWork(pokemon)?.has.includes(feature) ?? false
}

/** What a Pokémon's features keep, when it has this one at work. */
export function keptFor(pokemon: Pokemon, feature: FeatureId): FeatureState | undefined {
  const kept = atWork(pokemon)
  return kept?.has.includes(feature) ? kept : undefined
}

/** Which of a feature and the "+" that takes its place a Pokémon has at work: 0 for neither, 1 for the feature, 2 for its "+". */
export function tierOf(pokemon: Pokemon, feature: FeatureId, plus: FeatureId): 0 | 1 | 2 {
  if (hasFeature(pokemon, plus)) return 2
  return hasFeature(pokemon, feature) ? 1 : 0
}

/** A share of a Pokémon's maximum HP, rounded down as the games do and never under 1: of the maximum it has when not Dynamaxed. */
export function shareOf(pokemon: Pokemon, share: number): number {
  return Math.max(1, Math.floor(pokemon.baseMaxhp / share))
}

/** What a feature's sentence may name besides its holder. */
interface Told {
  /** The Pokémon it acted on. */
  target?: Pokemon
  /** Its number: HP given or taken. */
  amount?: number
  /** The type of move it is about. */
  moveType?: string
}

/** Says that a feature acted (decision 628), in its band then in its own sentence. */
export function tell(battle: Battle, holder: Pokemon, feature: FeatureId, { target, amount, moveType }: Told = {}): void {
  emit(battle, 'feature', stateOf(holder).id, feature, target ? stateOf(target).id : '', amount ?? '', '', moveType ?? '')
}

/** Names a feature that acted, in its band only (decision 628): the engine's own lines that follow say what it did, in the games' words. */
export function name(battle: Battle, holder: Pokemon, feature: FeatureId): void {
  emit(battle, 'feature', stateOf(holder).id, feature, '', '', 'named')
}

/**
 * Gives a Pokémon HP in a feature's name, never above its maximum, and returns what it gained. The feature's own line
 * says it first; the engine's line that follows moves the HP and says nothing. Nothing is said of nothing gained.
 */
export function restore(battle: Battle, holder: Pokemon, feature: FeatureId, target: Pokemon, amount: number): number {
  // The engine answers `false` for a Pokémon it heals nothing: at 0 HP, or already at its maximum.
  const gained = target.heal(amount) || 0
  if (gained > 0) {
    tell(battle, holder, feature, { target, amount: gained })
    battle.add('-heal', target, target.getHealth, '[silent]')
  }
  return gained
}

/** What a feature notes on a move while it is used, by the ids of the Pokémon it concerns: gone with the move. */
type Noted = ActiveMove & { denborn?: Record<string, string[]> }

/** Notes on a move, under a name, that it concerns this Pokémon; says whether that was already noted. */
export function noteOnMove(move: ActiveMove, note: string, pokemon: Pokemon): boolean {
  const notes = ((move as Noted).denborn ??= {})
  const about = (notes[note] ??= [])
  const id = stateOf(pokemon).id
  if (about.includes(id)) return true
  about.push(id)
  return false
}

/** Whether a move was noted, under that name, as concerning this Pokémon. */
export function isNotedOnMove(move: ActiveMove, note: string, pokemon: Pokemon): boolean {
  return (move as Noted).denborn?.[note]?.includes(stateOf(pokemon).id) ?? false
}

/** The stats a change would lower. */
export function loweredIn(boost: SparseBoostsTable): (keyof SparseBoostsTable)[] {
  return (Object.keys(boost) as (keyof SparseBoostsTable)[]).filter((stat) => (boost[stat] ?? 0) < 0)
}

/** Takes stats out of a change the engine is about to make: it then leaves them as they were, and says nothing of them. */
export function leaveAsTheyWere(boost: SparseBoostsTable, stats: readonly (keyof SparseBoostsTable)[]): void {
  for (const stat of stats) Reflect.deleteProperty(boost, stat)
}

/** Half of a hit, rounded down as the games do; a hit that lands is never brought under 1. */
export function halved(damage: number): number {
  return Math.max(1, Math.floor(damage / 2))
}

/** Whether an effect the engine names is a move being used. */
export function isMove(effect: { effectType?: string } | null | undefined): effect is ActiveMove {
  return effect?.effectType === 'Move'
}
