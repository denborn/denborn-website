/**
 * A campaign's rules, as the GM sets them (DECISIONS.md 1.1, "Campaign
 * rules"). Changing any rule makes a new version; characters keep the version
 * they were made under.
 */
import { z } from 'zod'
import type { MoveAccess } from '../../game-rules/eligibility.ts'
import { ROLE_IDS } from '../../game-rules/roles.ts'
import { dataId, itemStack, whole } from './common.ts'

export const STARTING_MONEY_MAX = 9_999_999

/** A set of items a player may start with: the player picks one pack at creation. */
/** How forms change in a session (decision 389): freely, or on the game master's offer. */
export const FORMS_RULES = ['free', 'offered'] as const
export type FormsRuling = (typeof FORMS_RULES)[number]

export const itemPack = z.object({
  name: z.string().min(1).max(40),
  items: z.array(itemStack).max(100),
})

export type ItemPack = z.infer<typeof itemPack>

/** Common moves under a name the game master gives them (decision 315): every Pokémon may choose them. */
export const moveGroup = z.object({
  name: z.string().min(1).max(40),
  moves: z.array(dataId).max(1000),
})

export type MoveGroup = z.infer<typeof moveGroup>

export const campaignRules = z
  .object({
    /** 1 for a campaign's first rules, one more at every change. */
    version: whole(1, 9999),
    /** The species players may create. All of the data pack's by default. */
    species: z.array(dataId).min(1).max(2000),
    startingLevel: whole(1, 100),
    startingMoney: whole(0, STARTING_MONEY_MAX),
    /** Each player chooses a nature, or every Pokémon is neutral. The GM must choose: there is no default. */
    natures: z.enum(['chosen', 'neutral']),
    /** Level-up moves only, or those plus TM, tutor and egg moves. No default either. */
    moveAccess: z.enum(['level-up', 'level-up-tm-tutor-egg']) satisfies z.ZodType<MoveAccess>,
    /** Moves the GM makes available to everyone, whatever their species. */
    commonMoves: z.array(dataId).max(1000),
    /** More of them, each group under a name. */
    moveGroups: z.array(moveGroup).max(50),
    /** The roles the GM has on (decision 310): each opens its moves to every Pokémon and adds its item pack. */
    roles: z.array(z.enum(ROLE_IDS)).max(ROLE_IDS.length),
    /** The game master's own packs; the roles that are on add theirs. */
    itemPacks: z.array(itemPack).max(50),
    /**
     * Whether a form that can be changed changes freely in a session, or only on the game master's offer (decision 389):
     * freely by default, for a new campaign and every one made before.
     */
    forms: z.enum(FORMS_RULES).default('free'),
  })
  // A player must have a pack to pick at creation: one of the game master's, or one of a role.
  .refine((rules) => rules.itemPacks.length > 0 || rules.roles.length > 0, { message: 'No item pack to pick from', path: ['itemPacks'] })

export type CampaignRules = z.infer<typeof campaignRules>

/**
 * Rules saved before roles and move groups (schema version 1), brought up to
 * date: they had none, and keep meaning what they meant. Anything else is
 * left as it is for the schema to judge.
 */
export function rulesFromVersion1(rules: unknown): unknown {
  if (typeof rules !== 'object' || rules === null || Array.isArray(rules)) return rules
  return { moveGroups: [], roles: [], ...rules }
}
