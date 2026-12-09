/**
 * A character being created: what the player has chosen so far, what each
 * step still needs, and the character it becomes. Pure: the screens only show
 * it and send choices.
 *
 * A choice that cannot be is not taken: a stat cannot be raised past the
 * level's TV, a seventh move cannot be added. What can only be judged on the
 * whole (at least one move) is told by the step's
 * check. `checkCreation` has the last word on the finished character.
 */
import type { DataPack, Gender } from '../../data/types.ts'
import { movesOpenFor } from '../../domain/campaign-moves.ts'
import { type CreationProblem, checkCreation, maxHpOf } from '../../domain/character-check.ts'
import { abilityAfterEvolving } from '../../domain/evolution.ts'
import { type PackId, packOffered, startingItems } from '../../domain/item-packs.ts'
import { type PokemonNow, pokemonNow } from '../../domain/pokemon-now.ts'
import { speciesEntry } from '../../domain/species-entry.ts'
import { ATTRIBUTE_CAP, type AttributeId, type AttributePoints, CREATION_MIN, attributeTally, splitAttributes } from '../../game-rules/attributes.ts'
import { expForLevel } from '../../game-rules/exp.ts'
import { MOVES_MAX } from '../../game-rules/moves.ts'
import { type NicknameProblem, checkNickname, tidyNickname } from '../../game-rules/nickname.ts'
import type { StatId, StatSpread } from '../../game-rules/stats.ts'
import { ROLES, type RoleId, rolePreset } from '../../game-rules/roles.ts'
import { checkTraining, tvCeiling, withTv } from '../../game-rules/training.ts'
import type { Invitation } from '../../shared/codec/codes.ts'
import { CHARACTER_SCHEMA_VERSION, type CharacterDocument } from '../../shared/schema/character.ts'
import type { ItemStack } from '../../shared/schema/common.ts'
import type { CampaignRules } from '../../shared/schema/rules.ts'

export { MOVES_MAX }

export interface CreationDraft {
  species?: string
  /** The form of its species it is (decision 389): one for life, or one that can be changed (decision 395). None for its species' own. */
  form?: string
  /** As typed; tidied when checked and when the character is made. */
  nickname: string
  gender?: Gender
  nature?: string
  ability?: string
  /** The six roleplay attributes as the player sees them: one number each. */
  attributes: AttributePoints
  /** Its TV, as the IVs and EVs it is kept as. */
  ivs: StatSpread
  evs: StatSpread
  /** In the order chosen. */
  moves: string[]
  /** Which of the item packs offered: a role's. None where the campaign has no role on. */
  pack?: PackId
  heldItem?: string
}

const NO_POINTS: StatSpread = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }

/** Nothing chosen yet. The attributes start at their least, 5 each (decision 302): the player places the rest as they please. */
export const emptyDraft: CreationDraft = {
  nickname: '',
  attributes: { strength: CREATION_MIN, dexterity: CREATION_MIN, endurance: CREATION_MIN, perception: CREATION_MIN, charisma: CREATION_MIN, intelligence: CREATION_MIN },
  ivs: NO_POINTS,
  evs: NO_POINTS,
  moves: [],
}

export type DraftChoice =
  | { choose: 'species'; species: string }
  | { choose: 'nickname'; nickname: string }
  | { choose: 'gender'; gender: Gender }
  /** The form of its species it is (decision 389), or its species' own. */
  | { choose: 'form'; form: string | undefined }
  | { choose: 'nature'; nature: string }
  | { choose: 'ability'; ability: string }
  | { choose: 'attribute'; attribute: AttributeId; value: number }
  | { choose: 'tv'; stat: StatId; value: number }
  /** Adds the move, or takes it back out. */
  | { choose: 'move'; move: string }
  /** Puts a move in one of the six places, in the place of the one there; with no move, empties the place. */
  | { choose: 'slot'; slot: number; move: string | undefined }
  /** Puts a role's moves in the first places free (decision 310); those already in place stay where they are. */
  | { choose: 'role'; role: RoleId }
  /** Takes a pack, which comes with the item its role suggests held. */
  | { choose: 'pack'; pack: PackId }
  | { choose: 'held'; item: string | undefined }

/** What a choice is judged against: the game data and the campaign's rules. */
export interface CreationContext {
  pack: DataPack
  rules: CampaignRules
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(value)))

/** The highest an attribute can go with the others as they are: 95, or less when the level's extra points run out. */
export function attributeCeiling(attributes: AttributePoints, attribute: AttributeId, level: number): number {
  let value = ATTRIBUTE_CAP
  while (value > attributes[attribute] && attributeTally({ ...attributes, [attribute]: value }, level).extraLeft < 0) value--
  return value
}

/**
 * The Pokémon chosen, as it is (decision 409): a female of a species the
 * engine splits by gender is its female form. Before a sex is chosen, its
 * species.
 */
export function draftPokemon(draft: Pick<CreationDraft, 'species' | 'gender' | 'form'>, pack: DataPack): PokemonNow | undefined {
  return draft.species ? pokemonNow(pack, { species: draft.species, gender: draft.gender ?? 'N', form: draft.form }) : undefined
}

/** The moves the Pokémon may choose from, under the campaign's rules, at its starting level. */
export function movesOffered(draft: CreationDraft, { pack, rules }: CreationContext): string[] {
  const species = draftPokemon(draft, pack)
  return species ? movesOpenFor(species, rules.startingLevel, rules, pack).filter((move) => move in pack.moves) : []
}

/** What a role would put in place for the Pokémon chosen: its moves, those not in place yet, and whether they fit in the places free. */
export interface RolePick {
  moves: string[]
  missing: string[]
  fits: boolean
}

export function rolePick(draft: CreationDraft, role: RoleId, context: CreationContext): RolePick {
  const species = draftPokemon(draft, context.pack)
  const moves = species && context.rules.roles.includes(role) ? rolePreset(ROLES[role], species.types[0] ?? '') : []
  const missing = moves.filter((move) => !draft.moves.includes(move))
  const offered = movesOffered(draft, context)
  return { moves, missing, fits: draft.moves.length + missing.length <= MOVES_MAX && missing.every((move) => offered.includes(move)) }
}

/**
 * The role whose moves are all in place, the one placed first when several
 * are: the item pack the Items step opens on. Nothing when there is none.
 */
export function roleInPlace(draft: CreationDraft, context: CreationContext): RoleId | undefined {
  const placed = context.rules.roles.flatMap((role) => {
    const { moves, missing } = rolePick(draft, role, context)
    return moves.length > 0 && missing.length === 0 ? [{ role, at: Math.min(...moves.map((move) => draft.moves.indexOf(move))) }] : []
  })
  return placed.sort((a, b) => a.at - b.at)[0]?.role
}

/** The draft after one choice. */
export function choose(draft: CreationDraft, choice: DraftChoice, context: CreationContext): CreationDraft {
  const { pack, rules } = context
  const level = rules.startingLevel
  switch (choice.choose) {
    case 'species': {
      const species = speciesEntry(pack, choice.species)
      if (!species || species.id === draft.species) return draft
      // Another species has other moves to choose from: those start over. The rest is kept where it still fits.
      const next: CreationDraft = { ...draft, species: species.id, moves: [] }
      // A form is a form of one species.
      delete next.form
      // A species of one gender, or of none, leaves nothing to choose.
      const onlyGender = species.genders.length === 1 ? species.genders[0] : undefined
      const gender = onlyGender ?? (draft.gender && species.genders.includes(draft.gender) ? draft.gender : undefined)
      if (gender) next.gender = gender
      else delete next.gender
      // The Ability chosen before, where the Pokémon can have it; else its first (decision 304).
      const abilities = draftPokemon(next, pack)?.abilities ?? []
      const ability = draft.ability && abilities.includes(draft.ability) ? draft.ability : abilities[0]
      if (ability) next.ability = ability
      else delete next.ability
      return next
    }
    case 'nickname':
      return { ...draft, nickname: choice.nickname }
    case 'gender': {
      // A female of a species the engine splits by gender is another Pokémon (decision 409): its Ability keeps its place,
      // and a move it can no longer have is dropped.
      const next: CreationDraft = { ...draft, gender: choice.gender }
      const before = draftPokemon(draft, pack)
      const after = draftPokemon(next, pack)
      if (before && after && draft.ability) next.ability = abilityAfterEvolving(draft.ability, before, after)
      const offered = new Set(movesOffered(next, context))
      next.moves = draft.moves.filter((move) => offered.has(move))
      return next
    }
    case 'form': {
      // Another form is another Pokémon (decision 389): its Ability keeps its place (decision 431), its genders apply as a
      // species' do, and a move it can no longer have is dropped. A form its species cannot keep is not taken.
      const next: CreationDraft = { ...draft }
      if (choice.form === undefined) delete next.form
      else next.form = choice.form
      const before = draftPokemon(draft, pack)
      const after = draftPokemon(next, pack)
      if (!after || after.form !== choice.form) return draft
      if (before && draft.ability) next.ability = abilityAfterEvolving(draft.ability, before, after)
      const onlyGender = after.genders.length === 1 ? after.genders[0] : undefined
      if (onlyGender) next.gender = onlyGender
      else if (next.gender !== undefined && !after.genders.includes(next.gender)) delete next.gender
      const offered = new Set(movesOffered(next, context))
      next.moves = draft.moves.filter((move) => offered.has(move))
      return next
    }
    case 'nature':
      return { ...draft, nature: choice.nature }
    case 'ability':
      return { ...draft, ability: choice.ability }
    case 'attribute': {
      const value = clamp(choice.value, CREATION_MIN, attributeCeiling(draft.attributes, choice.attribute, level))
      return { ...draft, attributes: { ...draft.attributes, [choice.attribute]: value } }
    }
    case 'tv':
      return { ...draft, ...withTv(draft, choice.stat, clamp(choice.value, 0, tvCeiling(draft, choice.stat, level))) }
    case 'move': {
      if (draft.moves.includes(choice.move)) return { ...draft, moves: draft.moves.filter((move) => move !== choice.move) }
      if (draft.moves.length >= MOVES_MAX || !movesOffered(draft, context).includes(choice.move)) return draft
      return { ...draft, moves: [...draft.moves, choice.move] }
    }
    case 'slot': {
      const known = draft.moves[choice.slot]
      if (choice.move === undefined) return known === undefined ? draft : { ...draft, moves: draft.moves.filter((move) => move !== known) }
      // A move is known once: one that has a place already is not given another.
      if (draft.moves.includes(choice.move) || !movesOffered(draft, context).includes(choice.move)) return draft
      if (known !== undefined) return { ...draft, moves: draft.moves.map((move) => (move === known ? (choice.move ?? move) : move)) }
      // The places fill from the first: a move put in a place further on takes the first one free.
      return draft.moves.length >= MOVES_MAX ? draft : { ...draft, moves: [...draft.moves, choice.move] }
    }
    case 'role': {
      const { missing, fits } = rolePick(draft, choice.role, context)
      return missing.length === 0 || !fits ? draft : { ...draft, moves: [...draft.moves, ...missing] }
    }
    case 'pack': {
      const offered = packOffered(rules, choice.pack)
      if (!offered || choice.pack === draft.pack) return draft
      const next: CreationDraft = { ...draft, pack: choice.pack }
      // An item held that this pack does not give goes back with the other; the pack comes with the item its role suggests held.
      if (!offered.items.some((stack) => stack.item === draft.heldItem)) delete next.heldItem
      if (next.heldItem === undefined && pack.items[offered.held]?.holdable) next.heldItem = offered.held
      return next
    }
    case 'held': {
      const next: CreationDraft = { ...draft }
      // Any item it receives that can be held (decision 580): one of its role's pack or of the campaign's objects.
      const received = startingItems(rules, draft.pack)
      const holdable = choice.item !== undefined && pack.items[choice.item]?.holdable && received?.some((stack) => stack.item === choice.item)
      if (holdable && choice.item !== undefined) next.heldItem = choice.item
      else delete next.heldItem
      return next
    }
  }
}

// ---------------------------------------------------------------------------
// What each step still needs
// ---------------------------------------------------------------------------

export type SpeciesProblem = 'none-chosen' | 'not-playable'

export function speciesProblem(draft: CreationDraft, rules: CampaignRules): SpeciesProblem | undefined {
  if (!draft.species) return 'none-chosen'
  return rules.species.includes(draft.species) ? undefined : 'not-playable'
}

export interface IdentityProblems {
  nickname?: NicknameProblem
  gender?: true
  nature?: true
  ability?: true
}

/** What is still needed to say who the Pokémon is: its name and sex, its nature and Ability. An empty object means nothing is. Creation asks for them over two steps, an enemy's editor on one. */
export function identityProblems(draft: CreationDraft, { pack, rules }: CreationContext): IdentityProblems {
  const problems: IdentityProblems = {}
  const species = draftPokemon(draft, pack)
  const nickname = checkNickname(tidyNickname(draft.nickname))
  if (nickname) problems.nickname = nickname
  if (!draft.gender || !species?.genders.includes(draft.gender)) problems.gender = true
  // Where every Pokémon is neutral there is no nature to choose.
  if (rules.natures === 'chosen' && !(draft.nature && draft.nature in pack.natures)) problems.nature = true
  if (!draft.ability || !species?.abilities.includes(draft.ability)) problems.ability = true
  return problems
}

/** The steps of creation, in the order the owner set (decisions 101 and 302). */
export const STEPS = ['species', 'identity', 'combat', 'training', 'moves', 'items', 'review'] as const
export type StepId = (typeof STEPS)[number]

/** Whether a step has what it needs for the player to go on. */
export function isStepDone(step: StepId, draft: CreationDraft, context: CreationContext): boolean {
  switch (step) {
    case 'species':
      return speciesProblem(draft, context.rules) === undefined
    case 'identity': {
      // Its name and its sex (decision 302). Its roleplay points may wait (decision 307), but none beyond what its level gives.
      const { nickname, gender } = identityProblems(draft, context)
      return !nickname && !gender && attributeTally(draft.attributes, context.rules.startingLevel).extraLeft >= 0
    }
    case 'combat':
      // Its Ability (decisions 302 and 306).
      return !identityProblems(draft, context).ability
    case 'training':
      // Its nature (decision 306), and TV that may wait. A choice past the budget is never taken, but a draft may come from elsewhere.
      return !identityProblems(draft, context).nature && checkTraining(draft, context.rules.startingLevel).length === 0
    case 'moves': {
      // One at least (decision 293), six at most, each still offered: another species has other moves.
      const offered = movesOffered(draft, context)
      return draft.moves.length >= 1 && draft.moves.length <= MOVES_MAX && draft.moves.every((move) => offered.includes(move))
    }
    case 'items': {
      // A pack taken where packs are offered; where none is, there is nothing to take.
      const received = startingItems(context.rules, draft.pack)
      if (!received) return false
      // The item held is one it receives, and one a Pokémon can hold.
      return draft.heldItem === undefined || (context.pack.items[draft.heldItem]?.holdable === true && received.some((stack) => stack.item === draft.heldItem))
    }
    case 'review':
      return true
  }
}

// ---------------------------------------------------------------------------
// The character it becomes
// ---------------------------------------------------------------------------

/** What is left in the Bag of what a character receives once one of those items is held: the held item is one taken out of it. */
export function startingBag(items: readonly ItemStack[], heldItem: string | undefined): ItemStack[] {
  return items.map((stack) => (stack.item === heldItem ? { ...stack, quantity: stack.quantity - 1 } : stack)).filter((stack) => stack.quantity > 0)
}

/**
 * The character a finished draft makes: at the campaign's starting level and
 * money, with full HP and PP, what it receives in its bag and one item of it
 * held if it chose so. Nothing when the draft is not finished.
 */
export function toCharacter(draft: CreationDraft, invitation: Invitation, pack: DataPack, id: string): CharacterDocument | undefined {
  const rules = invitation.rules
  const context = { pack, rules }
  if (!STEPS.every((step) => isStepDone(step, draft, context))) return undefined
  const received = startingItems(rules, draft.pack)
  if (!draft.species || !draft.gender || !draft.ability || !received) return undefined
  const level = rules.startingLevel
  const character: CharacterDocument = {
    kind: 'denborn.character',
    schemaVersion: CHARACTER_SCHEMA_VERSION,
    id,
    revision: 0,
    dataPackVersion: pack.version,
    campaign: { id: invitation.campaign.id, name: invitation.campaign.name, rulesVersion: rules.version },
    species: draft.species,
    nickname: tidyNickname(draft.nickname),
    gender: draft.gender,
    level,
    exp: expForLevel(level),
    ...(rules.natures === 'chosen' && draft.nature ? { nature: draft.nature } : {}),
    ability: draft.ability,
    attributes: splitAttributes(draft.attributes),
    ivs: draft.ivs,
    evs: draft.evs,
    moves: draft.moves.map((move) => ({ id: move, ppUps: 0, pp: pack.moves[move]?.pp ?? 0 })),
    ...(draft.heldItem ? { heldItem: draft.heldItem } : {}),
    ...(draft.form ? { form: draft.form } : {}),
    bag: startingBag(received, draft.heldItem),
    money: rules.startingMoney,
    hp: 0,
    condition: { state: 'standing' },
  }
  return { ...character, hp: maxHpOf(character, pack) ?? 0 }
}

/** Everything the rules still find wrong with the character a draft makes; an empty list when it is ready to be made. */
export function creationProblems(draft: CreationDraft, invitation: Invitation, pack: DataPack): CreationProblem[] | undefined {
  const character = toCharacter(draft, invitation, pack, 'not-made-yet')
  return character ? checkCreation(character, invitation.rules, pack) : undefined
}
