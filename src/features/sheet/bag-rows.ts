/**
 * A Bag as its wheel shows it (decisions 322 and 364): what the Pokémon holds
 * first, then the Bag's stacks in their order. Pure.
 */
import type { DataPack, ItemData } from '../../data/types.ts'
import type { Language } from '../../i18n/index.ts'
import type { CharacterDocument } from '../../shared/schema/character.ts'

export interface BagRow {
  id: string
  name: string
  item: ItemData
  /** The item held, which is out of the Bag; otherwise how many the Bag carries. */
  held: boolean
  quantity: number
}

/**
 * The rows of a character's Bag: the item held first, unless `stacksOnly`
 * (a fallen teammate's Bag opens on what it carries, not on what it holds),
 * then the stacks in their order. Items the game data does not have are left
 * out.
 */
export function bagRowsOf(character: Pick<CharacterDocument, 'heldItem' | 'bag'>, pack: DataPack, language: Language, stacksOnly = false): BagRow[] {
  const held = stacksOnly || character.heldItem === undefined ? undefined : pack.items[character.heldItem]
  const rows: BagRow[] = held ? [{ id: `held ${held.id}`, name: held.name[language], item: held, held: true, quantity: 1 }] : []
  for (const stack of character.bag) {
    const item = pack.items[stack.item]
    if (item) rows.push({ id: stack.item, name: item.name[language], item, held: false, quantity: stack.quantity })
  }
  return rows
}
