/**
 * A campaign's rules, as the GM sets them (DECISIONS.md 1.1, "Campaign
 * rules"). Changing any rule makes a new version; characters keep the version
 * they were made under.
 */
import { z } from 'zod'
import type { MoveAccess } from '../../game-rules/eligibility.ts'
import { ROLE_IDS } from '../../game-rules/roles.ts'
import { dataId, whole } from './common.ts'

export const STARTING_MONEY_MAX = 9_999_999

/** How forms change in a session (decision 389): freely, or on the game master's offer. */
export const FORMS_RULES = ['free', 'offered'] as const
export type FormsRuling = (typeof FORMS_RULES)[number]

/** How many kinds of object a campaign gives, and the most of one kind: with any role's pack, it still fits one count of a Bag (999). */
export const CAMPAIGN_ITEMS_MAX = 100
export const CAMPAIGN_ITEM_QUANTITY_MAX = 99

/** An object the campaign gives every character as it is created (decision 578). */
export const campaignItem = z.object({ item: dataId, quantity: whole(1, CAMPAIGN_ITEM_QUANTITY_MAX) })

export const campaignRules = z.object({
  /** 1 for a campaign's first rules, one more at every change. */
  version: whole(1, 9999),
  /** The species players may create. All of the data pack's by default. */
  species: z.array(dataId).min(1).max(2000),
  startingLevel: whole(1, 100),
  startingMoney: whole(0, STARTING_MONEY_MAX),
  /** Each player chooses a nature, or every Pokémon is neutral. */
  natures: z.enum(['chosen', 'neutral']),
  /** Level-up moves only, or those plus TM, tutor and egg moves. */
  moveAccess: z.enum(['level-up', 'level-up-tm-tutor-egg']) satisfies z.ZodType<MoveAccess>,
  /** The roles the GM has on (decision 310): each opens its moves to every Pokémon and offers its item pack. */
  roles: z.array(z.enum(ROLE_IDS)).max(ROLE_IDS.length),
  /** The objects every character receives as it is created, with the pack of its role (decision 578). */
  items: z.array(campaignItem).max(CAMPAIGN_ITEMS_MAX),
  /**
   * Whether a form that can be changed changes freely in a session, or only on the game master's offer (decision 389):
   * freely by default, for a new campaign and every one made before.
   */
  forms: z.enum(FORMS_RULES).default('free'),
})

export type CampaignRules = z.infer<typeof campaignRules>

/**
 * Rules saved before the campaigns rework, brought up to date. Their common
 * moves, their move groups and the game master's item packs are gone from
 * every version (decisions 578 and 579), and they gave no objects. The first
 * rules of all had no roles: none is on. Anything else is left as it is for
 * the schema to judge.
 */
export function rulesUpToDate(rules: unknown): unknown {
  if (typeof rules !== 'object' || rules === null || Array.isArray(rules)) return rules
  const kept: Record<string, unknown> = { roles: [], ...rules, items: [] }
  delete kept.commonMoves
  delete kept.moveGroups
  delete kept.itemPacks
  return kept
}
