/**
 * What the top screen of creation shows (decision 288): the character as far
 * as it is made. Only what the player has chosen is there; the rest is not
 * known yet, and the screen says so. The sheet shows the same screen, of a
 * character made, with its HP and its condition. Pure: the screen draws what
 * this gives.
 */
import type { DataPack, Gender, NatureData, SpeciesData } from '../../data/types.ts'
import { classProblem } from '../../domain/class-choice.ts'
import { type EnemyStart, gigantamaxFormOf } from '../../domain/mega-and-gigantamax.ts'
import { abilityNow, pokemonNow } from '../../domain/pokemon-now.ts'
import type { SheetNumbers } from '../../domain/sheet.ts'
import type { AttributePoints } from '../../game-rules/attributes.ts'
import { expForLevel } from '../../game-rules/exp.ts'
import { type ClassId, baseStatsWith } from '../../game-rules/classes.ts'
import type { Rank } from '../../game-rules/rewards.ts'
import { type NatureEffect, STAT_IDS, type StatSpread, computeStats } from '../../game-rules/stats.ts'
import { tvOf } from '../../game-rules/training.ts'
import type { Invitation } from '../../shared/codec/codes.ts'
import type { CharacterDocument } from '../../shared/schema/character.ts'
import { STEPS, draftGrown, draftPokemon } from './draft.ts'
import type { Flow } from './flow.ts'

/** The top of the profile graph's scale: the highest base stat the games have. */
export const PROFILE_TOP = 255

export interface Recap {
  /** The campaign's name. */
  campaign: string | undefined
  /** The level characters of the campaign start at, and the EXP that goes with it. */
  level: number | undefined
  exp: number | undefined
  species: SpeciesData | undefined
  /** Its name, as typed; its species' name is shown until it has one. */
  nickname: string
  gender: Gender | undefined
  ability: string | undefined
  /** Nothing where the campaign makes every Pokémon neutral, or none is chosen yet. */
  nature: NatureData | undefined
  /** The campaign makes every Pokémon neutral: there is no nature to wait for. */
  neutral: boolean
  /** Its class (decision 621), once it has taken one. */
  class?: ClassId | undefined
  /** Once what it starts with is known: the item it holds of it, if any. */
  held: { item: string | undefined } | undefined
  /** The six roleplay attributes, once the player has been to their step. */
  attributes: AttributePoints | undefined
  /** With a species: its base stats, what TV and its nature make of them on the same scale, and its stats at its level. */
  profile: { base: StatSpread; trained: StatSpread; stats: StatSpread } | undefined
  /** A character made: its HP now and at most, its status, and whether it stands, is downed or is dead. Nothing during creation. */
  vitals?: Vitals | undefined
  /** It has the G-Max Factor (decision 563): the G-Max Move its Gigantamax form gives it. */
  gigantamax?: string | undefined
  /**
   * It is an enemy being made (decision 582): what only an enemy has, shown where a character has its EXP and its
   * roleplay attributes. Its rank, how it starts every fight, and whether at 0 HP it agonizes as a character does.
   */
  enemy?: { rank: Rank; start: EnemyStart | undefined; agony: boolean } | undefined
}

export interface Vitals {
  hp: number
  maxHp: number
  status: CharacterDocument['status']
  condition: CharacterDocument['condition']
}

/**
 * What TV and a nature make of base stats, as base stats: the profile graph's
 * second shape. A TV is worth half a point of a base stat in the games'
 * formula (twice the base stat, plus the IVs, plus a quarter of the EVs), and
 * a nature a tenth of the stat. No further than the top of the scale.
 */
export function trainedProfile(baseStats: StatSpread, tv: StatSpread, nature: NatureEffect = {}): StatSpread {
  const trained = { ...baseStats }
  for (const stat of STAT_IDS) {
    const raised = nature.plus === stat && nature.minus !== stat
    const lowered = nature.minus === stat && nature.plus !== stat
    trained[stat] = Math.min(PROFILE_TOP, (baseStats[stat] + tv[stat] / 2) * (raised ? 1.1 : lowered ? 0.9 : 1))
  }
  return trained
}

export function recapOf(flow: Flow, invitation: Invitation | undefined, pack: DataPack): Recap {
  const { draft } = flow
  const rules = invitation?.rules
  const level = rules?.startingLevel
  const species = rules ? draftPokemon(draft, pack) : undefined
  const nature = rules?.natures === 'chosen' && draft.nature ? pack.natures[draft.nature] : undefined
  const been = (step: (typeof STEPS)[number]): boolean => STEPS.indexOf(flow.reached) >= STEPS.indexOf(step)
  // What it starts with is known once its class is taken; where it has none to take, once the player has been to that step.
  const classSettled = rules !== undefined && species !== undefined && been('class') && classProblem(species, draft.class, rules) === undefined
  // What Enraged adds to a Brawler's Attack shows as soon as its punch moves are chosen (decision 653).
  const baseStats = species && rules ? baseStatsWith(species.baseStats, draftGrown(draft, rules), draft.moves) : undefined
  return {
    campaign: invitation?.campaign.name,
    level,
    exp: level === undefined ? undefined : expForLevel(level),
    species,
    nickname: draft.nickname,
    gender: species ? draft.gender : undefined,
    ability: species ? draft.ability : undefined,
    nature,
    neutral: rules?.natures === 'neutral',
    class: species ? draft.class : undefined,
    held: classSettled ? { item: draft.heldItem } : undefined,
    attributes: rules && been('identity') ? draft.attributes : undefined,
    profile:
      species && baseStats && level !== undefined
        ? {
            base: baseStats,
            trained: trainedProfile(baseStats, tvOf(draft), nature ?? {}),
            stats: computeStats({ baseStats, fixedHp: species.maxHp, ivs: draft.ivs, evs: draft.evs, level, nature: nature ?? {} }),
          }
        : undefined,
  }
}

/** The top screen of a character's sheet: everything is known, its HP and condition with it. */
export function recapOfCharacter(character: CharacterDocument, numbers: SheetNumbers, pack: DataPack): Recap {
  const species = pokemonNow(pack, character)
  const nature = character.nature === undefined ? undefined : pack.natures[character.nature]
  const known = character.moves.map((slot) => slot.id)
  const baseStats = species && baseStatsWith(species.baseStats, character, known)
  return {
    campaign: character.campaign.name,
    level: character.level,
    exp: character.exp,
    species,
    nickname: character.nickname,
    gender: character.gender,
    // What it has now: its own, at its place in a form an item or a move gives (decision 431).
    ability: abilityNow(pack, character),
    nature,
    neutral: character.nature === undefined,
    class: character.class,
    held: { item: character.heldItem },
    attributes: numbers.attributes,
    profile: baseStats ? { base: baseStats, trained: trainedProfile(baseStats, numbers.tv, nature ?? {}), stats: numbers.stats } : undefined,
    vitals: { hp: character.hp, maxHp: numbers.stats.hp, status: character.status, condition: character.condition },
    gigantamax: character.gigantamaxFactor && species ? gigantamaxFormOf(pack, species.engineSpecies)?.move : undefined,
  }
}
