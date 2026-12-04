/**
 * A form changed outside a fight (decisions 389, 391, 393, 422, 431, 434 and
 * 435): Rotom into Wash Rotom and back, Kyurem fused beside the Zekrom of its
 * party. Whether the campaign lets forms change freely or the game master
 * offered this one, and whether a fight is on, are the session's to say; this
 * says what can be changed into, and what the change does.
 */
import type { ChangeFormData, DataPack } from '../data/types.ts'
import type { CharacterDocument, MoveSlot } from '../shared/schema/character.ts'
import type { CampaignRules } from '../shared/schema/rules.ts'
import { movesOpenFor } from './campaign-moves.ts'
import { type Changed, revised } from './changed.ts'
import { maxHpOf } from './character-check.ts'
import { type PokemonHolder, abilityAtPlace, pokemonNow } from './pokemon-now.ts'
import { MOVES_MAX } from './rest.ts'

export interface FormChangeContext {
  /** The others of the session's party: a fusion asks for its partner among them (decision 393). */
  teammates: readonly PokemonHolder[]
  /** The campaign's rules: they say which moves the Pokémon may know as it becomes. */
  rules: CampaignRules
}

/** A form the Pokémon may be changed into, or back into the Pokémon it is changed from (`undefined`: its species' own). */
export interface FormChangeOffer {
  form: string | undefined
  /** A fusion's partners, while none of them is in the party (decision 393): it cannot be changed into until one is. */
  partnersMissing?: string[]
}

/** The form it is changed from now, if it is in one, and the Pokémon its changes are changed from: its species, or a form for life (Cosplay Pikachu). */
function changesOf(pack: DataPack, character: CharacterDocument): { now: ChangeFormData | undefined; base: string } | undefined {
  const pokemon = pokemonNow(pack, { species: character.species, gender: character.gender, form: character.form })
  if (!pokemon) return undefined
  const kept = pokemon.form === undefined ? undefined : pack.forms[pokemon.form]
  const now = kept?.kind === 'change' ? kept : undefined
  return { now, base: now ? now.from : (pokemon.form ?? character.species) }
}

/** The form a sheet keeps for a Pokémon changed from `base`: none for its species' own. */
const formOfBase = (character: CharacterDocument, base: string): string | undefined => (base === character.species ? undefined : base)

/**
 * The forms the character may be changed into now: the others changed from the same Pokémon, and that Pokémon itself
 * while it is in one of them. A fused form says which partner it lacks (decision 393); once fused it stays so whoever
 * leaves (decision 435). Nothing for a dead character.
 */
export function formChangeOffers(character: CharacterDocument, pack: DataPack, context: Pick<FormChangeContext, 'teammates'>): FormChangeOffer[] {
  if (character.condition.state === 'dead') return []
  const changes = changesOf(pack, character)
  if (!changes) return []
  const into = Object.values(pack.forms).flatMap((form): FormChangeOffer[] => {
    if (form.kind !== 'change' || form.of !== character.species || form.from !== changes.base || form.id === changes.now?.id) return []
    const partnered = form.partners === undefined || form.partners.some((partner) => context.teammates.some((teammate) => teammate.species === partner))
    return [partnered ? { form: form.id } : { form: form.id, partnersMissing: form.partners ?? [] }]
  })
  return changes.now ? [{ form: formOfBase(character, changes.base) }, ...into] : into
}

/** What a change does to the moves it knows (decision 391): those it cannot know as it becomes are forgotten at once, and those the change teaches are offered. */
export interface MovesOnChange {
  forgotten: string[]
  offered: string[]
}

/** The character as `to` makes it, before its moves are seen to. */
function becoming(character: CharacterDocument, to: string | undefined): CharacterDocument {
  const next: CharacterDocument = { ...character }
  if (to === undefined) delete next.form
  else next.form = to
  return next
}

/** What changing into `to` would do to the character's moves; nothing when it cannot be changed into it. */
export function movesOnChange(character: CharacterDocument, to: string | undefined, pack: DataPack, rules: CampaignRules): MovesOnChange | undefined {
  const changes = changesOf(pack, character)
  const after = pokemonNow(pack, becoming(character, to))
  if (!changes || !after) return undefined
  // What the change teaches: into a form, its own moves (decision 434); back, what going back teaches (Rotom's Thunder Shock).
  const form = to === undefined ? undefined : pack.forms[to]
  const teaches = form?.kind === 'change' ? form.taught : (changes.now?.taughtBack ?? [])
  const open = new Set(movesOpenFor(after, character.level, rules, pack, character.sketched))
  const forgotten = character.moves.filter((slot) => !open.has(slot.id)).map((slot) => slot.id)
  const knows = new Set(character.moves.map((slot) => slot.id).filter((id) => !forgotten.includes(id)))
  return { forgotten, offered: teaches.filter((move) => !knows.has(move) && move in pack.moves) }
}

/** A move the change teaches, taken: into a free place, or in the place of a move it keeps, which the player picks (decision 391). */
export interface MoveTaken {
  move: string
  replacing?: string | undefined
}

/** The form changed into, and which of the moves the change teaches are taken (Black Kyurem is taught two); none need be. */
export interface FormChoice {
  to: string | undefined
  learn?: readonly MoveTaken[] | undefined
}

export type FormChangeProblem = 'dead' | 'no-such-form' | 'partner-missing' | 'move-not-offered' | 'no-such-place' | 'no-move-left'

/**
 * The character changed into `to`: its form, its Ability at the same place in the new form's list (decision 431), its HP
 * the new maximum less the damage it had taken, never below 1 for one standing (decision 422), the moves it cannot know
 * forgotten and those it takes of the moves the change teaches learned, with their full PP and no PP Up (decision 391).
 * Each is taken once, a move it keeps is replaced once, and free places fill in the order taken.
 * Nothing else of its moves changes. It is refused where it would be left with no move.
 */
export function formChanged(character: CharacterDocument, choice: FormChoice, pack: DataPack, context: FormChangeContext): Changed<FormChangeProblem> {
  if (character.condition.state === 'dead') return { ok: false, problem: 'dead' }
  const offer = formChangeOffers(character, pack, context).find((one) => one.form === choice.to)
  if (!offer) return { ok: false, problem: 'no-such-form' }
  if (offer.partnersMissing) return { ok: false, problem: 'partner-missing' }
  const before = pokemonNow(pack, character)
  const next = becoming(character, choice.to)
  const after = pokemonNow(pack, next)
  const moves = movesOnChange(character, choice.to, pack, context.rules)
  if (!before || !after || !moves) return { ok: false, problem: 'no-such-form' }

  const kept: MoveSlot[] = character.moves.filter((slot) => !moves.forgotten.includes(slot.id))
  let known = kept
  const taken = new Set<string>()
  for (const learn of choice.learn ?? []) {
    const move = pack.moves[learn.move]
    if (!move || !moves.offered.includes(learn.move) || taken.has(learn.move)) return { ok: false, problem: 'move-not-offered' }
    taken.add(learn.move)
    const slot: MoveSlot = { id: learn.move, ppUps: 0, pp: move.pp }
    if (learn.replacing === undefined) {
      if (known.length >= MOVES_MAX) return { ok: false, problem: 'no-such-place' }
      known = [...known, slot]
    } else {
      // Only a move it keeps from before is replaced: not one forgotten, nor one taken just now.
      const at = known.findIndex((one) => one.id === learn.replacing && kept.includes(one))
      if (at < 0) return { ok: false, problem: 'no-such-place' }
      known = known.map((one, index) => (index === at ? slot : one))
    }
  }
  if (known.length === 0) return { ok: false, problem: 'no-move-left' }

  const changed = revised(next, { ability: abilityAtPlace(character.ability, before, after), moves: known })
  const most = maxHpOf(character, pack)
  const mostAfter = maxHpOf(changed, pack)
  if (character.hp === 0 || most === undefined || mostAfter === undefined) return { ok: true, character: changed }
  return { ok: true, character: { ...changed, hp: Math.max(1, Math.min(mostAfter, character.hp + (mostAfter - most))) } }
}
