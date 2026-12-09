/**
 * A session's party as a member reads it (decision 367): everyone in it in
 * the order of their names, and what of each one's sheet the member may open.
 * Pure.
 */
import type { CharacterDocument } from '../../shared/schema/character.ts'

/** The tabs of a sheet, as `CharacterSheet` names them. */
type Tab = 'bag' | 'profile' | 'class' | 'moves' | 'species' | 'share'

/** The characters in the order of their names, as the language sorts them; two of one name keep the party's order. */
export function byName<Member extends { character: Pick<CharacterDocument, 'nickname'> }>(members: readonly Member[], language: string): Member[] {
  return [...members].sort((one, other) => one.character.nickname.localeCompare(other.character.nickname, language, { sensitivity: 'base' }))
}

/** Whether a member may open a character's Bag: their own, or that of a teammate who is downed or dead (decision 175). */
export function bagIsOpenTo(reader: string, of: Pick<CharacterDocument, 'id' | 'condition'>): boolean {
  return of.id === reader || of.condition.state !== 'standing'
}

/**
 * The tabs a member has of a character's sheet during a session, in the
 * bar's order (decision 369): their own sheet whole; a teammate's without the
 * ways to take it elsewhere, and without its Bag while it stands. Its class is
 * every reader's to see; the sheet leaves it out of a character that has none.
 */
export function sheetTabsFor(reader: string, of: Pick<CharacterDocument, 'id' | 'condition'>): Tab[] {
  const own = of.id === reader
  return ['profile', 'class', 'moves', 'species', ...(bagIsOpenTo(reader, of) ? (['bag'] as const) : []), ...(own ? (['share'] as const) : [])]
}
