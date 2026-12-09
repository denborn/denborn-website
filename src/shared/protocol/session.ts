/**
 * What the game master's browser and a player's say to each other inside a
 * live session (milestone 5). These messages travel as the `body` of the
 * relay's frames (relay.ts); the relay never reads them.
 *
 * The game master's browser is the authority. A player asks to come in with
 * their character; the game master's side checks it, lets the game master
 * answer, and from then on tells every member the state of the party. The
 * character a member is given back is the one that counts: its device keeps
 * that copy (decision 13).
 */
import { z } from 'zod'
import { PARTY_MAX } from '../../game-rules/party.ts'
import { invitation } from '../codec/codes.ts'
import { attributePoints, characterDocument } from '../schema/character.ts'
import { dataId, documentId, statSpread, whole } from '../schema/common.ts'
import { intent, intentRefusal, playerFight } from './battle.ts'

/**
 * 3: a character's progress during a session (milestone 7), and a Bag action
 * that names the Bag it draws from. A device that speaks an older version
 * would not hear what it is asked, so the two are told to update.
 *
 * 4: the messages are the same, but the rules both sides judge a character by
 * are not: its IVs and EVs are counted as TV (decision 286). A device still on
 * the rules before would refuse what the other allows, so it is told to
 * update too.
 *
 * 5: creation shares 265 roleplay points and may keep some for later (decision
 * 307): a character may come with fewer placed, and points placed later may
 * go to creation's layer, which the placement now carries.
 *
 * 6: the rules have roles and move groups (decisions 310 and 315), which open
 * moves and item packs: the rules sent with `about`, and the characters made
 * under them, would not read on a device without them. *
 * 7: a character carries its play record (decision 328): a device without it
 * would drop the record from the copies it keeps.
 *
 * 8: a character carries the moves it sketched (decision 386), a Pokémon on
 * the field whom it passes for (decision 384) and the form it has taken
 * (decision 383), and an evolution may ask for more than a level or an item
 * (decisions 379 to 382): a device without these would drop what it was sent
 * and refuse what the other allows.
 *
 * 9: an evolution may ask for a move or a teammate of a type, one of several
 * items, which the player names, Pokédollars, or a move used so many times,
 * which a character counts (decisions 396 to 408): a device without these
 * would drop the counts it was sent and refuse what the other allows.
 *
 * 10: a character keeps a form, and changes it outside a fight, freely or on
 * the game master's offer (decisions 389, 436 and 441): a device without these
 * would drop the form it was sent and could not ask for one.
 *
 * 11: a Pokémon may Mega Evolve, Ultra Burst or Dynamax with its move, its
 * moves are Max Moves while it is Dynamaxed, its HP may pass 999, and a
 * character may have the G-Max Factor (decisions 559 to 567): a device without
 * these would refuse what it is sent and drop the factor.
 *
 * 12: a campaign's rules give objects in place of common moves, move groups
 * and item packs, and a campaign has a look (decisions 573 and 578): the
 * rules sent with `about`, and the characters made under them, would not read
 * on a device of before.
 *
 * 13: a member may use a move outside a fight, which spends its PP (decision
 * 680): a device without it could not ask, and the game master's side of
 * before would refuse what is asked.
 *
 * 14: the classes (decisions 610 to 665): the rules sent with `about` have
 * classes where they had roles, a character has a class, RIP is a status, a
 * fight tells a feature acting and may stop to ask a Lifekeeper a question,
 * which a device of before could neither read nor answer.
 *
 * The game master's music (decision 456) came without a new version: it is
 * presentation, and a device that does not know it skips the message and the
 * field, hears its own music, and loses nothing it needs.
 */
export const SESSION_VERSION = 14

/**
 * What a member asks to change of a sheet outside a fight (milestone 7):
 * their own, or a teammate's when an item is used on it. The game master's
 * side decides; the copies that changed come back with the party.
 */
export const sheetChange = z.discriminatedUnion('do', [
  /** Places points a level brought: where every total then stands (decision 8: none is ever lowered). */
  z.object({ do: z.literal('points'), ivs: statSpread(31), evs: statSpread(252), creation: attributePoints, gained: attributePoints }),
  /** Evolves; `spend` names which of several items the evolution spends, when the player picked one (decision 405). */
  z.object({ do: z.literal('evolve'), to: dataId, spend: dataId.optional() }),
  /** The Ability and the moves chosen during a rest at a Pokémon Center. */
  z.object({ do: z.literal('reselect'), ability: dataId, moves: z.array(dataId).min(1).max(6) }),
  /** Uses an item on a character of the party; `from` names the downed or dead teammate whose Bag it comes from (decision 175). */
  z.object({ do: z.literal('item'), item: dataId, target: documentId, move: dataId.optional(), from: documentId.optional() }),
  /** Takes items from the Bag of a teammate who is downed or dead. */
  z.object({ do: z.literal('take'), from: documentId, item: dataId, quantity: whole(1, 999) }),
  /** Holds an item of the Bag; with no item, holds nothing. */
  z.object({ do: z.literal('hold'), item: dataId.optional() }),
  /** Uses one of its moves, which spends a PP (decision 680). */
  z.object({ do: z.literal('move'), move: dataId }),
  /**
   * Changes its form outside a fight (decisions 389, 391 and 436): `to` is the form, `null` its species' own; each move the change
   * teaches that it takes, into a free place or in the place of a move it keeps. The form it has already stays as it is: that
   * spends the game master's offer too.
   */
  z.object({
    do: z.literal('form'),
    to: dataId.nullable(),
    learn: z.array(z.object({ move: dataId, replacing: dataId.optional() })).max(6),
  }),
])

export type SheetChange = z.infer<typeof sheetChange>

/** From a player to the game master. */
export const guestMessage = z.discriminatedUnion('t', [
  /** Asks which campaign is being played, before a character is chosen. */
  z.object({ t: z.literal('hello') }),
  /** Asks to come in with a character, or says "I am back" with the same one. The character travels without its rules: the game master has them. */
  z.object({ t: z.literal('ask'), dataPackVersion: z.string().min(1).max(80), character: characterDocument }),
  /** Leaves the session, or takes a request back. */
  z.object({ t: z.literal('leave') }),
  /**
   * What a member asks for their own Pokémon in the fight. `id` tells this
   * intent from every other the device sent: one that arrives twice is
   * carried out once. `round` is the round it was made for: late, it is not
   * carried out in the next.
   */
  z.object({ t: z.literal('intent'), id: documentId, round: whole(1, 100_000), intent }),
  /** A change asked of a sheet outside a fight. `id` tells it from every other the device sent: one that arrives twice is made once. */
  z.object({ t: z.literal('change'), id: documentId, change: sheetChange }),
])

export type GuestMessage = z.infer<typeof guestMessage>

/** Why a player is not let in. */
export const REFUSALS = [
  /** The two apps do not speak the same version of these messages. */
  'version',
  /** The two apps do not carry the same game data. */
  'other-data',
  /** The character was made for another campaign. */
  'other-campaign',
  /** The character does not pass its campaign's rules. */
  'invalid',
  /** That character is in the session already, from another device; or this device already brought another. */
  'already-in',
  /** The party is full (decision 121). */
  'full',
  /** The game master said no. */
  'declined',
] as const

export type Refusal = (typeof REFUSALS)[number]

const member = z.object({
  character: characterDocument,
  /** Whether its player's device is connected right now. */
  present: z.boolean(),
  /** Whether it is resting at a Pokémon Center: its player may choose its Ability and its moves again, once. */
  resting: z.boolean(),
  /**
   * How its form may change now (decision 389): `free` while its campaign lets forms change freely, or the forms the game master
   * offered it, once (`null` its species' own). Nothing when it may not.
   */
  forms: z.union([z.literal('free'), z.array(dataId.nullable()).max(64)]).optional(),
})

/** The party as every member sees it. */
export const party = z.object({
  /** One more each time the party changes: a member can tell a newer state from an older one. */
  revision: whole(0, 1_000_000_000),
  campaign: z.object({ id: documentId, name: z.string().min(1).max(60) }),
  /** The id of the character of the member this was sent to. */
  you: documentId,
  members: z.array(member).max(PARTY_MAX),
})

export type Party = z.infer<typeof party>

/** What a character is awarded at the end of an encounter (decisions 4, 130 and 134). */
export const rewards = z.object({
  encounter: z.string().min(1).max(60),
  exp: whole(0, 1_000_000),
  money: whole(0, 999_999_999),
  /** The level before and after, when the EXP took the character past one (decision 161). */
  level: z.object({ from: whole(1, 100), to: whole(1, 100) }).optional(),
})

export type Rewards = z.infer<typeof rewards>

/** The most kinds of item one grant gives or takes. */
export const GRANTED_ITEMS_MAX = 50

/** What the game master gave a character, or took from it, by hand (decisions 5 and 170). */
export const granted = z.object({
  exp: whole(0, 1_000_000),
  /** Above 0 when given, below when taken. */
  money: z.number().int().min(-999_999_999).max(999_999_999),
  items: z.array(z.object({ item: dataId, quantity: z.number().int().min(-999).max(999) })).max(GRANTED_ITEMS_MAX),
  /** The level before and after, when the EXP took the character past one. */
  level: z.object({ from: whole(1, 100), to: whole(1, 100) }).optional(),
})

export type Granted = z.infer<typeof granted>

/** A track's id: where it comes from, then its name ("bw.pokemon-center"). */
const TRACK_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/
/** A track of the game master's wheel, or its SILENCE (decision 456). A device that does not have the track plays what it would without a pick. */
export const musicPick = z.custom<'silence' | `${string}.${string}`>((value) => typeof value === 'string' && value.length <= 80 && (value === 'silence' || TRACK_ID.test(value)))
/** The game master's music for the players (decisions 455 and 456): for the session, and for the fight being played. None picked, what plays by itself. */
export type MusicPick = z.infer<typeof musicPick>
export const sessionMusic = z.object({ session: musicPick.optional(), fight: musicPick.optional() })
export type SessionMusic = z.infer<typeof sessionMusic>

/** The music without its fight's pick: a pick for a fight lasts as long as the fight. */
export function withoutFightPick(music: SessionMusic | undefined): SessionMusic | undefined {
  if (music?.fight === undefined) return music
  const rest = { ...music }
  delete rest.fight
  return rest
}

/** Why a change asked of a sheet was not made: a word of the rules, for the screen to put into words. */
export const changeRefusal = z.string().min(1).max(40)

/** From the game master to a player. */
export const hostMessage = z.discriminatedUnion('t', [
  /**
   * The campaign being played, with its rules in force and the game data the
   * game master's app carries: the player chooses among their characters made
   * for it, or makes one there and then (decision 128). The same as a
   * creation link holds.
   */
  z.object({ t: z.literal('about'), invitation }),
  /** The request is in front of the game master. */
  z.object({ t: z.literal('waiting') }),
  z.object({ t: z.literal('refused'), reason: z.enum(REFUSALS) }),
  /**
   * The player is in: the state of the party, sent again whenever it changes,
   * with the fight being played when one is on. A party told without a fight
   * means none is on.
   */
  z.object({ t: z.literal('party'), party, fight: playerFight.optional(), music: sessionMusic.optional() }),
  /** The game master took the player out of the session (decision 123). */
  z.object({ t: z.literal('removed') }),
  /** The fight as it now stands, between two changes of the party; nothing once it is over and closed. */
  z.object({ t: z.literal('fight'), fight: playerFight.nullable() }),
  /** What became of an intent: carried out, or why not. */
  z.object({ t: z.literal('intentAnswer'), id: documentId, refused: intentRefusal.optional() }),
  /** An encounter is over: what the member's character was awarded, and the levels it went through. Its copy follows with the party. */
  z.object({ t: z.literal('rewards'), rewards }),
  /** What became of a change asked of a sheet: made, or why not. */
  z.object({ t: z.literal('changeAnswer'), id: documentId, refused: changeRefusal.optional() }),
  /** The game master gave the member's character something, or took something from it. Its copy follows with the party. */
  z.object({ t: z.literal('granted'), granted }),
  /** The game master picked the music, for the session or the fight (decision 456). It also goes with every party. */
  z.object({ t: z.literal('music'), music: sessionMusic }),
])

export type HostMessage = z.infer<typeof hostMessage>

/** A message as it travels: its fields and the version of these messages it was made for. */
export function encodeMessage(message: GuestMessage | HostMessage): unknown {
  return { p: SESSION_VERSION, ...message }
}

export type DecodedMessage<T> = { ok: true; message: T } | { ok: false; reason: 'malformed' | 'version' }

function decode<T>(schema: z.ZodType<T>, body: unknown): DecodedMessage<T> {
  if (typeof body !== 'object' || body === null) return { ok: false, reason: 'malformed' }
  if ((body as { p?: unknown }).p !== SESSION_VERSION) return { ok: false, reason: 'version' }
  const message = schema.safeParse(body)
  return message.success ? { ok: true, message: message.data } : { ok: false, reason: 'malformed' }
}

export const decodeGuestMessage = (body: unknown): DecodedMessage<GuestMessage> => decode(guestMessage, body)
export const decodeHostMessage = (body: unknown): DecodedMessage<HostMessage> => decode(hostMessage, body)
