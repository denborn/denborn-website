/**
 * A character's play record (decision 328): the day it was created and the
 * time it spent joined to live sessions, counted on its player's device. It
 * is no change of the character: two copies that differ only there are the
 * same sheet, its revision does not move, and when two copies meet (a copy
 * the game master's side gives back, a file brought in) the record is kept
 * rather than lost.
 */
import { sameValue } from '../shared/same-value.ts'
import type { CharacterDocument } from '../shared/schema/character.ts'

/** The most seconds a record holds, as the saved format bounds it. */
const MOST_SECONDS = 999_999_999

function withoutPlayRecord(character: CharacterDocument): Partial<CharacterDocument> {
  const bare: Partial<CharacterDocument> = { ...character }
  delete bare.createdOn
  delete bare.sessionSeconds
  return bare
}

/** Whether two copies are the same sheet, whatever their play records. */
export function sameSheet(one: CharacterDocument, other: CharacterDocument): boolean {
  return sameValue(withoutPlayRecord(one), withoutPlayRecord(other))
}

/**
 * The copy coming in, with the play record kept: the day it was created as
 * the device knew it first, and the longer of the two times, since each copy
 * counted the same sessions until they parted.
 */
export function withPlayRecordKept(kept: CharacterDocument | undefined, incoming: CharacterDocument): CharacterDocument {
  const createdOn = kept?.createdOn ?? incoming.createdOn
  const seconds = Math.max(kept?.sessionSeconds ?? 0, incoming.sessionSeconds ?? 0)
  const record = { ...(createdOn === undefined ? {} : { createdOn }), ...(seconds > 0 ? { sessionSeconds: seconds } : {}) }
  return { ...withoutPlayRecord(incoming), ...record } as CharacterDocument
}

/** The character with some more seconds in sessions. */
export function withSessionTime(character: CharacterDocument, seconds: number): CharacterDocument {
  if (seconds <= 0) return character
  return { ...character, sessionSeconds: Math.min(MOST_SECONDS, (character.sessionSeconds ?? 0) + Math.floor(seconds)) }
}

/** The whole seconds from one moment to another, in milliseconds since 1970; none when the clock went back. */
export function secondsBetween(since: number, now: number): number {
  return Math.max(0, Math.floor((now - since) / 1000))
}

/** A day as the record keeps it, `YYYY-MM-DD`, in the device's own time zone. */
export function dayOf(date: Date): string {
  const two = (value: number): string => String(value).padStart(2, '0')
  return `${String(date.getFullYear()).padStart(4, '0')}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}
