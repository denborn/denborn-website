/**
 * A campaign, as the GM keeps it (spec section 8): its name and its look, the
 * history of its rules, the characters that joined it and the encounters
 * prepared for it. The battle in progress joins it with milestone 6.
 */
import { z } from 'zod'
import { type ReadResult, documentId, readDocument, whole } from './common.ts'
import { characterDocument, characterFromOlder } from './character.ts'
import { encounter } from './encounter.ts'
import { DEFAULT_LOOK, campaignLook } from './look.ts'
import { campaignRules, rulesUpToDate } from './rules.ts'
import { speciesChoice } from './species-choice.ts'

export const CAMPAIGN_KIND = 'denborn.campaign'
/**
 * 2 since the rules have roles and move groups (decisions 310 and 315); 3 since the characters it keeps are of version 3
 * (decision 328); 4 since it has a look and remembers how its Pokémon were chosen (decisions 573 and 577), its rules
 * giving objects in place of common moves, move groups and item packs (decision 578); 5 since its rules have classes in
 * place of roles, its characters a class, and its enemies a rank where they had a class (decisions 610 and 622).
 */
export const CAMPAIGN_SCHEMA_VERSION = 5
/** The version since which a campaign has a look, a choice of species, and rules that give objects. */
const LOOK_SINCE = 4
/** The most letters a campaign's name has. */
export const CAMPAIGN_NAME_MAX = 60

/**
 * A character the campaign keeps, brought up to date from the version it says. The campaign's own version does not tell
 * it: characters moved on (Sketch, the uses of a move) while campaigns stayed at 3, and a campaign saved then keeps them.
 */
function characterUpToDate(character: unknown): unknown {
  const own = typeof character === 'object' && character !== null ? (character as { schemaVersion?: unknown }).schemaVersion : undefined
  return typeof own === 'number' ? characterFromOlder(character as object, own) : character
}

export const campaignDocument = z.object({
  kind: z.literal(CAMPAIGN_KIND),
  schemaVersion: z.literal(CAMPAIGN_SCHEMA_VERSION),
  id: documentId,
  revision: whole(0, 1_000_000_000),
  dataPackVersion: z.string().min(1).max(80),
  name: z.string().min(1).max(CAMPAIGN_NAME_MAX),
  /** Its icon, its cutscene and its place (decision 573). */
  look: campaignLook,
  /** Every version of the rules, oldest first; the last one is in force. */
  rulesHistory: z.array(campaignRules).min(1).max(9999),
  /**
   * How the species of the rules in force were chosen (decision 577), for the editor to open as it was left. The rules
   * have the last word: a choice that no longer gives their species is not followed (src/domain/species-choice.ts).
   */
  speciesChoice: speciesChoice.optional(),
  /**
   * The game master's own copy of every character that joined a session of
   * the campaign (spec section 5), each without the rules it carries
   * elsewhere: the campaign has them. A campaign saved before sessions
   * existed has none.
   */
  characters: z.array(z.preprocess(characterUpToDate, characterDocument)).max(200).default([]),
  /** The encounters the game master prepared. A campaign saved before encounters existed has none. */
  encounters: z.array(encounter).max(200).default([]),
})

export type CampaignDocument = z.infer<typeof campaignDocument>

/** An enemy saved when its rank was called its class (decision 622), with its rank under its name. Anything else is left for the schema to judge. */
function enemyUpToDate(enemy: unknown): unknown {
  if (typeof enemy !== 'object' || enemy === null || !('class' in enemy)) return enemy
  const { class: rank, ...rest } = enemy as Record<string, unknown>
  return { rank, ...rest }
}

function encounterUpToDate(encounter: unknown): unknown {
  if (typeof encounter !== 'object' || encounter === null) return encounter
  const enemies = (encounter as { enemies?: unknown }).enemies
  return Array.isArray(enemies) ? { ...encounter, enemies: enemies.map(enemyUpToDate) } : encounter
}

/**
 * A campaign of an older version of the format, brought up to date: every version of its rules (`rulesUpToDate`), its
 * enemies' ranks, and the look of a campaign saved before campaigns had one. What such a campaign says of a look or of
 * a choice of species is not kept: none had any. Its characters bring themselves up to date (`characterUpToDate`).
 */
function campaignFromOlder(document: object, from: number): unknown {
  if (from >= CAMPAIGN_SCHEMA_VERSION) return document
  const upgraded: Record<string, unknown> = { ...document, schemaVersion: CAMPAIGN_SCHEMA_VERSION }
  if (from < LOOK_SINCE) {
    upgraded.look = DEFAULT_LOOK
    delete upgraded.speciesChoice
  }
  const age = from < LOOK_SINCE ? 'before-objects' : 'before-classes'
  if (Array.isArray(upgraded.rulesHistory)) upgraded.rulesHistory = upgraded.rulesHistory.map((rules) => rulesUpToDate(rules, age))
  if (Array.isArray(upgraded.encounters)) upgraded.encounters = upgraded.encounters.map(encounterUpToDate)
  return upgraded
}

export function readCampaign(input: unknown): ReadResult<CampaignDocument> {
  return readDocument(campaignDocument, CAMPAIGN_KIND, CAMPAIGN_SCHEMA_VERSION, input, campaignFromOlder)
}
