/**
 * A session's hub (decisions 360 and 361): which options a player has now,
 * and which of the things the game master set off wait to be opened. Pure.
 */
import type { DataPack } from '../../data/types.ts'
import { evolutionOffers } from '../../domain/evolution.ts'
import { pointsLeft } from '../../domain/level-up.ts'
import type { CharacterDocument } from '../../shared/schema/character.ts'

/** Every option, in the hub's order: the way out last (decision 372). */
export const HUB_OPTIONS = ['bag', 'points', 'evolve', 'sheet', 'team', 'options', 'exit'] as const
export type HubOptionId = (typeof HUB_OPTIONS)[number]

/** The evolution a character can go through now: the first of its species' whose level is reached or whose item is in its Bag. */
export function readyEvolutions(character: CharacterDocument, pack: DataPack): string[] {
  if (character.condition.state === 'dead') return []
  return evolutionOffers(character, pack)
    .filter((offer) => !offer.missing)
    .map((offer) => offer.to)
}

/**
 * The options the player's character has now, in the hub's order. LEVEL UP
 * is there only while points wait to be placed, EVOLVE only while an
 * evolution can happen now, and neither for a dead character, which places
 * nothing and does not evolve until it is brought back.
 */
export function hubOptions(character: CharacterDocument, pack: DataPack): HubOptionId[] {
  const dead = character.condition.state === 'dead'
  const left = pointsLeft(character)
  const can: Record<HubOptionId, boolean> = {
    bag: true,
    points: !dead && (left.tv > 0 || left.attributes > 0),
    evolve: readyEvolutions(character, pack).length > 0,
    sheet: true,
    team: true,
    exit: true,
    options: true,
  }
  return HUB_OPTIONS.filter((option) => can[option])
}

/** What the game master set off, in the order it is offered: a rest first, since it closes; then what an encounter gave; then what was given or taken by hand. */
export const HUB_EVENTS = ['rest', 'rewards', 'notice'] as const
export type HubEventId = (typeof HUB_EVENTS)[number]

/** The events that wait: a rest that is open, rewards not read yet, a notice not read yet. */
export function hubEvents(waiting: { resting: boolean; rewards: boolean; notice: boolean }): HubEventId[] {
  const there: Record<HubEventId, boolean> = { rest: waiting.resting, rewards: waiting.rewards, notice: waiting.notice }
  return HUB_EVENTS.filter((event) => there[event])
}
