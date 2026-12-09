/**
 * What a new character starts with (decisions 578, 580 and 662): what its
 * class gives, with the objects its campaign gives everyone; without a class,
 * those objects alone. Creation offers it and its check judges it from here,
 * and from nowhere else: what a class gives is the classes' own to change.
 */
import { CLASSES, type ClassId, classItems } from '../game-rules/classes.ts'
import type { ItemStack } from '../shared/schema/common.ts'
import type { CampaignRules } from '../shared/schema/rules.ts'

type StartRules = Pick<CampaignRules, 'items'>

/** Two lists of items as one, each item once with its quantities added up, in the order first met. */
function together(first: readonly ItemStack[], second: readonly ItemStack[]): ItemStack[] {
  const totals = new Map<string, number>()
  for (const stack of [...first, ...second]) totals.set(stack.item, (totals.get(stack.item) ?? 0) + stack.quantity)
  return [...totals].map(([item, quantity]) => ({ item, quantity }))
}

/** Everything a new character of that class receives, each item once: its class's own items, then the campaign's objects. */
export function startingItems(rules: StartRules, id: ClassId | undefined): ItemStack[] {
  return together(id === undefined ? [] : classItems(id), rules.items)
}

/** The item of its own a class suggests holding (decision 580); nothing without a class. */
export function suggestedHeld(id: ClassId | undefined): string | undefined {
  return id === undefined ? undefined : CLASSES[id].held
}
