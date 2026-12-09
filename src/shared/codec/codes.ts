/**
 * The two codes of Denborn (DECISIONS.md 2.1; spec sections 3 and 5).
 *
 * A **creation code** carries a campaign's identity and its rules: it is the
 * end of the link a GM sends, and lets a player create a character with the
 * GM offline. A **character code** carries a whole character, but only names
 * its campaign and rules version; it is what a QR code holds.
 *
 * A code is a tag, a format number, a dot, then the packed fields in a fixed
 * order: "dnr1.…" for rules, "dnc1.…" for a character. In a QR code the same
 * code is written in capitals ("DNC1.…", see `qrForm`), which QR codes store
 * more densely; both forms are read alike. Reading one never
 * trusts it: it is unpacked within a size limit, rebuilt, then passed through
 * the same schema as a file. Whether its content obeys the rules and the game
 * data is the business of src/domain, as for any document.
 */
import { z } from 'zod'
import { CLASS_IDS } from '../../game-rules/classes.ts'
import type { CampaignDocument } from '../schema/campaign.ts'
import { CHARACTER_KIND, CHARACTER_SCHEMA_VERSION, type CharacterDocument, characterDocument } from '../schema/character.ts'
import { documentId } from '../schema/common.ts'
import { type CampaignLook, ICON_KINDS, campaignLook } from '../schema/look.ts'
import { type CampaignRules, FORMS_RULES, ROLES_BEFORE, campaignRules, classesAfterRoles } from '../schema/rules.ts'
import { fromBase32, fromBase64Url, pack, toBase32, unpackBytes } from './packing.ts'
import { maskToNumbers, numbersToMask } from './species-mask.ts'

/**
 * Each kind of code has its own format number. Rules went to 2 with roles and
 * move groups (decisions 310 and 315), to 3 with the rule on forms
 * (decision 389), one more field, and to 4 with the objects a campaign gives
 * and its look (decisions 573 and 578), one more field of the rules and one
 * beside them, the common moves, item packs and move groups leaving their
 * places empty; and to 5 with the classes (decision 610), one more field, the
 * roles leaving theirs empty: a class added later needs 6, since an older app
 * could not tell what it is. Characters went to 2 with their play
 * record (decision 328), two fields at the end, to 3 with the moves they
 * sketched (decision 386), one more, to 4 with their uses of the moves an
 * evolution counts (decisions 397 and 398), one more, to 5 with their form
 * and what the evolutions of three forms count (decisions 389, 428 and 430),
 * three more, to 6 with the G-Max Factor (decision 563), one more, and to 7
 * with their class (decision 621), one more, RIP being a status an older app
 * does not know (decision 634).
 */
const RULES_FORMAT = 5
const CHARACTER_FORMAT = 7
const RULES_TAG = 'dnr'
const CHARACTER_TAG = 'dnc'
/** Longest code read, in characters, and the most it may inflate to, in bytes. */
const MAX_CODE_LENGTH = 200_000
const MAX_INFLATED = 400_000

export type CodeResult<T> =
  | { ok: true; value: T }
  /** Not a code of this kind. */
  | { ok: false; reason: 'not-this-kind' }
  /** Made by a newer version of the app. */
  | { ok: false; reason: 'newer-version' }
  /** Cut short, mistyped or otherwise unreadable. */
  | { ok: false; reason: 'damaged' }
  /** Readable, but names a species this app's game data does not have. */
  | { ok: false; reason: 'unknown-species'; number: number }

/** What a creation code carries: enough to create a character for a campaign. */
export const invitation = z.object({
  campaign: z.object({ id: documentId, name: z.string().min(1).max(60) }),
  dataPackVersion: z.string().min(1).max(80),
  rules: campaignRules,
  /** The campaign's look (decision 573), for the device it is told to; a code made before campaigns had one has none. */
  look: campaignLook.optional(),
})

export type Invitation = z.infer<typeof invitation>

/** What a creation link of a campaign holds, as the campaign stands: its rules in force and its look. Nothing for a campaign without rules, which no campaign read by the app is. */
export function invitationOf(campaign: Pick<CampaignDocument, 'id' | 'name' | 'look' | 'rulesHistory'>, dataPackVersion: string): Invitation | undefined {
  const rules = campaign.rulesHistory.at(-1)
  return rules && { campaign: { id: campaign.id, name: campaign.name }, dataPackVersion, rules, look: campaign.look }
}

/** The species a code needs to know: each one's id and National Pokédex number. */
export type SpeciesIndex = Readonly<Record<string, { id: string; num: number }>>

/**
 * The fields of a code as a list, or why the text is not such a code. The
 * text may be the code alone or a link that ends with it after a "#", as a
 * scanned QR code or a pasted link gives.
 */
function open(text: string, tag: string, newest: number): CodeResult<{ format: number; fields: unknown[] }> {
  if (text.length > MAX_CODE_LENGTH) return { ok: false, reason: 'damaged' }
  const trimmed = text.trim()
  const code = trimmed.slice(trimmed.lastIndexOf('#') + 1)
  const match = /^([a-z]+|[A-Z]+)(\d+)\.(.*)$/s.exec(code)
  if (!match || match[1]?.toLowerCase() !== tag) return { ok: false, reason: 'not-this-kind' }
  const format = Number(match[2])
  if (format > newest) return { ok: false, reason: 'newer-version' }
  // A tag in capitals marks the QR form, whose payload is in base 32.
  const payload = match[3] ?? ''
  const bytes = match[1] === tag ? fromBase64Url(payload) : fromBase32(payload)
  const fields = unpackBytes(bytes, MAX_INFLATED)
  return Array.isArray(fields) ? { ok: true, value: { format, fields: fields as unknown[] } } : { ok: false, reason: 'damaged' }
}

/**
 * A code as a QR code should hold it: in capitals and digits only, which a
 * QR code stores about a fifth more densely than mixed case. With `origin`,
 * it is a link to the app that ends with the code, so that any camera app
 * can open it.
 */
export function qrForm(code: string, origin = ''): string {
  const match = /^([a-z]+\d+)\.(.*)$/s.exec(code)
  const bytes = match ? fromBase64Url(match[2] ?? '') : undefined
  if (!match || !bytes) throw new Error('Not a code')
  const capitals = `${(match[1] ?? '').toUpperCase()}.${toBase32(bytes)}`
  return origin ? `${origin}/#${capitals}` : capitals
}

// ---------------------------------------------------------------------------
// Creation code
// ---------------------------------------------------------------------------

const NATURES = ['chosen', 'neutral'] as const
const MOVE_ACCESS = ['level-up', 'level-up-tm-tutor-egg'] as const

function rulesToFields(rules: CampaignRules, species: SpeciesIndex): unknown[] {
  const numbers = rules.species.map((id) => species[id]?.num ?? 0).filter((number) => number > 0)
  return [
    rules.version,
    numbersToMask(numbers),
    rules.startingLevel,
    rules.startingMoney,
    NATURES.indexOf(rules.natures),
    MOVE_ACCESS.indexOf(rules.moveAccess),
    // Where the common moves and the game master's item packs were (decision 578): every field keeps its place.
    0,
    0,
    // Where the roles were (decision 610).
    0,
    // Where the move groups were.
    0,
    FORMS_RULES.indexOf(rules.forms),
    rules.items.map((stack) => [stack.item, stack.quantity]),
    // The classes on, one bit each in their order.
    maskOf(CLASS_IDS, rules.classes),
  ]
}

/** A look's fields: the kind of its icon, counted from 1, and what it is of, or two zeros for none; its cutscenes, in their order; its place. */
function lookToFields(look: CampaignLook): unknown[] {
  const icon = look.icon
  return [icon ? ICON_KINDS.indexOf(icon.kind) + 1 : 0, icon ? (icon.kind === 'item' ? icon.item : icon.species) : 0, look.cutscenes, look.scene]
}

/** Rebuilds a look from its fields; as for rules, the schema judges the result. */
function fieldsToLook(fields: unknown): unknown {
  if (!Array.isArray(fields)) return fields
  const [kindNumber, of, cutscenes, scene] = fields as unknown[]
  const kind = typeof kindNumber === 'number' ? ICON_KINDS[kindNumber - 1] : undefined
  const icon = kindNumber === 0 ? undefined : kind === 'item' ? { kind, item: of } : { kind, species: of }
  return { ...(icon ? { icon } : {}), cutscenes, scene }
}

/** The ids of a list that are on, one bit each in the list's order. */
function maskOf<Id extends string>(ids: readonly Id[], on: readonly Id[]): number {
  return on.reduce((mask, id) => mask | (1 << ids.indexOf(id)), 0)
}

/** The ids a mask has on; nothing when it has a bit no id of the list stands for. */
function idsOf<Id extends string>(ids: readonly Id[], mask: unknown): Id[] | undefined {
  if (typeof mask !== 'number' || !Number.isInteger(mask) || mask < 0 || mask >= 2 ** ids.length) return undefined
  return ids.filter((_, at) => (mask & (1 << at)) !== 0)
}

/**
 * Rebuilds rules from their fields, or names the first species number this
 * app's data does not have. Shapes are not checked here: the schema does it
 * afterwards, so a wrong field simply ends as a damaged code.
 */
function fieldsToRules(fields: unknown, format: number, species: SpeciesIndex): { rules: unknown } | { unknownSpecies: number } {
  if (!Array.isArray(fields)) return { rules: undefined }
  // The seventh, eighth and tenth fields held the common moves, the item packs and the move groups, which no rules have any more (decision 579).
  const [version, mask, startingLevel, startingMoney, natures, moveAccess, , , roles, , forms, items, classes] = fields as unknown[]
  const numbers = typeof mask === 'string' ? maskToNumbers(mask) : undefined
  if (!numbers) return { rules: undefined }
  const byNumber = new Map(Object.values(species).map((entry) => [entry.num, entry.id]))
  const unknown = numbers.find((number) => !byNumber.has(number))
  if (unknown !== undefined) return { unknownSpecies: unknown }
  const rules = {
    version,
    species: numbers.map((number) => byNumber.get(number)),
    startingLevel,
    startingMoney,
    natures: NATURES[natures as number],
    moveAccess: MOVE_ACCESS[moveAccess as number],
    // A code made before the classes has those its roles make (decision 630); one of the first format was made before roles, and has none.
    classes: format >= 5 ? idsOf(CLASS_IDS, classes) : format < 2 ? [] : classesAfterRoles(idsOf(ROLES_BEFORE, roles)),
    // A code made before the rule on forms has none: forms change freely, as they did (decision 389).
    forms: format < 3 ? 'free' : FORMS_RULES[forms as number],
    // One made before campaigns gave objects gives none (decision 578).
    items: format < 4 ? [] : Array.isArray(items) ? (items as unknown[]).map((stack) => stackOf(stack)) : items,
  }
  return { rules }
}

function stackOf(fields: unknown): unknown {
  const [item, quantity] = Array.isArray(fields) ? (fields as unknown[]) : []
  return { item, quantity }
}

export function encodeCreationCode(invite: Invitation, species: SpeciesIndex): string {
  return `${RULES_TAG}${RULES_FORMAT}.${pack([invite.dataPackVersion, invite.campaign.id, invite.campaign.name, rulesToFields(invite.rules, species), invite.look ? lookToFields(invite.look) : 0])}`
}

export function decodeCreationCode(text: string, species: SpeciesIndex): CodeResult<Invitation> {
  const opened = open(text, RULES_TAG, RULES_FORMAT)
  if (!opened.ok) return opened
  // A code made before campaigns had a look (decision 573) names none.
  const [dataPackVersion, id, name, rulesFields, lookFields = 0] = opened.value.fields
  const rebuilt = fieldsToRules(rulesFields, opened.value.format, species)
  if ('unknownSpecies' in rebuilt) return { ok: false, reason: 'unknown-species', number: rebuilt.unknownSpecies }
  const look = opened.value.format < 4 || lookFields === 0 ? {} : { look: fieldsToLook(lookFields) }
  const parsed = invitation.safeParse({ campaign: { id, name }, dataPackVersion, rules: rebuilt.rules, ...look })
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, reason: 'damaged' }
}

// ---------------------------------------------------------------------------
// Character code
// ---------------------------------------------------------------------------

const GENDERS = ['M', 'F', 'N'] as const
const ATTRIBUTES = ['strength', 'dexterity', 'endurance', 'perception', 'charisma', 'intelligence'] as const
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const

const listOf = <K extends string>(keys: readonly K[], values: Record<K, number>): number[] => keys.map((key) => values[key])
const recordOf = (keys: readonly string[], values: unknown): unknown =>
  Array.isArray(values) ? Object.fromEntries(keys.map((key, index) => [key, (values as unknown[])[index]])) : values

/** The whole character, without the rules a file would carry: a code only names them. */
export function encodeCharacterCode(character: CharacterDocument): string {
  const condition = character.condition
  return `${CHARACTER_TAG}${CHARACTER_FORMAT}.${pack([
    character.id,
    character.revision,
    character.dataPackVersion,
    character.campaign.id,
    character.campaign.name,
    character.campaign.rulesVersion,
    character.species,
    character.nickname,
    GENDERS.indexOf(character.gender),
    character.level,
    character.exp,
    character.nature ?? 0,
    character.ability,
    listOf(ATTRIBUTES, character.attributes.creation),
    listOf(ATTRIBUTES, character.attributes.gained),
    listOf(STATS, character.ivs),
    listOf(STATS, character.evs),
    character.moves.map((slot) => [slot.id, slot.ppUps, slot.pp]),
    character.heldItem ?? 0,
    character.bag.map((stack) => [stack.item, stack.quantity]),
    character.money,
    character.hp,
    character.status ?? 0,
    condition.state === 'standing' ? 0 : condition.state === 'dead' ? -1 : condition.stacks,
    character.createdOn ?? 0,
    character.sessionSeconds ?? 0,
    character.sketched ?? 0,
    character.moveUses?.map((counted) => [counted.move, counted.uses]) ?? 0,
    character.form ?? 0,
    character.critsInOneFight ?? 0,
    character.recoilTaken ?? 0,
    character.gigantamaxFactor ? 1 : 0,
    character.class ?? 0,
  ])}`
}

export function decodeCharacterCode(text: string): CodeResult<CharacterDocument> {
  const opened = open(text, CHARACTER_TAG, CHARACTER_FORMAT)
  if (!opened.ok) return opened
  const [
    id,
    revision,
    dataPackVersion,
    campaignId,
    campaignName,
    rulesVersion,
    species,
    nickname,
    gender,
    level,
    exp,
    nature,
    ability,
    creation,
    gained,
    ivs,
    evs,
    moves,
    heldItem,
    bag,
    money,
    hp,
    status,
    condition,
    // A code of the first format was made before the play record: it has none.
    createdOn = 0,
    sessionSeconds = 0,
    // One of the first two was made before Sketch kept what it copies.
    sketched = 0,
    // One of the first three, before an evolution counted the uses of a move.
    moveUses = 0,
    // One of the first four, before forms.
    form = 0,
    critsInOneFight = 0,
    recoilTaken = 0,
    // One of the first five, before the G-Max Factor.
    gigantamaxFactor = 0,
    // One of the first six, before the classes: it has none (decision 629).
    characterClass = 0,
  ] = opened.value.fields
  const absent = (value: unknown): unknown => (value === 0 ? undefined : value)
  const parsed = characterDocument.safeParse({
    kind: CHARACTER_KIND,
    schemaVersion: CHARACTER_SCHEMA_VERSION,
    id,
    revision,
    dataPackVersion,
    campaign: { id: campaignId, name: campaignName, rulesVersion },
    species,
    nickname,
    gender: GENDERS[gender as number],
    level,
    exp,
    nature: absent(nature),
    ability,
    attributes: { creation: recordOf(ATTRIBUTES, creation), gained: recordOf(ATTRIBUTES, gained) },
    ivs: recordOf(STATS, ivs),
    evs: recordOf(STATS, evs),
    moves: Array.isArray(moves)
      ? (moves as unknown[]).map((slot) => {
          const [move, ppUps, pp] = Array.isArray(slot) ? (slot as unknown[]) : []
          return { id: move, ppUps, pp }
        })
      : moves,
    heldItem: absent(heldItem),
    bag: Array.isArray(bag) ? (bag as unknown[]).map((stack) => stackOf(stack)) : bag,
    money,
    hp,
    status: absent(status),
    condition: condition === 0 ? { state: 'standing' } : condition === -1 ? { state: 'dead' } : { state: 'downed', stacks: condition },
    createdOn: absent(createdOn),
    sessionSeconds: absent(sessionSeconds),
    sketched: absent(sketched),
    moveUses: Array.isArray(moveUses)
      ? (moveUses as unknown[]).map((counted) => {
          const [move, uses] = Array.isArray(counted) ? (counted as unknown[]) : []
          return { move, uses }
        })
      : absent(moveUses),
    form: absent(form),
    critsInOneFight: absent(critsInOneFight),
    recoilTaken: absent(recoilTaken),
    gigantamaxFactor: gigantamaxFactor === 1 ? true : absent(gigantamaxFactor),
    class: absent(characterClass),
  })
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, reason: 'damaged' }
}
