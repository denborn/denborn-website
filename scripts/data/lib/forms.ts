/**
 * The forms of the Pokémon of the game data, each sorted by what the engine's
 * own records say of it (decision 389): a form taken for life, one that only
 * looks different, one that can be changed, one an item or a move gives, one a
 * fight brings. Nothing is sorted by a list kept by hand: the only lists are
 * the owner's rulings, on what is left out (decisions 2, 390, 423, 424 and
 * those of 2026-12-04) and on what a fight brings that the records do not say
 * anything brings (decisions 383 and 412), each checked both ways.
 *
 * The forms a fight brings are those an Ability or a move brings, which the
 * engine reaches by itself. A form an item brings inside a fight (a Mega Stone,
 * an orb) is none of them, and neither is a Mega Evolution a move brings.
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

/** How a form is taken (decision 389). A female form, which follows the gender (decision 409), is sorted apart. */
export type FormKind = 'life' | 'looks' | 'change' | 'item' | 'move' | 'fight'

/** The owner's decision that leaves a form out of the game data, by the form's id. */
export interface FormOutRuling {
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
}

export interface FormsSorted<Entry extends SortRecord> {
  forms: SortedForm<Entry>[]
  /** The forms left out, each with the decision that leaves it out. */
  out: { entry: Entry; decision: number }[]
  problems: string[]
}

/** Decision 390: Mega, Primal and Gigantamax are not in, and come later. */
const LATER = 390
const isGigantamax = (entry: SortRecord): boolean => entry.forme.endsWith('Gmax')
/** The engine flags most Mega forms; those it does not (some of Legends: Z-A's) still bear the name and must be ruled. */
const namedMega = (entry: SortRecord): boolean => /\bMega\b/.test(entry.forme)

/**
 * Every form of the species of the game data, sorted by the engine's fields in
 * this order: a fight brings it (`battleOnly`), an item gives it
 * (`requiredItem(s)`), a move gives it (`requiredMove`), it can be changed
 * (`changesFrom`), it only looks different (`cosmeticFormes`), else it is for
 * life. The build stops on a form it cannot sort: a Mega form the engine does
 * not flag, a form of another kind of nonstandard than "Past", a form a fight
 * brings by an item, unless a ruling leaves it out or brings it in; and on a
 * ruling that answers nothing.
 */
export function sortForms<Entry extends SortRecord>(
  records: readonly Entry[],
  species: ReadonlySet<string>,
  rulings: { fightForms?: Readonly<Record<string, FightFormRuling>>; formsOut?: Readonly<Record<string, FormOutRuling>> },
): FormsSorted<Entry> {
  const ruledOut = rulings.formsOut ?? {}
  const ruledIn = rulings.fightForms ?? {}
  const forms: SortedForm<Entry>[] = []
  const out: { entry: Entry; decision: number }[] = []
  const problems: string[] = []
  const answered = new Set<string>()
  const ofPlayable = records.filter((entry) => entry.forme !== '' && species.has(toId(entry.baseSpecies)))

  for (const entry of ofPlayable) {
    const of = toId(entry.baseSpecies)
    const ruling = ruledOut[entry.id]
    const flaggedOut = entry.isMega === true || entry.isPrimal === true || isGigantamax(entry)
    if (ruling) {
      answered.add(entry.id)
      if (flaggedOut) problems.push(`The ruling leaving out ${entry.id} is not needed: the engine flags it as a Mega, Primal or Gigantamax form`)
      out.push({ entry, decision: ruling.decision })
      continue
    }
    if (flaggedOut) {
      out.push({ entry, decision: LATER })
      continue
    }
    if (namedMega(entry)) {
      problems.push(`${entry.id} is a Mega form the engine does not flag: no decision says whether it is in`)
      continue
    }
    if (entry.isNonstandard != null && entry.isNonstandard !== 'Past') {
      problems.push(`${entry.id} is flagged "${entry.isNonstandard}" by the engine: no decision says whether it is in`)
      continue
    }
    const fight = takenFrom(entry)
    if (fight !== undefined) {
      if (broughtByItself(entry) || entry.id in ruledIn) forms.push({ entry, kind: 'fight', of, from: toId(fight) })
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
  // A fight form is brought from a Pokémon of the game data: a species, or a form that is in.
  const inData = new Set([...species, ...forms.map((form) => form.entry.id)])
  return {
    forms: forms.filter((form) => {
      const known = inData.has(form.from)
      if (!known) problems.push(`${form.entry.id} is taken from ${form.from}, which is not in the game data`)
      return known
    }),
    out,
    problems: [...problems, ...fightFormProblems(records, inData, ruledIn)],
  }
}
