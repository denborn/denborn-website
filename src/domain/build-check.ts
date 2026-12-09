/**
 * Checks a Pokémon's build against a campaign's rules and the game data:
 * its species, gender, Ability, nature, training, moves and held item.
 * Characters and the enemies of an encounter are built under the same rules
 * (kickoff prompt: "enemies use the same budgets and move rules"), so both
 * are checked here.
 */
import type { DataPack, Gender } from '../data/types.ts'
import type { ClassId } from '../game-rules/classes.ts'
import type { StatSpread } from '../game-rules/stats.ts'
import { type TrainingProblem, checkTraining } from '../game-rules/training.ts'
import type { CampaignRules } from '../shared/schema/rules.ts'
import { movesOpenFor } from './open-moves.ts'
import { repeated } from './repeated.ts'
import { pokemonNow } from './pokemon-now.ts'

/** What a character and an enemy have in common. */
export interface Build {
  species: string
  /** The form of its species it is (decision 389): one for life, of looks only, or changed into. */
  form?: string | undefined
  gender: Gender
  level: number
  /** A character's class (decision 621), which opens moves to it and may add to what it places: an enemy has none (decision 624). */
  class?: ClassId | undefined
  nature?: string | undefined
  ability: string
  ivs: StatSpread
  evs: StatSpread
  moves: readonly { id: string; ppUps: number }[]
  /** The moves its Sketch copied, which are its own to choose (decision 386): a character's alone. */
  sketched?: readonly string[] | undefined
  heldItem?: string | undefined
}

export type BuildProblem =
  | { kind: 'unknown-species' }
  | { kind: 'gender' }
  | { kind: 'ability' }
  | { kind: 'nature-missing' }
  | { kind: 'nature-not-allowed' }
  | { kind: 'unknown-nature' }
  | { kind: 'training'; problem: TrainingProblem }
  | { kind: 'unknown-move'; move: string }
  | { kind: 'repeated-move'; move: string }
  | { kind: 'move-not-eligible'; move: string }
  | { kind: 'pp-ups-not-allowed'; move: string }
  | { kind: 'held-item' }
  | { kind: 'form' }

export function checkBuild(build: Build, rules: CampaignRules, pack: DataPack): BuildProblem[] {
  const problems: BuildProblem[] = []
  if (rules.natures === 'neutral') {
    if (build.nature !== undefined) problems.push({ kind: 'nature-not-allowed' })
  } else if (build.nature === undefined) problems.push({ kind: 'nature-missing' })
  else if (!(build.nature in pack.natures)) problems.push({ kind: 'unknown-nature' })

  for (const problem of checkTraining(build, build)) problems.push({ kind: 'training', problem })
  if (build.heldItem !== undefined && !pack.items[build.heldItem]?.holdable) problems.push({ kind: 'held-item' })

  // A form kept on a sheet is one of its species, for life or changed into (decision 389): never one an item, a move,
  // a fight or the gender gives, which are worked out.
  if (build.form !== undefined) {
    const form = pack.forms[build.form]
    if (!form || form.of !== build.species || !(form.kind === 'life' || form.kind === 'looks' || form.kind === 'change')) problems.push({ kind: 'form' })
  }

  // Everything below needs the species.
  const species = pokemonNow(pack, build)
  if (!species) return [...problems, { kind: 'unknown-species' }]
  if (!species.genders.includes(build.gender)) problems.push({ kind: 'gender' })
  if (!species.abilities.includes(build.ability)) problems.push({ kind: 'ability' })

  const eligible = new Set(movesOpenFor(species, build.level, rules, build))
  for (const move of repeated(build.moves.map((slot) => slot.id))) problems.push({ kind: 'repeated-move', move })
  for (const slot of build.moves) {
    const move = pack.moves[slot.id]
    if (!move) problems.push({ kind: 'unknown-move', move: slot.id })
    else {
      if (!eligible.has(slot.id)) problems.push({ kind: 'move-not-eligible', move: slot.id })
      if (move.fixedPp && slot.ppUps > 0) problems.push({ kind: 'pp-ups-not-allowed', move: slot.id })
    }
  }
  return problems
}
