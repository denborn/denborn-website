/**
 * The forms the Pokémon of the game data take inside a fight (decision 383):
 * those an Ability or a move brings, which the engine reaches by itself. A
 * form an item brings (a Mega Stone, an orb) is none of them, and neither is a
 * Mega Evolution a move brings: nothing in Denborn changes a Pokémon that way.
 * The engine brings a few others by itself that its records do not say it
 * does (Terapagos's Terastal Form, the crowned Zacian and Zamazenta): those
 * are in by the owner's ruling, checked both ways (decisions 383 and 412).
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

export interface FightForm<Entry extends FormRecord> {
  entry: Entry
  /** The id of the playable Pokémon it is a form of. */
  of: string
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
    return [{ entry, of: toId(from), spriteFile: `${toId(entry.baseSpecies)}-${toId(entry.forme)}` }]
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
