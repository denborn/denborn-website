/**
 * The item packs a player picks one of at creation: the game master's own,
 * then those of the roles that are on (decision 310).
 */
import { ROLES, type RoleId, rolePackItems } from '../game-rules/roles.ts'
import type { ItemStack } from '../shared/schema/common.ts'
import type { CampaignRules } from '../shared/schema/rules.ts'

/** A pack's id among those offered: a game master's pack by its place in the list, a role's by the role. */
export type PackId = `campaign:${number}` | `role:${RoleId}`

export type OfferedPack =
  | { id: PackId; kind: 'campaign'; name: string; items: readonly ItemStack[] }
  /** `held` is the item of it the role suggests holding. */
  | { id: PackId; kind: 'role'; role: RoleId; held: string; items: readonly ItemStack[] }

export function packsOffered(rules: Pick<CampaignRules, 'itemPacks' | 'roles'>): OfferedPack[] {
  return [
    ...rules.itemPacks.map((itemPack, index): OfferedPack => ({ id: `campaign:${index}`, kind: 'campaign', name: itemPack.name, items: itemPack.items })),
    ...rules.roles.map((role): OfferedPack => ({ id: `role:${role}`, kind: 'role', role, held: ROLES[role].held, items: rolePackItems(ROLES[role]) })),
  ]
}

/** One of the packs offered; nothing when the rules offer no such pack. */
export function packOffered(rules: Pick<CampaignRules, 'itemPacks' | 'roles'>, id: PackId): OfferedPack | undefined {
  return packsOffered(rules).find((offered) => offered.id === id)
}
