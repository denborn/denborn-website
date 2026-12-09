/**
 * The classes (decisions 610 to 665): what a player picks for their Pokémon
 * when it is made, one a character, kept for good.
 *
 * A class is open to a Pokémon by its marks: a move anywhere in its learnset,
 * whatever the campaign's level and where its moves come from, or an Ability
 * its species can have, whichever the character chose (decisions 611 and
 * 641). Fighter and Arcanist have no mark: they are open to every Pokémon.
 * A class gives the items a new character starts with, opens a move or two to
 * its characters whatever their learnsets, which do not count as marks, and
 * brings a feature at five levels (`class-features.ts`).
 *
 * An enemy has no class (decision 624): its MINION, ELITE or BOSS is its rank.
 */
import { type ClassFeatures, type FeatureId, TRAINING_SEASON_POINTS, TRAINING_SEASON_TV, enragedAttack, featuresReached } from './class-features.ts'
import type { StatSpread } from './stats.ts'
import { HEAL_OTHER_ABILITIES, HEAL_OTHER_MOVES, PRIORITY_ATTACKS, PUNCH_MOVES, REDIRECTING_ABILITIES, REDIRECTING_MOVES, SCREEN_MOVES } from './class-lists.ts'

/** In the order codes keep them: a class added later comes last. How a wheel orders them is the wheel's. */
export const CLASS_IDS = ['lifekeeper', 'bastion', 'warden', 'striker', 'brawler', 'fighter', 'arcanist'] as const

export type ClassId = (typeof CLASS_IDS)[number]

/** What opens a class: any one of these is enough. */
export interface Marks {
  moves: readonly string[]
  abilities: readonly string[]
}

export interface CharacterClass {
  id: ClassId
  /** None for a class open to every Pokémon. */
  marks?: Marks
  /** The moves its characters may choose whatever their learnsets. */
  opens: readonly string[]
  /** The item of its own it suggests holding (decision 580). */
  held: string
  /** The rest of what it gives a new character. */
  bag: readonly { item: string; quantity: number }[]
  features: ClassFeatures
}

const potions = { item: 'potion', quantity: 3 }

export const CLASSES: Readonly<Record<ClassId, CharacterClass>> = {
  lifekeeper: {
    id: 'lifekeeper',
    marks: { moves: HEAL_OTHER_MOVES, abilities: HEAL_OTHER_ABILITIES },
    opens: ['healpulse'],
    held: 'sitrusberry',
    bag: [potions, { item: 'oranberry', quantity: 2 }, { item: 'revive', quantity: 1 }],
    features: ['lifeline', 'liferemnants', 'lifelineplus', 'sacrifice', 'fountainoflife'],
  },
  bastion: {
    id: 'bastion',
    marks: { moves: REDIRECTING_MOVES, abilities: REDIRECTING_ABILITIES },
    opens: ['followme'],
    held: 'rockyhelmet',
    bag: [potions, { item: 'oranberry', quantity: 2 }],
    features: ['lookatme', 'naturaladaptation', 'prideandpenance', 'lookatmeplus', 'walloftranquility'],
  },
  warden: {
    id: 'warden',
    marks: { moves: SCREEN_MOVES, abilities: [] },
    opens: ['reflect', 'lightscreen'],
    held: 'lightclay',
    bag: [potions, { item: 'leppaberry', quantity: 2 }],
    features: ['screener', 'mirroredarena', 'runforhislife', 'runforhislifeplus', 'magicalhouse'],
  },
  striker: {
    id: 'striker',
    marks: { moves: PRIORITY_ATTACKS, abilities: [] },
    opens: ['quickattack'],
    held: 'expertbelt',
    bag: [potions, { item: 'ether', quantity: 1 }, { item: 'xattack', quantity: 1 }],
    features: ['revealflaw', 'grandoppening', 'precisionstrike', 'toofastforyou', 'revealflawplus'],
  },
  brawler: {
    id: 'brawler',
    marks: { moves: PUNCH_MOVES, abilities: [] },
    opens: ['megapunch'],
    held: 'punchingglove',
    bag: [potions, { item: 'ether', quantity: 1 }, { item: 'xattack', quantity: 1 }],
    features: ['letsbrawl', 'enraged', 'kata', 'championspride', 'championsfury'],
  },
  fighter: {
    id: 'fighter',
    opens: [],
    held: 'muscleband',
    bag: [potions, { item: 'ether', quantity: 1 }, { item: 'xattack', quantity: 1 }],
    features: ['trainingseason', 'secondwind', 'presenceofmind', 'secondwindplus', 'limitlessstruggle'],
  },
  arcanist: {
    id: 'arcanist',
    opens: [],
    held: 'wiseglasses',
    bag: [potions, { item: 'ether', quantity: 1 }, { item: 'xspatk', quantity: 1 }],
    features: ['trainingseason', 'mysticalenergy', 'ripplingenergy', 'mysticalenergyplus', 'mysticalbarrier'],
  },
}

/** What a class's condition reads of a Pokémon: its whole learnset and every Ability its species can have. */
export interface Learner {
  learnset: readonly { move: string }[]
  abilities: readonly string[]
}

/** The marks of a class this Pokémon has: what opens the class for it. Empty for one it does not open, and for a class with no mark. */
export function marksHeld(pokemon: Learner, id: ClassId): Marks {
  const marks = CLASSES[id].marks
  if (!marks) return { moves: [], abilities: [] }
  const learnt = new Set(pokemon.learnset.map((entry) => entry.move))
  return {
    moves: marks.moves.filter((move) => learnt.has(move)),
    abilities: marks.abilities.filter((ability) => pokemon.abilities.includes(ability)),
  }
}

/** Whether this Pokémon may take the class: it has one of its marks, or the class has none. */
export function unlocks(pokemon: Learner, id: ClassId): boolean {
  if (!CLASSES[id].marks) return true
  const held = marksHeld(pokemon, id)
  return held.moves.length > 0 || held.abilities.length > 0
}

/** Of the classes a campaign has on, those this Pokémon may take, in the campaign's order. */
export function classesOpenTo(pokemon: Learner, on: readonly ClassId[]): ClassId[] {
  return on.filter((id) => unlocks(pokemon, id))
}

/** The features a character of that class has at that level. */
export function featuresAt(id: ClassId, level: number): FeatureId[] {
  return featuresReached(CLASSES[id].features, level)
}

/** How far a Pokémon has come: its level and, a character's, its class. An enemy has none (decision 624), nor a character made before the classes (decision 629). */
export interface Grown {
  level: number
  class?: ClassId | undefined
}

/** The features a Pokémon has: its class's at its level. */
export function featuresOf(grown: Grown): FeatureId[] {
  return grown.class === undefined ? [] : featuresAt(grown.class, grown.level)
}

/**
 * The base stats a Pokémon's stats are worked out from: its species', and with Enraged an Attack higher for each punch
 * move among its moves (decision 653). Its sheet reads them here; a fight is told the same by the engine's own rule.
 */
export function baseStatsWith(baseStats: StatSpread, grown: Grown, moves: readonly string[]): StatSpread {
  const gain = featuresOf(grown).includes('enraged') ? enragedAttack(moves) : 0
  return gain === 0 ? baseStats : { ...baseStats, atk: baseStats.atk + gain }
}

/** What Training season gives a Pokémon to place above what its level gives: nothing without the feature. */
export function trainingSeasonOf(grown: Grown): { tv: number; points: number } {
  return featuresOf(grown).includes('trainingseason') ? { tv: TRAINING_SEASON_TV, points: TRAINING_SEASON_POINTS } : { tv: 0, points: 0 }
}

/** Everything a class gives a new character: the item it suggests holding first, then the rest. */
export function classItems(id: ClassId): { item: string; quantity: number }[] {
  const own = CLASSES[id]
  return [{ item: own.held, quantity: 1 }, ...own.bag.map((stack) => ({ ...stack }))]
}
