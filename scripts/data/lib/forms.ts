/**
 * The forms the Pokémon of the game data take inside a fight (decision 383):
 * those an Ability or a move brings, which the engine reaches by itself. A
 * form an item brings (a Mega Stone, an orb) is none of them, and neither is a
 * Mega Evolution a move brings: nothing in Denborn changes a Pokémon that way.
 * Pure: the engine's records are handed in.
 */
import { toId } from './texts.ts'

/** What the engine says of a form: enough to tell whether a fight can bring it, and of which Pokémon. */
export interface FormRecord {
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

/** The forms a fight can bring of the playable Pokémon, in the order of the records. */
export function fightForms<Entry extends FormRecord>(records: readonly Entry[], playable: ReadonlySet<string>): FightForm<Entry>[] {
  return records.flatMap((entry) => {
    const from = Array.isArray(entry.battleOnly) ? entry.battleOnly[0] : entry.battleOnly
    const brought = entry.requiredAbility !== undefined || entry.requiredMove !== undefined
    if (from === undefined || !brought || entry.isMega || entry.isPrimal || !playable.has(toId(from))) return []
    return [{ entry, of: toId(from), spriteFile: `${toId(entry.baseSpecies)}-${toId(entry.forme)}` }]
  })
}
