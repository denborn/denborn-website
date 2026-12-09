/**
 * A character: one Pokémon, as saved in the browser and in its file (spec
 * section 8). It names the campaign and the rules version it was made under,
 * and the data pack it was last saved with. In a file it also carries those
 * rules themselves, so that the file alone is enough to check it.
 */
import { z } from 'zod'
import { MAJOR_STATUSES } from '../../game-rules/bag-effects.ts'
import { CLASS_IDS } from '../../game-rules/classes.ts'
import { COUNTED_MOVES_MAX, HP_MAX, MOVE_USES_MAX, type ReadResult, SKETCHED_MAX, dataId, documentId, itemStack, readDocument, statSpread, whole } from './common.ts'
import { campaignRules, rulesUpToDate } from './rules.ts'

export const CHARACTER_KIND = 'denborn.character'
/**
 * 2 since the rules have roles and move groups (decisions 310 and 315); 3 since a character keeps its creation date and its
 * time in sessions (decision 328); 4 since it keeps the moves it sketched (decision 386); 5 since it counts its uses of
 * the moves an evolution asks to be used (decisions 397 and 398); 6 since it may be a form of its species (decision 389)
 * and keeps what the evolutions of three forms count (decisions 428 and 430); 7 since it may have the G-Max Factor
 * (decision 563); 8 since the rules it carries give objects in place of common moves, move groups and item packs
 * (decision 578); 9 since it has a class, the rules it carries have classes in place of roles, and RIP is a status
 * (decisions 610, 621 and 634).
 */
export const CHARACTER_SCHEMA_VERSION = 9
/** The version since which the rules a character carries give objects. */
const OBJECTS_SINCE = 8

export const attributePoints = z.object({
  strength: whole(0, 95),
  dexterity: whole(0, 95),
  endurance: whole(0, 95),
  perception: whole(0, 95),
  charisma: whole(0, 95),
  intelligence: whole(0, 95),
})

const moveSlot = z.object({
  id: dataId,
  /** PP Ups spent on the move, 0 to 3; lost when the move is swapped out. */
  ppUps: whole(0, 3),
  /** PP left. They go down in battle, and outside it when the move is used from the session's MOVES (decision 680). */
  pp: whole(0, 99),
})

export type MoveSlot = z.infer<typeof moveSlot>

/** Standing, downed with its Agony stacks frozen until revived or rested, or dead until a revival item is used on it (decision 171). */
const condition = z.discriminatedUnion('state', [
  z.object({ state: z.literal('standing') }),
  z.object({ state: z.literal('downed'), stacks: whole(1, 3) }),
  z.object({ state: z.literal('dead') }),
])

export const characterDocument = z.object({
  kind: z.literal(CHARACTER_KIND),
  schemaVersion: z.literal(CHARACTER_SCHEMA_VERSION),
  id: documentId,
  /** One more at every accepted change, so that two copies can be told apart. */
  revision: whole(0, 1_000_000_000),
  dataPackVersion: z.string().min(1).max(80),
  campaign: z.object({ id: documentId, name: z.string().max(60), rulesVersion: whole(1, 9999) }),
  /** The rules the character was made under. Present in a file; a code or a QR only names them. */
  rules: campaignRules.optional(),

  species: dataId,
  nickname: z.string().min(1).max(100),
  gender: z.enum(['M', 'F', 'N']),
  level: whole(1, 100),
  exp: whole(0, 1_000_000),
  /** Absent when the campaign makes every Pokémon neutral. */
  nature: dataId.optional(),
  ability: dataId,
  /**
   * Its class (decisions 610 and 621): chosen as it is created, among those its Pokémon unlocked, and kept for good
   * (decision 626). None for a character made before the classes (decision 629), or in a campaign with no class on.
   */
  class: z.enum(CLASS_IDS).optional(),

  /** The roleplay attributes: the points of creation (265; 300 for a character made before decision 307), and the points gained with levels and placed since. */
  attributes: z.object({ creation: attributePoints, gained: attributePoints }),
  ivs: statSpread(31),
  evs: statSpread(252),
  moves: z.array(moveSlot).min(1).max(6),
  /**
   * The moves its Sketch copied, in the order it copied them (decision 386): its own to choose again at a rest, with
   * what its species learns. A character that never sketched has none.
   */
  sketched: z.array(dataId).max(SKETCHED_MAX).optional(),
  /**
   * How many times it used itself, in fights, each move an evolution asks to be used (decisions 397 and 398): Rage Fist,
   * Psyshield Bash. A character that never used one has none.
   */
  moveUses: z.array(z.object({ move: dataId, uses: whole(1, MOVE_USES_MAX) })).max(COUNTED_MOVES_MAX).optional(),
  /**
   * The form of its species it is (decision 389): one it is for life, or one it was changed into. None for its species'
   * own; never one an item, a move or a fight gives, which are worked out, nor a female one, which its gender gives.
   */
  form: dataId.optional(),
  /** The most critical hits of its own it landed in one fight (decision 428), kept once it reached some. */
  critsInOneFight: whole(1, MOVE_USES_MAX).optional(),
  /** The HP of recoil it took in fights, counted from fight to fight (decision 430). */
  recoilTaken: whole(1, MOVE_USES_MAX).optional(),
  /** It has the G-Max Factor, for good, from the Max Soup it was given (decision 563): Dynamaxed, it is its Gigantamax form. */
  gigantamaxFactor: z.literal(true).optional(),

  /** One item, taken out of the bag while it is held. */
  heldItem: dataId.optional(),
  bag: z.array(itemStack).max(500),
  money: whole(0, 999_999_999),

  hp: whole(0, HP_MAX),
  status: z.enum(MAJOR_STATUSES).optional(),
  condition,

  /**
   * Its play record (decision 328): the day it was created, and the seconds it
   * spent joined to live sessions. Neither is a change of the character: two
   * copies that differ only there are alike (src/domain/play-record.ts). A
   * character made before they were recorded has neither.
   */
  createdOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  sessionSeconds: whole(0, 999_999_999).optional(),
})

export type CharacterDocument = z.infer<typeof characterDocument>

/**
 * A character of an older version of the format, brought up to date: its
 * rules, when it carries them, as `rulesUpToDate` says; of itself nothing but
 * the number, what later versions added being simply not there.
 */
export function characterFromOlder(document: object, from: number): unknown {
  if (from >= CHARACTER_SCHEMA_VERSION) return document
  const rules = (document as { rules?: unknown }).rules
  const upgraded = rules !== undefined ? { rules: rulesUpToDate(rules, from < OBJECTS_SINCE ? 'before-objects' : 'before-classes') } : {}
  return { ...document, schemaVersion: CHARACTER_SCHEMA_VERSION, ...upgraded }
}

export function readCharacter(input: unknown): ReadResult<CharacterDocument> {
  return readDocument(characterDocument, CHARACTER_KIND, CHARACTER_SCHEMA_VERSION, input, characterFromOlder)
}
