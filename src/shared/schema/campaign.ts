/**
 * A campaign, as the GM keeps it (spec section 8). For now: its name, the
 * history of its rules, the characters that joined it and the encounters
 * prepared for it. The battle in progress joins it with milestone 6.
 */
import { z } from 'zod'
import { type ReadResult, documentId, readDocument, whole } from './common.ts'
import { characterDocument, characterFromOlder } from './character.ts'
import { encounter } from './encounter.ts'
import { campaignRules, rulesFromVersion1 } from './rules.ts'

export const CAMPAIGN_KIND = 'denborn.campaign'
/** 2 since the rules have roles and move groups (decisions 310 and 315); 3 since the characters it keeps are of version 3 (decision 328). */
export const CAMPAIGN_SCHEMA_VERSION = 3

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
  name: z.string().min(1).max(60),
  /** Every version of the rules, oldest first; the last one is in force. */
  rulesHistory: z.array(campaignRules).min(1).max(9999),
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

/** A campaign of an older version of the format, brought up to date: from 1, every version of its rules. Its characters bring themselves up to date (`characterUpToDate`). */
function campaignFromOlder(document: object, from: number): unknown {
  if (from >= CAMPAIGN_SCHEMA_VERSION) return document
  const { rulesHistory } = document as { rulesHistory?: unknown }
  return { ...document, schemaVersion: CAMPAIGN_SCHEMA_VERSION, rulesHistory: from === 1 && Array.isArray(rulesHistory) ? rulesHistory.map(rulesFromVersion1) : rulesHistory }
}

export function readCampaign(input: unknown): ReadResult<CampaignDocument> {
  return readDocument(campaignDocument, CAMPAIGN_KIND, CAMPAIGN_SCHEMA_VERSION, input, campaignFromOlder)
}
