/** What both forms of a sheet, on screen and on paper, are drawn from, and the few things they say alike. */
import type { DataPack } from '../../data/types.ts'
import type { SheetNumbers } from '../../domain/sheet.ts'
import type { Language } from '../../i18n/index.ts'
import type { Messages } from '../../i18n/en.ts'
import { encodeCharacterCode, qrForm } from '../../shared/codec/codes.ts'
import type { CharacterDocument } from '../../shared/schema/character.ts'

/** The Agony stacks a downed Pokémon starts with (Agony rule 1): how many its badge counts out of. */
export const AGONY_STACKS = 3

export interface SheetView {
  pack: DataPack
  character: CharacterDocument
  /** Its stats and the other numbers worked out from it. */
  numbers: SheetNumbers
  language: Language
  messages: Messages
}

/** A type's name in the app's language; the data pack's own word when it has no such type. */
export function typeName(pack: DataPack, type: string, language: Language): string {
  return pack.types[type.toLowerCase()]?.name[language] ?? type
}

/** The link a character's QR code holds: the app's address with the whole character after the "#". */
export function characterLink(character: CharacterDocument, origin: string): string {
  return qrForm(encodeCharacterCode(character), origin)
}

/** Its time in sessions as the games show play time (decision 328): hours, then minutes, "3:20". */
export function playTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

/** A day of its play record as the language writes a date: "20 Nov 2026", « 20 nov. 2026 ». */
export function dayText(day: string, language: Language): string {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(year, month - 1, date))
}
