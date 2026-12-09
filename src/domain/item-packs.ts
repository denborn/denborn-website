/**
 * What a new character starts with (decisions 310, 578 and 580): the pack of
 * the role it takes, with the objects its campaign gives everyone; where no
 * role is on, those objects alone. Creation offers it and its check judges
 * it from here, and from nowhere else: what a role gives is the roles' own
 * to change.
 */
import { ROLES, type RoleId, rolePackItems } from '../game-rules/roles.ts'
import type { ItemStack } from '../shared/schema/common.ts'
import type { CampaignRules } from '../shared/schema/rules.ts'

type StartRules = Pick<CampaignRules, 'roles' | 'items'>

/** A pack's id among those offered: its role's. */
export type PackId = `role:${RoleId}`

export interface OfferedPack {
  id: PackId
  role: RoleId
  /** The item of it the role suggests holding. */
  held: string
  /** Everything a character that takes it receives: the role's own items and the campaign's objects, each item once. */
  items: readonly ItemStack[]
}

/** Two lists of items as one, each item once with its quantities added up, in the order first met. */
function together(first: readonly ItemStack[], second: readonly ItemStack[]): ItemStack[] {
  const totals = new Map<string, number>()
  for (const stack of [...first, ...second]) totals.set(stack.item, (totals.get(stack.item) ?? 0) + stack.quantity)
  return [...totals].map(([item, quantity]) => ({ item, quantity }))
}

/** The packs a player picks one of: those of the roles that are on. None where no role is. */
export function packsOffered(rules: StartRules): OfferedPack[] {
  return rules.roles.map((role) => ({ id: `role:${role}`, role, held: ROLES[role].held, items: together(rolePackItems(ROLES[role]), rules.items) }))
}

/** One of the packs offered; nothing when the rules offer no such pack. */
export function packOffered(rules: StartRules, id: PackId): OfferedPack | undefined {
  return packsOffered(rules).find((offered) => offered.id === id)
}

/**
 * What a character that took a pack receives; nothing while it has taken none of those offered. Where no pack is
 * offered there is none to take: it receives the campaign's objects, whatever pack it names.
 */
export function startingItems(rules: StartRules, pack: PackId | undefined): readonly ItemStack[] | undefined {
  const offered = packsOffered(rules)
  if (offered.length === 0) return rules.items
  return offered.find((one) => one.id === pack)?.items
}

/** Every set of items a new character may have received: one for each pack offered, or the campaign's objects alone. */
export function startingSets(rules: StartRules): (readonly ItemStack[])[] {
  const offered = packsOffered(rules)
  return offered.length === 0 ? [rules.items] : offered.map((one) => one.items)
}
