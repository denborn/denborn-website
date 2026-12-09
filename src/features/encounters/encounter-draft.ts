/**
 * An encounter as the game master is preparing it: its name, its enemies in
 * the order they stand, their Bag, and what is still missing before it can
 * be saved. Pure: the screens only show it and send changes.
 *
 * An enemy is built like a character (kickoff prompt), so its build is the
 * very draft a character's creation uses, under the campaign's rules read at
 * the enemy's own level and with every species of the game data.
 */
import { DEFAULT_SCENE } from '../../data/battle-scene.ts'
import type { DataPack } from '../../data/types.ts'
import { type EncounterProblem, type EnemyProblem, checkEncounter, checkEnemy } from '../../domain/encounter-check.ts'
import { type EnemyStart, startFields, startOf } from '../../domain/mega-and-gigantamax.ts'
import { tidyNickname } from '../../game-rules/nickname.ts'
import { LINE_MAX } from '../../game-rules/party.ts'
import type { Rank } from '../../game-rules/rewards.ts'
import { sameValue } from '../../shared/same-value.ts'
import type { CampaignDocument } from '../../shared/schema/campaign.ts'
import type { ItemStack } from '../../shared/schema/common.ts'
import type { BattleScene, Encounter, Enemy } from '../../shared/schema/encounter.ts'
import type { CampaignRules } from '../../shared/schema/rules.ts'
import { type CreationContext, type CreationDraft, type DraftChoice, choose, draftPokemon, emptyDraft, identityProblems, isStepDone } from '../creation/draft.ts'

export interface EnemyDraft {
  /** Tells it from the other enemies, from the moment it is added. */
  id: string
  level: number
  rank: Rank
  /** True for an enemy that agonizes like a character instead of fainting. */
  agony: boolean
  /** Its species, name, gender, nature, Ability, IVs, EVs, moves and held item, as a character being created has them. */
  build: CreationDraft
  /** The PP Ups its moves were given, by move: only moves it knows, and only those given some. */
  ppUps: Readonly<Record<string, number>>
  /** How it starts every fight (decisions 559 and 560); as it is when absent. */
  start?: EnemyStart | undefined
}

export interface EncounterDraft {
  name: string
  /** In the order they stand on their line. */
  enemies: readonly EnemyDraft[]
  bag: readonly ItemStack[]
  /** Where it is fought (decision 246): the grass by day until the game master picks. */
  scene: BattleScene
}

export const NEW_ENCOUNTER: EncounterDraft = { name: '', enemies: [], bag: [], scene: DEFAULT_SCENE }

/** An encounter not begun, in the place its campaign's pages show (decision 573): where the game master most likely means it. */
export function newEncounter(place: string): EncounterDraft {
  return { ...NEW_ENCOUNTER, scene: { ...NEW_ENCOUNTER.scene, background: place } }
}

/**
 * The rules an enemy is built under: the campaign's, at the enemy's own level, with every species of the game data to
 * choose from and no class to take (decision 624).
 */
export function enemyContext(rules: CampaignRules, pack: DataPack, level: number): CreationContext {
  return { pack, rules: { ...rules, startingLevel: level, species: Object.keys(pack.species), classes: [] } }
}

/** An enemy just added: at the level characters start at, a minion that faints, with everything else to choose. */
export function newEnemy(id: string, rules: CampaignRules): EnemyDraft {
  return { id, level: rules.startingLevel, rank: 'minion', agony: false, build: emptyDraft, ppUps: {} }
}

/**
 * An enemy with changes made to it. PP Ups stay with their move: those of a
 * move it no longer knows are lost (decision 3).
 */
export function changedEnemy(enemy: EnemyDraft, changes: Partial<EnemyDraft>): EnemyDraft {
  const next = { ...enemy, ...changes }
  return { ...next, ppUps: Object.fromEntries(Object.entries(next.ppUps).filter(([move, ups]) => ups > 0 && next.build.moves.includes(move))) }
}

/** The enemy a draft makes; nothing while its species, gender, Ability or moves are still to choose. */
export function enemyOf(draft: EnemyDraft, rules: CampaignRules): Enemy | undefined {
  const { build } = draft
  if (!build.species || !build.gender || !build.ability || build.moves.length === 0) return undefined
  const nickname = tidyNickname(build.nickname)
  return {
    id: draft.id,
    species: build.species,
    // Left empty, it goes by its species' name.
    ...(nickname ? { nickname } : {}),
    gender: build.gender,
    level: draft.level,
    ...(rules.natures === 'chosen' && build.nature ? { nature: build.nature } : {}),
    ability: build.ability,
    ivs: build.ivs,
    evs: build.evs,
    moves: build.moves.map((id) => ({ id, ppUps: draft.ppUps[id] ?? 0 })),
    ...(build.heldItem ? { heldItem: build.heldItem } : {}),
    ...(build.form ? { form: build.form } : {}),
    agony: draft.agony,
    ...startFields(draft.start),
    rank: draft.rank,
  }
}

/** A saved enemy, ready to be changed. */
export function draftOfEnemy(enemy: Enemy): EnemyDraft {
  const build: CreationDraft = {
    ...emptyDraft,
    species: enemy.species,
    nickname: enemy.nickname ?? '',
    gender: enemy.gender,
    ability: enemy.ability,
    ivs: enemy.ivs,
    evs: enemy.evs,
    moves: enemy.moves.map((slot) => slot.id),
    ...(enemy.nature ? { nature: enemy.nature } : {}),
    ...(enemy.heldItem ? { heldItem: enemy.heldItem } : {}),
    ...(enemy.form ? { form: enemy.form } : {}),
  }
  const ppUps = Object.fromEntries(enemy.moves.filter((slot) => slot.ppUps > 0).map((slot) => [slot.id, slot.ppUps]))
  const start = startOf(enemy)
  return { id: enemy.id, level: enemy.level, rank: enemy.rank, agony: enemy.agony, build, ppUps, ...(start ? { start } : {}) }
}

export function draftOfEncounter(encounter: Encounter): EncounterDraft {
  // An encounter saved before there were scenes is fought where a new one is.
  return { name: encounter.name, enemies: encounter.enemies.map(draftOfEnemy), bag: encounter.bag, scene: encounter.scene ?? DEFAULT_SCENE }
}

/** What an enemy still needs before it can stand in an encounter. */
export type EnemyGap = 'species' | 'gender' | 'nature' | 'ability' | 'moves'

export interface EnemyState {
  gaps: EnemyGap[]
  /** What its build breaks of the rules: points past a budget after its level was lowered, a move it can no longer know. */
  problems: EnemyProblem[]
}

export function enemyState(draft: EnemyDraft, rules: CampaignRules, pack: DataPack): EnemyState {
  const { build } = draft
  const gaps: EnemyGap[] = []
  if (!build.species) gaps.push('species')
  if (!build.gender) gaps.push('gender')
  if (rules.natures === 'chosen' && !build.nature) gaps.push('nature')
  if (!build.ability) gaps.push('ability')
  if (build.moves.length === 0) gaps.push('moves')
  const enemy = enemyOf(draft, rules)
  return { gaps, problems: enemy ? checkEnemy(enemy, rules, pack) : [] }
}

/** The encounter a draft makes; nothing while its name or an enemy is still to set. */
export function encounterOf(draft: EncounterDraft, id: string, rules: CampaignRules): Encounter | undefined {
  const name = draft.name.trim()
  const enemies = draft.enemies.flatMap((enemy) => enemyOf(enemy, rules) ?? [])
  if (name === '' || enemies.length === 0 || enemies.length !== draft.enemies.length || enemies.length > LINE_MAX) return undefined
  return { id, name, enemies, bag: draft.bag.map((stack) => ({ ...stack })), scene: { ...draft.scene } }
}

export interface EncounterState {
  /** What is still to set: the name, or at least one enemy. */
  gaps: ('name' | 'enemies')[]
  /** Each enemy's own state, in the order they stand. */
  enemies: EnemyState[]
  /** What the encounter as a whole breaks: its Bag, two enemies not told apart. */
  problems: EncounterProblem[]
  /** Nothing is missing and nothing is wrong: it can be saved. */
  ready: boolean
}

export function encounterState(draft: EncounterDraft, rules: CampaignRules, pack: DataPack): EncounterState {
  const gaps: EncounterState['gaps'] = []
  if (draft.name.trim() === '') gaps.push('name')
  if (draft.enemies.length === 0) gaps.push('enemies')
  const enemies = draft.enemies.map((enemy) => enemyState(enemy, rules, pack))
  const made = encounterOf(draft, 'not-saved-yet', rules)
  const problems = made ? checkEncounter(made, rules, pack) : []
  return { gaps, enemies, problems, ready: made !== undefined && problems.length === 0 }
}

/** The enemies with one moved a place along the line; unchanged when it is already at that end. */
export function moved(enemies: readonly EnemyDraft[], id: string, by: -1 | 1): EnemyDraft[] {
  const from = enemies.findIndex((enemy) => enemy.id === id)
  const to = from + by
  const line = [...enemies]
  const mover = line[from]
  const other = line[to]
  if (!mover || !other) return line
  line[from] = other
  line[to] = mover
  return line
}

/** Whether a draft holds changes a save would keep: against the encounter as kept, or against the one it began as. */
export function hasChanges(draft: EncounterDraft, kept: Encounter | undefined, begun: EncounterDraft = NEW_ENCOUNTER): boolean {
  return !sameValue({ ...draft, name: draft.name.trim() }, kept ? draftOfEncounter(kept) : begun)
}

/** The campaign with an encounter added, or put in the place of the one it had under that id. */
export function withEncounter(campaign: CampaignDocument, encounter: Encounter): CampaignDocument {
  const others = campaign.encounters.filter((kept) => kept.id !== encounter.id)
  const at = campaign.encounters.findIndex((kept) => kept.id === encounter.id)
  const encounters = at < 0 ? [...others, encounter] : [...others.slice(0, at), encounter, ...others.slice(at)]
  return { ...campaign, revision: campaign.revision + 1, encounters }
}

export function withoutEncounter(campaign: CampaignDocument, id: string): CampaignDocument {
  return { ...campaign, revision: campaign.revision + 1, encounters: campaign.encounters.filter((kept) => kept.id !== id) }
}

/** One change the game master makes to an encounter being prepared. */
export type EncounterAction =
  | { do: 'name'; name: string }
  | { do: 'scene'; scene: BattleScene }
  | { do: 'bag'; bag: readonly ItemStack[] }
  /** A new enemy at the end of the line, under the id given. */
  | { do: 'add'; id: string }
  | { do: 'remove'; id: string }
  | { do: 'move'; id: string; by: -1 | 1 }
  /** What only an enemy has: its level, its rank, what happens to it at 0 HP, how it starts, its PP Ups. */
  | { do: 'enemy'; id: string; changes: Partial<Omit<EnemyDraft, 'id' | 'build'>> }
  /** A choice of a character's creation, made for an enemy under the rules read at its own level. */
  | { do: 'build'; id: string; choice: DraftChoice }
  /** The one item an enemy holds (decision 132), or none: any item, not only what a character of the campaign receives. */
  | { do: 'hold'; id: string; item: string | undefined }

/**
 * The encounter after a change. Each change is made to the encounter as the one before left it: a screen that makes two at
 * once (a species, then its form) loses neither. One that names an enemy no longer on the line changes nothing.
 */
export function encounterAfter(draft: EncounterDraft, action: EncounterAction, rules: CampaignRules, pack: DataPack): EncounterDraft {
  const withEnemy = (id: string, change: (enemy: EnemyDraft) => EnemyDraft): EncounterDraft => ({ ...draft, enemies: draft.enemies.map((enemy) => (enemy.id === id ? change(enemy) : enemy)) })
  switch (action.do) {
    case 'name':
      return { ...draft, name: action.name }
    case 'scene':
      return { ...draft, scene: action.scene }
    case 'bag':
      return { ...draft, bag: action.bag }
    case 'add':
      return draft.enemies.length >= LINE_MAX ? draft : { ...draft, enemies: [...draft.enemies, newEnemy(action.id, rules)] }
    case 'remove':
      return { ...draft, enemies: draft.enemies.filter((enemy) => enemy.id !== action.id) }
    case 'move':
      return { ...draft, enemies: moved(draft.enemies, action.id, action.by) }
    case 'enemy':
      return withEnemy(action.id, (enemy) => changedEnemy(enemy, action.changes))
    case 'build':
      return withEnemy(action.id, (enemy) => changedEnemy(enemy, { build: choose(enemy.build, action.choice, enemyContext(rules, pack, enemy.level)) }))
    case 'hold':
      return withEnemy(action.id, (enemy) => {
        const build: CreationDraft = { ...enemy.build }
        if (action.item === undefined) delete build.heldItem
        else build.heldItem = action.item
        return changedEnemy(enemy, { build })
      })
  }
}

/** The steps an enemy is made through (decision 582): those of a character's creation, then what only an enemy has in a fight. */
export const ENEMY_STEPS = ['species', 'identity', 'combat', 'training', 'moves', 'fight'] as const
export type EnemyStep = (typeof ENEMY_STEPS)[number]

export interface EnemyStepState {
  /** It has what the step gives it, and nothing of it breaks a rule. */
  done: boolean
  /** It can be gone to. */
  open: boolean
}

/**
 * Where an enemy's making stands, step by step. Its species comes first: nothing else can be set before it is chosen.
 * After that every step is open, in any order: an enemy is changed more often than it is made.
 */
export function enemyStepStates(enemy: EnemyDraft, rules: CampaignRules, pack: DataPack): Record<EnemyStep, EnemyStepState> {
  const { build } = enemy
  const context = enemyContext(rules, pack, enemy.level)
  const chosen = draftPokemon(build, pack) !== undefined
  const identity = identityProblems(build, context)
  const { problems } = enemyState(enemy, rules, pack)
  const wrong = (...kinds: EnemyProblem['kind'][]): boolean => problems.some((problem) => kinds.includes(problem.kind))
  const done: Record<EnemyStep, boolean> = {
    species: chosen,
    // Its gender. A name is its own to have or not; one that was typed must be one a Pokémon can have.
    identity: !identity.gender && (build.nickname.trim() === '' || !identity.nickname),
    combat: isStepDone('combat', build, context),
    training: isStepDone('training', build, context),
    // Its moves, and the PP Ups they were given.
    moves: isStepDone('moves', build, context) && !wrong('pp-ups-not-allowed'),
    // What it holds and how it starts; its rank and what happens to it at 0 HP always have a value.
    fight: !wrong('held-item', 'starts-as'),
  }
  const state = (step: EnemyStep): EnemyStepState => ({ done: chosen && done[step], open: step === 'species' || chosen })
  return { species: state('species'), identity: state('identity'), combat: state('combat'), training: state('training'), moves: state('moves'), fight: state('fight') }
}
