/**
 * The forms of the Pokémon of the game data, each sorted by what the engine's
 * own records say of it (decision 389): a form taken for life, one that only
 * looks different, one that can be changed, one an item or a move gives, one a
 * fight brings, the Gigantamax form a Dynamax shows. Nothing is sorted by a
 * list kept by hand: the only lists are the owner's rulings, on what is left
 * out (decisions 2, 390, 424, 433 and those of 2026-12-04), on what a fight
 * brings that the records do not say anything brings (decisions 383 and 412)
 * and on the forms only enemies are (decision 567), each checked both ways.
 *
 * `fightForms` gives those an Ability or a move brings, which the engine
 * reaches by itself. A Mega Evolution, a Primal Reversion and an Ultra Burst
 * (decisions 559 to 566) are forms a fight brings too, by an item held or a
 * move known: `sortForms` sorts them so, each with how it is taken.
 * Pure: the engine's records and the rulings are handed in.
 */
import { toId } from './texts.ts'

/** What the engine says of a form: enough to tell whether a fight can bring it, and of which Pokémon. */
export interface FormRecord {
  /** Its own id, as in "castformsunny". */
  id: string
  /** The species it belongs to and the form's own name, as in "Castform" and "Sunny". */
  baseSpecies: string
  forme: string
  /** The Pokémon it is taken from, for a form only a fight brings. */
  battleOnly?: string | string[]
  requiredAbility?: string
  requiredMove?: string
  isMega?: boolean
  isPrimal?: boolean
}

/** How a form a fight brings by an item held or a move known is taken (decisions 559 to 566). */
export type Transform = 'mega' | 'primal' | 'ultra'

/** What the engine says of any form: enough to sort it. */
export interface SortRecord extends FormRecord {
  requiredItem?: string
  requiredItems?: readonly string[]
  /** The Pokémon it is changed from, for a form that can be changed. */
  changesFrom?: string
  /** "Past" for what Scarlet and Violet lack, which is in (DECISIONS.md 2.2); anything else needs a ruling. */
  isNonstandard?: string | null
  /** Whether its species lists it among the forms that only look different (`cosmeticFormes`). */
  cosmetic: boolean
}

export interface FightForm<Entry extends FormRecord> {
  entry: Entry
  /** The id of the species it is a form of. */
  of: string
  /** The id of the Pokémon of the game data it is taken from: its species, or a form of it (Galarian Darmanitan's Zen Mode). */
  from: string
  /** The name of its sprites' files in Showdown's sets: the species' id, a hyphen, then the form's. */
  spriteFile: string
}

/** The owner's ruling that a fight brings a form by itself, the engine's records not saying so, by the form's id. */
export interface FightFormRuling {
  decision: number
  /** What brings it, in the engine. */
  why: string
}

/** The Pokémon a form only a fight brings is taken from: the first of several. */
const takenFrom = (entry: FormRecord): string | undefined => (Array.isArray(entry.battleOnly) ? entry.battleOnly[0] : entry.battleOnly)
/** Whether the engine's records say an Ability or a move brings the form, and it is no Mega or Primal form. */
const broughtByItself = (entry: FormRecord): boolean => (entry.requiredAbility !== undefined || entry.requiredMove !== undefined) && !entry.isMega && !entry.isPrimal

/** The forms a fight can bring of the playable Pokémon, in the order of the records: as the records say, or by a ruling. */
export function fightForms<Entry extends FormRecord>(records: readonly Entry[], playable: ReadonlySet<string>, ruled: Readonly<Record<string, FightFormRuling>> = {}): FightForm<Entry>[] {
  return records.flatMap((entry) => {
    const from = takenFrom(entry)
    if (from === undefined || !(broughtByItself(entry) || entry.id in ruled) || !playable.has(toId(from))) return []
    return [{ entry, of: toId(entry.baseSpecies), from: toId(from), spriteFile: `${toId(entry.baseSpecies)}-${toId(entry.forme)}` }]
  })
}

/** Why a ruled form cannot stand: it names no form only a fight brings of a playable Pokémon, or one the records already bring. */
export function fightFormProblems(records: readonly FormRecord[], playable: ReadonlySet<string>, ruled: Readonly<Record<string, FightFormRuling>>): string[] {
  return Object.keys(ruled).flatMap((id) => {
    const entry = records.find((record) => record.id === id)
    const from = entry && takenFrom(entry)
    if (!entry || from === undefined || !playable.has(toId(from))) return [`The ruling on the form "${id}" answers no form a fight brings of a Pokémon of the game data`]
    return broughtByItself(entry) ? [`The ruling on the form "${id}" is not needed: the engine's records say what brings it`] : []
  })
}

/** The name of a form's sprites' files, as Showdown names its own: its species' id, a hyphen, the form's ("tauros-paldeablaze"). */
export const formSpriteFile = (entry: Pick<FormRecord, 'baseSpecies' | 'forme'>): string => `${toId(entry.baseSpecies)}-${toId(entry.forme)}`

/** The name of the sprites' files of a look an item spent gives (decision 427): its species, its look, its item. */
export const lookSpriteFile = (species: string, look: string, item: string): string => `${species}-${toId(look)}-${item}`

/**
 * How a form is taken (decision 389). A female form, which follows the gender (decision 409), is sorted apart. A
 * Gigantamax form is what a Dynamax shows of a Pokémon with the G-Max Factor (decisions 559 and 563); a form only
 * enemies are is one a ruling names (decision 567).
 */
export type FormKind = 'life' | 'looks' | 'change' | 'item' | 'move' | 'fight' | 'gigantamax' | 'enemy'

/** The owner's decision that leaves a form out of the game data, by the form's id. */
export interface FormOutRuling {
  decision: number
  why: string
}

/** The owner's decision that a form is one only the game master's enemies are (decision 567), by the form's id. */
export interface EnemyFormRuling {
  decision: number
  why: string
}

export interface SortedForm<Entry extends SortRecord> {
  entry: Entry
  kind: FormKind
  /** The id of the species it is a form of. */
  of: string
  /** The id of the Pokémon it is taken from: changed from, given to by an item or a move, or brought from in a fight. */
  from: string
  /** The others it may be brought from in a fight, where the engine names several (Ultra Necrozma from either fusion). */
  alsoFrom?: string[]
  /** For a form a fight brings by an item held or a move known: how it is taken. */
  transform?: Transform
}

export interface FormsSorted<Entry extends SortRecord> {
  forms: SortedForm<Entry>[]
  /** The forms left out, each with the decision that leaves it out. */
  out: { entry: Entry; decision: number }[]
  problems: string[]
}

const isGigantamax = (entry: SortRecord): boolean => entry.forme.endsWith('Gmax')
/** The engine flags most Mega forms; those it does not (some of Legends: Z-A's) still bear the name. */
const namedMega = (entry: SortRecord): boolean => /\bMega\b/.test(entry.forme)
/** Every Pokémon a form only a fight brings is taken from, in the engine's order. */
const takenFromAll = (entry: FormRecord): string[] => (Array.isArray(entry.battleOnly) ? entry.battleOnly : entry.battleOnly === undefined ? [] : [entry.battleOnly])

/**
 * How a form a fight brings by an item or a move is taken, by the engine's flags, or by its name where the engine has
 * no flag: a Mega form of Legends: Z-A it does not flag, and Ultra Necrozma (the engine's own `getDynamaxRequest`
 * tells it by its forme, "Ultra").
 */
function transformOf(entry: SortRecord): Transform | undefined {
  if (entry.isPrimal === true) return 'primal'
  if (entry.isMega === true || namedMega(entry)) return 'mega'
  if (entry.forme === 'Ultra') return 'ultra'
  return undefined
}

/**
 * Every form of the species of the game data, sorted by the engine's fields in
 * this order: a Gigantamax form (its name); a Mega, Primal or Ultra form a fight
 * brings by an item or a move (`transformOf`); a form a ruling says only
 * enemies are; a fight brings it (`battleOnly`); an item gives it
 * (`requiredItem(s)`), a move gives it (`requiredMove`), it can be changed
 * (`changesFrom`), it only looks different (`cosmeticFormes`), else it is for
 * life. The build stops on a form it cannot sort: one of another kind of
 * nonstandard than "Past" ("Future" is in for the Megas of Legends: Z-A,
 * decision 565), a form a fight brings by an item that is no Mega, Primal or
 * Ultra form, unless a ruling leaves it out or brings it in; and on a ruling
 * that answers nothing. `known` holds the Pokémon of the game data built apart
 * (the female forms), which a form may be taken from.
 */
export function sortForms<Entry extends SortRecord>(
  records: readonly Entry[],
  species: ReadonlySet<string>,
  rulings: {
    fightForms?: Readonly<Record<string, FightFormRuling>>
    formsOut?: Readonly<Record<string, FormOutRuling>>
    enemyForms?: Readonly<Record<string, EnemyFormRuling>>
  },
  known: ReadonlySet<string> = new Set(),
): FormsSorted<Entry> {
  const ruledOut = rulings.formsOut ?? {}
  const ruledIn = rulings.fightForms ?? {}
  const ruledEnemy = rulings.enemyForms ?? {}
  const forms: SortedForm<Entry>[] = []
  const out: { entry: Entry; decision: number }[] = []
  const problems: string[] = []
  const answered = new Set<string>()
  const answeredEnemy = new Set<string>()
  const ofPlayable = records.filter((entry) => entry.forme !== '' && species.has(toId(entry.baseSpecies)))

  for (const entry of ofPlayable) {
    const of = toId(entry.baseSpecies)
    const ruling = ruledOut[entry.id]
    if (ruling) {
      answered.add(entry.id)
      out.push({ entry, decision: ruling.decision })
      continue
    }
    const transform = transformOf(entry)
    if (entry.isNonstandard != null && entry.isNonstandard !== 'Past' && !(transform === 'mega' && entry.isNonstandard === 'Future')) {
      problems.push(`${entry.id} is flagged "${entry.isNonstandard}" by the engine: no decision says whether it is in`)
      continue
    }
    if (isGigantamax(entry)) {
      forms.push({ entry, kind: 'gigantamax', of, from: toId(entry.changesFrom ?? entry.baseSpecies) })
      continue
    }
    if (transform) {
      const [first, ...others] = takenFromAll(entry)
      const brought = entry.requiredItem !== undefined || (entry.requiredItems?.length ?? 0) > 0 || entry.requiredMove !== undefined
      if (first === undefined || !brought) problems.push(`${entry.id} is a ${transform} form the engine says no fight, item or move brings`)
      else forms.push({ entry, kind: 'fight', of, from: toId(first), ...(others.length > 0 ? { alsoFrom: others.map(toId) } : {}), transform })
      continue
    }
    if (entry.id in ruledEnemy) {
      answeredEnemy.add(entry.id)
      forms.push({ entry, kind: 'enemy', of, from: of })
      continue
    }
    const [fight, ...others] = takenFromAll(entry)
    if (fight !== undefined) {
      if (broughtByItself(entry) || entry.id in ruledIn) forms.push({ entry, kind: 'fight', of, from: toId(fight), ...(others.length > 0 ? { alsoFrom: others.map(toId) } : {}) })
      else problems.push(`${entry.id} is brought inside a fight by what no rule of Denborn's covers (an item, a gimmick): no decision says whether it is in`)
      continue
    }
    const given = entry.changesFrom ?? entry.baseSpecies
    if (entry.requiredItem !== undefined || (entry.requiredItems?.length ?? 0) > 0) forms.push({ entry, kind: 'item', of, from: toId(given) })
    else if (entry.requiredMove !== undefined) forms.push({ entry, kind: 'move', of, from: toId(given) })
    else if (entry.changesFrom !== undefined) forms.push({ entry, kind: 'change', of, from: toId(entry.changesFrom) })
    else forms.push({ entry, kind: entry.cosmetic ? 'looks' : 'life', of, from: of })
  }

  for (const id of Object.keys(ruledOut)) {
    if (!answered.has(id)) problems.push(`The ruling leaving out "${id}" answers no form of a Pokémon of the game data`)
  }
  for (const id of Object.keys(ruledEnemy)) {
    if (!answeredEnemy.has(id)) problems.push(`The ruling on "${id}" as a form only enemies are answers no form for life of a Pokémon of the game data`)
  }
  // A form is taken from a Pokémon of the game data: a species, a form that is in, or one built apart.
  const inData = new Set([...species, ...known, ...forms.map((form) => form.entry.id)])
  return {
    forms: forms.filter((form) => {
      const missing = [form.from, ...(form.alsoFrom ?? [])].filter((from) => !inData.has(from))
      for (const from of missing) problems.push(`${form.entry.id} is taken from ${from}, which is not in the game data`)
      return missing.length === 0
    }),
    out,
    problems: [...problems, ...fightFormProblems(records, inData, ruledIn)],
  }
}
