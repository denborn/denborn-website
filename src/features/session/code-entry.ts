/**
 * The code's cells on the join screen (decision 357): what stands in them
 * after something was typed or pasted. Pure.
 */
import { ROOM_CODE_LENGTH, joinCodeIn } from '../../shared/protocol/room-code.ts'

/** What comes before a join code in a link: the tag of Denborn's codes, any version of it. */
const TAG = /^DNJ\d+\./i

/**
 * The symbols in the cells once `text` was typed or pasted into them: a join
 * code or a join link gives its code; anything else gives its letters and
 * digits, in capitals, as many as there are cells. Whether they make a code
 * is said when the player asks to join.
 */
export function typedCode(text: string): string {
  const whole = joinCodeIn(text)
  if (whole !== undefined) return whole
  // A link whose code is mistyped still gives what follows its "#", not the letters of its address.
  const tail = text.slice(text.lastIndexOf('#') + 1).trim().replace(TAG, '')
  return tail
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH)
}

/** The cells, one symbol each, empty past what was typed. */
export function cellsOf(code: string): string[] {
  return Array.from({ length: ROOM_CODE_LENGTH }, (_, place) => code.charAt(place))
}

/** Whether every cell holds a symbol: JOIN can then be asked. */
export function isFull(code: string): boolean {
  return code.length >= ROOM_CODE_LENGTH
}
