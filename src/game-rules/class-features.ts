/**
 * The features a class brings with levels (decisions 613 to 617 and 651): one
 * at each of five levels, written by the owner. What each does in a fight is
 * the fight engine's (src/battle/engine/features); here are their names and
 * which a character has at its level.
 *
 * A feature marked "+" takes the place of the one it names. A character has
 * every feature up to its level, one created above a level included
 * (decision 621).
 */
import { PUNCH_MOVES } from './class-lists.ts'

/** The levels a class brings a feature at, in order. */
export const FEATURE_LEVELS = [5, 25, 50, 75, 100] as const

export const FEATURE_IDS = [
  // Lifekeeper
  'lifeline',
  'liferemnants',
  'lifelineplus',
  'sacrifice',
  'fountainoflife',
  // Bastion
  'lookatme',
  'naturaladaptation',
  'prideandpenance',
  'lookatmeplus',
  'walloftranquility',
  // Warden
  'screener',
  'mirroredarena',
  'runforhislife',
  'runforhislifeplus',
  'magicalhouse',
  // Striker
  'revealflaw',
  'grandoppening',
  'precisionstrike',
  'toofastforyou',
  'revealflawplus',
  // Brawler
  'letsbrawl',
  'enraged',
  'kata',
  'championspride',
  'championsfury',
  // Fighter and Arcanist share the first
  'trainingseason',
  'secondwind',
  'presenceofmind',
  'secondwindplus',
  'limitlessstruggle',
  'mysticalenergy',
  'ripplingenergy',
  'mysticalenergyplus',
  'mysticalbarrier',
] as const

export type FeatureId = (typeof FEATURE_IDS)[number]

/** A class's five features, in the order of `FEATURE_LEVELS`. */
export type ClassFeatures = readonly [FeatureId, FeatureId, FeatureId, FeatureId, FeatureId]

/** The feature each "+" takes the place of. */
export const REPLACES: Readonly<Partial<Record<FeatureId, FeatureId>>> = {
  lifelineplus: 'lifeline',
  lookatmeplus: 'lookatme',
  runforhislifeplus: 'runforhislife',
  revealflawplus: 'revealflaw',
  secondwindplus: 'secondwind',
  mysticalenergyplus: 'mysticalenergy',
}

/**
 * The numbers of each feature, as the owner ruled them: a change of ruling is a change here.
 * A share is a part of a Pokémon's maximum HP: 16 is one sixteenth.
 */

/**
 * Training season: the TV and the roleplay points a Fighter or an Arcanist is given to place above what its level
 * gives, once, from the level the feature comes at (decisions 617, 656 and 663).
 */
export const TRAINING_SEASON_TV = 15
export const TRAINING_SEASON_POINTS = 15

/** Second Wind heals this share as a fight starts; Second Wind+ the larger one (decisions 617 and 656). */
export const SECOND_WIND_SHARE = 16
export const SECOND_WIND_PLUS_SHARE = 8

/** Limitless struggle: the share of its maximum HP each use of a move with no PP costs (decisions 617 and 657). */
export const LIMITLESS_STRUGGLE_SHARE = 8

/** Too fast for you: the priority its priority attacks gain (decisions 616 and 649). */
export const TOO_FAST_PRIORITY = 1
/** Precision strike: the stages of critical chance its priority attacks gain (decision 616). */
export const PRECISION_STRIKE_STAGES = 1

/** Screener: the turns its screens gain for each screen move it has equipped (decisions 615 and 647). */
export const SCREENER_TURNS = 1
/** Mirrored arena: the points of accuracy its team's moves gain, "90 becomes 100%" (decision 647). */
export const MIRRORED_ARENA_POINTS = 10
/** A move's accuracy never passes this by points added (decisions 647 and 653). */
export const ACCURACY_MAX = 100

/**
 * A move's accuracy with points added and taken (Mirrored arena, Let's brawl, RIP): the points are counted together,
 * then added to the move's own accuracy, which they never bring above 100 nor under 0.
 */
export function accuracyWithPoints(accuracy: number, points: number): number {
  if (points >= 0) return Math.max(accuracy, Math.min(ACCURACY_MAX, accuracy + points))
  return Math.max(0, accuracy + points)
}

/** Mystical energy: its chance, in hundredths, of a stage of Sp. Atk after a move that worked; Mystical energy+ the larger one (decisions 617 and 661). */
export const MYSTICAL_ENERGY_CHANCE = 5
export const MYSTICAL_ENERGY_PLUS_CHANCE = 10

/**
 * RIP, the status Rippling energy gives a Pokémon it hits critically with a special move (decisions 617, 634 and 659):
 * the share of its maximum HP a rippled Pokémon loses at each round's end, and the points of accuracy its moves lose.
 */
export const RIP_HP_SHARE = 16
export const RIP_ACCURACY_POINTS = 10

/** Enraged: what its base Attack gains for each punch move among its moves (decisions 651 and 653). */
export const ENRAGED_ATTACK = 5
/** Champion's Pride: the stages of Attack a critical hit of a punch move gives, once a move (decisions 651 and 653). */
export const CHAMPIONS_PRIDE_STAGES = 1
/** Champion's fury: the priority a punch move of one of its own types gains (decisions 651 and 653). */
export const CHAMPIONS_FURY_PRIORITY = 1

/** Grand Oppening: the share of its maximum HP a marked Pokémon loses more to the next attack it takes (decisions 616 and 649). */
export const GRAND_OPPENING_SHARE = 16

/**
 * The Lifekeeper's shares of an ally's maximum HP (decisions 613, 633, 637 and 639): what Lifeline adds to a heal, and
 * Lifeline+; the most HP its heals leave an ally above its maximum, with Life remnants; what Fountain of life gives.
 */
export const LIFELINE_SHARE = 8
export const LIFELINE_PLUS_SHARE = 4
export const LIFE_REMNANTS_SHARE = 8
export const FOUNTAIN_OF_LIFE_SHARE = 8

/** Look at me: the attacks it softens in a round, and the share of its maximum HP it gains from one that deals it nothing; Look at me+ has more of each (decisions 614 and 641). */
export const LOOK_AT_ME_ATTACKS = 1
export const LOOK_AT_ME_SHARE = 16
export const LOOK_AT_ME_PLUS_ATTACKS = 2
export const LOOK_AT_ME_PLUS_SHARE = 8

/** Natural Adaptation: the super-effective hits of one type in a row that it takes to adapt, and what that type's damage is then divided by (decisions 614, 642 and 643). */
export const NATURAL_ADAPTATION_HITS = 3
export const NATURAL_ADAPTATION_DIVISOR = 2
/** Pride and penance: the stages each of Attack, Sp. Atk, Defense and Sp. Def rises by, and the share of its HP it must fall under (decisions 614 and 643). */
export const PRIDE_AND_PENANCE_STAGES = 1
export const PRIDE_AND_PENANCE_SHARE = 2
/** Wall of tranquility: of the times it should be affected, it is affected one in this many (decision 644). */
export const WALL_OF_TRANQUILITY_ONE_IN = 2

/** Magical house: what a hit behind the screen is divided by again in the round the screen is set, the screen then taking off two thirds where it takes off one (decisions 619 and 648). */
export const MAGICAL_HOUSE_DIVISOR = 2

/** Let's brawl: the points of accuracy its punch moves gain for each punch move used before in the row (decisions 651 and 653). */
export const LETS_BRAWL_POINTS = 1
/** Kata: the power its punch moves gain for each type new to the row (decisions 651 and 654). */
export const KATA_POWER = 5

const punches: readonly string[] = PUNCH_MOVES

/** Enraged: what a Brawler's base Attack gains with these moves. One rule for its sheet and for its fights. */
export function enragedAttack(moves: readonly string[]): number {
  return ENRAGED_ATTACK * moves.filter((move) => punches.includes(move)).length
}

/** The features a character of that level has, of its class's five: those reached, less the ones a "+" took the place of. */
export function featuresReached(features: ClassFeatures, level: number): FeatureId[] {
  const reached = features.filter((_, at) => level >= (FEATURE_LEVELS[at] ?? Infinity))
  const replaced = new Set(reached.map((feature) => REPLACES[feature]))
  return reached.filter((feature) => !replaced.has(feature))
}
