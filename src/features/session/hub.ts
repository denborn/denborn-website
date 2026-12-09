/**
 * A session's hub (decisions 360 and 361): which options a player has now,
 * and which of the things the game master set off wait to be opened. Pure.
 */
import type { DataPack } from '../../data/types.ts'
import { type EvolutionContext, evolutionOffers } from '../../domain/evolution.ts'
import { pointsLeft } from '../../domain/level-up.ts'
import { formChangeOffers } from '../../domain/form-change.ts'
import type { Party } from '../../shared/protocol/session.ts'
import type { CharacterDocument } from '../../shared/schema/character.ts'

/** How a member's form may change now, as the party tells it (decision 389). */
export type PartyForms = Party['members'][number]['forms']

/** Every option, in the hub's order: its moves first (decision 680), the way out last (decision 372). */
export const HUB_OPTIONS = ['moves', 'bag', 'points', 'evolve', 'form', 'sheet', 'team', 'options', 'exit'] as const
export type HubOptionId = (typeof HUB_OPTIONS)[number]

/**
 * The evolutions a character can go through now, by what EVOLVE names them (a species, or the form one gives): those of its
 * Pokémon that lack nothing. `context` is the session's party, which one of them may ask about.
 */
export function readyEvolutions(character: CharacterDocument, pack: DataPack, context?: EvolutionContext): string[] {
  if (character.condition.state === 'dead') return []
  return evolutionOffers(character, pack, context)
    .filter((offer) => offer.missing.length === 0)
    .map((offer) => offer.into)
}

/**
 * The options the player's character has now, in the hub's order. LEVEL UP
 * is there only while points wait to be placed, EVOLVE only while an
 * evolution can happen now, and neither for a dead character, which places
 * nothing and does not evolve until it is brought back. FORM is there while
 * its campaign lets forms change freely (`forms`, as the party tells it) and
 * it has a form to change into (decisions 389 and 436).
 */
export function hubOptions(character: CharacterDocument, pack: DataPack, context?: EvolutionContext, forms?: PartyForms): HubOptionId[] {
  const dead = character.condition.state === 'dead'
  const left = pointsLeft(character)
  const can: Record<HubOptionId, boolean> = {
    moves: true,
    bag: true,
    points: !dead && (left.tv > 0 || left.attributes > 0),
    evolve: readyEvolutions(character, pack, context).length > 0,
    form: forms === 'free' && formChangeOffers(character, pack, { teammates: context?.teammates ?? [] }).length > 0,
    sheet: true,
    team: true,
    exit: true,
    options: true,
  }
  return HUB_OPTIONS.filter((option) => can[option])
}

/**
 * What the game master set off, in the order it is offered: a rest first, since it closes; then forms offered, which a fight takes
 * back too (decision 389); then what an encounter gave; then what was given or taken by hand.
 */
export const HUB_EVENTS = ['rest', 'forms', 'rewards', 'notice'] as const
export type HubEventId = (typeof HUB_EVENTS)[number]

/** The events that wait: a rest that is open, forms offered and not answered, rewards not read yet, a notice not read yet. */
export function hubEvents(waiting: { resting: boolean; formsOffered: boolean; rewards: boolean; notice: boolean }): HubEventId[] {
  const there: Record<HubEventId, boolean> = { rest: waiting.resting, forms: waiting.formsOffered, rewards: waiting.rewards, notice: waiting.notice }
  return HUB_EVENTS.filter((event) => there[event])
}
