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
import { type CreationProblem, checkCreation, maxHpOf } from '../../domain/character-check.ts'
import { classProblem, classesOpenFor, isOfferedByClasses } from '../../domain/class-choice.ts'
import { abilityAfterEvolving } from '../../domain/evolution.ts'
import { movesOpenFor } from '../../domain/open-moves.ts'
import { type PokemonNow, pokemonNow } from '../../domain/pokemon-now.ts'
import { speciesEntry } from '../../domain/species-entry.ts'
import { startingItems, suggestedHeld } from '../../domain/starting-items.ts'
import { ATTRIBUTE_CAP, type AttributeId, type AttributePoints, CREATION_MIN, attributeTally, splitAttributes } from '../../game-rules/attributes.ts'
import type { ClassId, Grown } from '../../game-rules/classes.ts'
import { expForLevel } from '../../game-rules/exp.ts'
import { MOVES_MAX } from '../../game-rules/moves.ts'
import { type NicknameProblem, checkNickname, tidyNickname } from '../../game-rules/nickname.ts'
import type { StatId, StatSpread } from '../../game-rules/stats.ts'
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
  /** Its class (decision 621), one the campaign has on that its Pokémon unlocks. None where the campaign has none on; an enemy never has one. */
  class?: ClassId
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
  /** Takes a class, which comes with the item it suggests held. */
  | { choose: 'class'; class: ClassId }
  | { choose: 'held'; item: string | undefined }

/** What a choice is judged against: the game data and the campaign's rules. */
export interface CreationContext {
  pack: DataPack
  rules: CampaignRules
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(value)))

/** The highest an attribute can go with the others as they are: 95, or less when the level's extra points run out. */
export function attributeCeiling(attributes: AttributePoints, attribute: AttributeId, grown: Grown): number {
  let value = ATTRIBUTE_CAP
  while (value > attributes[attribute] && attributeTally({ ...attributes, [attribute]: value }, grown).extraLeft < 0) value--
  return value
}

/** How far the Pokémon being made has come: the campaign's starting level, and the class taken so far. */
export function draftGrown(draft: Pick<CreationDraft, 'class'>, rules: Pick<CampaignRules, 'startingLevel'>): Grown {
  return { level: rules.startingLevel, class: draft.class }
}

/**
 * The Pokémon chosen, as it is (decision 409): a female of a species the
 * engine splits by gender is its female form. Before a sex is chosen, its
 * species.
 */
export function draftPokemon(draft: Pick<CreationDraft, 'species' | 'gender' | 'form'>, pack: DataPack): PokemonNow | undefined {
  return draft.species ? pokemonNow(pack, { species: draft.species, gender: draft.gender ?? 'N', form: draft.form }) : undefined
}

/** The moves the Pokémon may choose from, under the campaign's rules, at its starting level: its species', and those its class opens. */
export function movesOffered(draft: CreationDraft, { pack, rules }: CreationContext): string[] {
  const species = draftPokemon(draft, pack)
  return species ? movesOpenFor(species, rules.startingLevel, rules, draft).filter((move) => move in pack.moves) : []
}

/** The classes the Pokémon chosen may take: those the campaign has on that it unlocks. None before a Pokémon is chosen. */
export function classesOffered(draft: CreationDraft, { pack, rules }: CreationContext): ClassId[] {
  const pokemon = draftPokemon(draft, pack)
  return pokemon ? classesOpenFor(pokemon, rules) : []
}

/**
 * The draft once its Pokémon or its class is another: a class the Pokémon no longer opens is let go, an item held that
 * it would no longer receive goes back, and a move no longer offered is dropped. An enemy, made under rules with no
 * class on, keeps what it holds: its item is the game master's pick, not one it receives.
 */
function fitted(draft: CreationDraft, context: CreationContext): CreationDraft {
  const next: CreationDraft = { ...draft }
  if (next.class !== undefined && !classesOffered(next, context).includes(next.class)) delete next.class
  if (context.rules.classes.length > 0 && !startingItems(context.rules, next.class).some((stack) => stack.item === next.heldItem)) delete next.heldItem
  const offered = new Set(movesOffered(next, context))
  next.moves = next.moves.filter((move) => offered.has(move))
  return next
}

/** The draft after one choice. */
export function choose(draft: CreationDraft, choice: DraftChoice, context: CreationContext): CreationDraft {
  const { pack, rules } = context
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
      return fitted(next, context)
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
      return fitted(next, context)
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
      return fitted(next, context)
    }
    case 'nature':
      return { ...draft, nature: choice.nature }
    case 'ability':
      return { ...draft, ability: choice.ability }
    case 'attribute': {
      const value = clamp(choice.value, CREATION_MIN, attributeCeiling(draft.attributes, choice.attribute, draftGrown(draft, rules)))
      return { ...draft, attributes: { ...draft.attributes, [choice.attribute]: value } }
    }
    case 'tv':
      return { ...draft, ...withTv(draft, choice.stat, clamp(choice.value, 0, tvCeiling(draft, choice.stat, draftGrown(draft, rules)))) }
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
    case 'class': {
      // One the campaign has on that the Pokémon unlocks (decisions 611 and 625).
      if (choice.class === draft.class || !classesOffered(draft, context).includes(choice.class)) return draft
      // An item held that this class does not give goes back with the other class's, and so do the moves that one opened;
      // the class comes with the item it suggests held.
      const next = fitted({ ...draft, class: choice.class }, context)
      const suggested = suggestedHeld(choice.class)
      if (next.heldItem === undefined && suggested !== undefined && pack.items[suggested]?.holdable) next.heldItem = suggested
      return next
    }
    case 'held': {
      const next: CreationDraft = { ...draft }
      // Any item it receives that can be held (decision 580): one of its class's or of the campaign's objects.
      const received = startingItems(rules, draft.class)
      const holdable = choice.item !== undefined && pack.items[choice.item]?.holdable && received.some((stack) => stack.item === choice.item)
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

/** A Pokémon is playable when the campaign has its species and, with a class on, it can take one of them (decision 662). */
export function speciesProblem(draft: CreationDraft, { pack, rules }: CreationContext): SpeciesProblem | undefined {
  if (!draft.species) return 'none-chosen'
  return rules.species.includes(draft.species) && isOfferedByClasses(pack, rules, draft.species) ? undefined : 'not-playable'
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

/** The steps of creation, in the order the owner set (decisions 101, 302 and 621): its class second, where its item pack was chosen last. */
export const STEPS = ['species', 'class', 'identity', 'combat', 'training', 'moves', 'review'] as const
export type StepId = (typeof STEPS)[number]

/** Whether a step has what it needs for the player to go on. */
export function isStepDone(step: StepId, draft: CreationDraft, context: CreationContext): boolean {
  switch (step) {
    case 'species':
      return speciesProblem(draft, context) === undefined
    case 'class': {
      // A class taken where one is open to it (decision 662); where the campaign has none on, there is none to take.
      const pokemon = draftPokemon(draft, context.pack)
      if (!pokemon || classProblem(pokemon, draft.class, context.rules) !== undefined) return false
      // The item held is one it receives, and one a Pokémon can hold.
      const received = startingItems(context.rules, draft.class)
      return draft.heldItem === undefined || (context.pack.items[draft.heldItem]?.holdable === true && received.some((stack) => stack.item === draft.heldItem))
    }
    case 'identity': {
      // Its name and its sex (decision 302). Its roleplay points may wait (decision 307), but none beyond what its level gives.
      const { nickname, gender } = identityProblems(draft, context)
      return !nickname && !gender && attributeTally(draft.attributes, draftGrown(draft, context.rules)).extraLeft >= 0
    }
    case 'combat':
      // Its Ability (decisions 302 and 306).
      return !identityProblems(draft, context).ability
    case 'training':
      // Its nature (decision 306), and TV that may wait. A choice past the budget is never taken, but a draft may come from elsewhere.
      return !identityProblems(draft, context).nature && checkTraining(draft, draftGrown(draft, context.rules)).length === 0
    case 'moves': {
      // One at least (decision 293), six at most, each still offered: another species has other moves.
      const offered = movesOffered(draft, context)
      return draft.moves.length >= 1 && draft.moves.length <= MOVES_MAX && draft.moves.every((move) => offered.includes(move))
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
  if (!draft.species || !draft.gender || !draft.ability) return undefined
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
    ...(draft.class ? { class: draft.class } : {}),
    attributes: splitAttributes(draft.attributes),
    ivs: draft.ivs,
    evs: draft.evs,
    moves: draft.moves.map((move) => ({ id: move, ppUps: 0, pp: pack.moves[move]?.pp ?? 0 })),
    ...(draft.heldItem ? { heldItem: draft.heldItem } : {}),
    ...(draft.form ? { form: draft.form } : {}),
    bag: startingBag(startingItems(rules, draft.class), draft.heldItem),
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
