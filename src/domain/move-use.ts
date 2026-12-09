/**
 * A move used outside a fight (decision 680): from the session's MOVES, a
 * character on its feet spends one PP of a move it knows, as a fight would.
 * What the move does then is the game master's to say. This is the one rule
 * of it: the level-100 Fighter's Limitless struggle, which uses a move with no
 * PP left for some of its HP (decisions 617 and 657), comes here with the
 * classes.
 */
import type { CharacterDocument } from '../shared/schema/character.ts'
import { type Changed, revised } from './changed.ts'

export type MoveUseProblem =
  /** Downed or dead: only a character on its feet acts. */
  | 'cannot-act'
  /** It does not know that move. */
  | 'not-known'
  /** The move has no PP left. */
  | 'no-pp'

/** Whether the character can use the move now, outside a fight: nothing when it can, else why not. */
export function moveUseProblem(character: CharacterDocument, move: string): MoveUseProblem | undefined {
  if (character.condition.state !== 'standing') return 'cannot-act'
  const slot = character.moves.find((known) => known.id === move)
  if (!slot) return 'not-known'
  if (slot.pp === 0) return 'no-pp'
  return undefined
}

/** The character once it used the move: one PP less on that move, and nothing else changed. */
export function withMoveUsed(character: CharacterDocument, move: string): Changed<MoveUseProblem> {
  const problem = moveUseProblem(character, move)
  if (problem) return { ok: false, problem }
  return { ok: true, character: revised(character, { moves: character.moves.map((slot) => (slot.id === move ? { ...slot, pp: slot.pp - 1 } : slot)) }) }
}
