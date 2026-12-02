/**
 * What a player may do with the Bags open to them during a session, outside
 * a fight (decisions 6, 12, 175 and 364): whose Bags those are, and what is
 * offered for an item of one. Pure: the rules themselves are `domain/items.ts`
 * and are judged again by the game master's side.
 */
import type { ItemData } from '../../data/types.ts'
import { worksOutsideFight } from '../../domain/items.ts'
import type { CharacterDocument } from '../../shared/schema/character.ts'

/** What is offered for an item: used on someone, held, put back in the Bag, or taken from a fallen teammate's Bag. */
export type BagKey = 'use' | 'hold' | 'putAway' | 'take'

/** Whose Bags are open to a player: their own first, then each teammate's who is downed or dead (decision 175), in the party's order. */
export function bagOwners(party: readonly CharacterDocument[], mine: string): CharacterDocument[] {
  const own = party.filter((character) => character.id === mine)
  return [...own, ...party.filter((character) => character.id !== mine && character.condition.state !== 'standing')]
}

/**
 * What is offered for an item of a Bag. Only a character on its feet does
 * anything with items. In its own Bag: what it holds can be put away; a
 * stack can be used when the item does something outside a fight, and held
 * when it can be held. In a fallen teammate's: used from there, or taken.
 */
export function bagKeys(item: ItemData, held: boolean, own: boolean, able: boolean): BagKey[] {
  if (!able) return []
  if (held) return own ? ['putAway'] : []
  const use: BagKey[] = worksOutsideFight(item) ? ['use'] : []
  if (!own) return [...use, 'take']
  return [...use, ...(item.holdable ? (['hold'] as const) : [])]
}
