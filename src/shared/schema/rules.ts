/**
 * A campaign's rules, as the GM sets them (DECISIONS.md 1.1, "Campaign
 * rules"). Changing any rule makes a new version; characters keep the version
 * they were made under.
 */
import { z } from 'zod'
import type { MoveAccess } from '../../game-rules/eligibility.ts'
import { CLASS_IDS, type ClassId } from '../../game-rules/classes.ts'
import { dataId, whole } from './common.ts'

export const STARTING_MONEY_MAX = 9_999_999

/** How forms change in a session (decision 389): freely, or on the game master's offer. */
export const FORMS_RULES = ['free', 'offered'] as const
export type FormsRuling = (typeof FORMS_RULES)[number]

/** How many kinds of object a campaign gives, and the most of one kind: with any class's items, it still fits one count of a Bag (999). */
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
  /**
   * The classes the GM has on (decisions 625 and 662): a new character takes one of those its Pokémon unlocks, and a
   * Pokémon that unlocks none of them is not offered. With none on, characters have no class.
   */
  classes: z.array(z.enum(CLASS_IDS)).max(CLASS_IDS.length),
  /** The objects every character receives as it is created, with what its class gives (decision 578). */
  items: z.array(campaignItem).max(CAMPAIGN_ITEMS_MAX),
  /**
   * Whether a form that can be changed changes freely in a session, or only on the game master's offer (decision 389):
   * freely by default, for a new campaign and every one made before.
   */
  forms: z.enum(FORMS_RULES).default('free'),
})

export type CampaignRules = z.infer<typeof campaignRules>

/**
 * The roles rules had before the classes (decision 310), in the order codes kept them. Nothing has a role any more:
 * they are read here only, to tell which classes rules saved with them have on.
 */
export const ROLES_BEFORE = ['lifekeeper', 'bastion', 'berserker', 'warden', 'striker', 'arcanist', 'saboteur', 'trickster', 'gambler'] as const

/** The classes that were roles, and keep the switch their role had. */
const ROLES_KEPT: readonly ClassId[] = ['lifekeeper', 'bastion', 'warden', 'striker', 'arcanist']

/**
 * The classes rules saved with these roles have on (decision 630): those that were roles as their role was, the four
 * roles that wait dropped, and the classes that never were roles on, unless every role was off. Nothing for what is
 * no list: the schema then refuses it.
 */
export function classesAfterRoles(roles: unknown): unknown {
  if (!Array.isArray(roles)) return undefined
  if (roles.length === 0) return []
  return CLASS_IDS.filter((id) => (ROLES_KEPT.includes(id) ? roles.includes(id) : true))
}

/** How old rules saved by an older version are, by what rules did not have yet: objects (decision 578), then classes (decision 610). */
export type RulesAge = 'before-objects' | 'before-classes'

/**
 * Rules saved by an older version, brought up to date, their version number
 * unchanged (decisions 579 and 630). Those from before a campaign gave
 * objects lose their common moves, their move groups and the game master's
 * item packs, and give no object. All have the classes their roles make
 * (`classesAfterRoles`); the first rules of all had no roles, and have no
 * class on. Anything else is left as it is for the schema to judge.
 */
export function rulesUpToDate(rules: unknown, age: RulesAge): unknown {
  if (typeof rules !== 'object' || rules === null || Array.isArray(rules)) return rules
  const kept: Record<string, unknown> = { ...rules }
  if (age === 'before-objects') {
    kept.items = []
    delete kept.commonMoves
    delete kept.moveGroups
    delete kept.itemPacks
  }
  kept.classes = 'roles' in kept ? classesAfterRoles(kept.roles) : []
  delete kept.roles
  return kept
}
