/**
 * A move used outside a fight (decision 680): from the session's MOVES, a
 * character on its feet spends one PP of a move it knows, as a fight would.
 * What the move does then is the game master's to say.
 *
 * The level-100 Fighter's Limitless struggle works here too (decisions 617,
 * 657 and 682): a move with no PP left is used all the same, for a share of
 * its maximum HP in place of the PP.
 */
import type { DataPack } from '../data/types.ts'
import { LIMITLESS_STRUGGLE_SHARE } from '../game-rules/class-features.ts'
import { featuresOf } from '../game-rules/classes.ts'
import type { CharacterDocument } from '../shared/schema/character.ts'
import { type Changed, revised } from './changed.ts'
import { maxHpOf } from './character-check.ts'

export type MoveUseProblem =
  /** Downed or dead: only a character on its feet acts. */
  | 'cannot-act'
  /** It does not know that move. */
  | 'not-known'
  /** The move has no PP left. */
  | 'no-pp'
  /**
   * Limitless struggle would take its last HP. OWNER_DECISION_REQUIRED: in a fight it then falls (decision 657), but
   * nothing says what a character at 0 HP outside a fight is. Until it is ruled, the use is refused.
   */
  | 'would-fall'

/** What a use of the move costs outside a fight: a PP of it, or, for a move with none left that Limitless struggle uses, HP. */
export type MoveUseCost = { pp: 1 } | { hp: number }

/** What using the move now would cost the character; nothing for a move it does not know or cannot pay for. */
export function moveUseCost(character: CharacterDocument, move: string, pack: DataPack): MoveUseCost | undefined {
  const slot = character.moves.find((known) => known.id === move)
  if (!slot) return undefined
  if (slot.pp > 0) return { pp: 1 }
  const maxHp = maxHpOf(character, pack)
  if (maxHp === undefined || !featuresOf(character).includes('limitlessstruggle')) return undefined
  // As in a fight: a share of its maximum HP, rounded down, at least 1.
  return { hp: Math.max(1, Math.floor(maxHp / LIMITLESS_STRUGGLE_SHARE)) }
}

/** Whether the character can use the move now, outside a fight: nothing when it can, else why not. */
export function moveUseProblem(character: CharacterDocument, move: string, pack: DataPack): MoveUseProblem | undefined {
  if (character.condition.state !== 'standing') return 'cannot-act'
  if (!character.moves.some((known) => known.id === move)) return 'not-known'
  const cost = moveUseCost(character, move, pack)
  if (!cost) return 'no-pp'
  if ('hp' in cost && cost.hp >= character.hp) return 'would-fall'
  return undefined
}

/** The character once it used the move: one PP less on that move or, with Limitless struggle, the HP it costs; nothing else changed. */
export function withMoveUsed(character: CharacterDocument, move: string, pack: DataPack): Changed<MoveUseProblem> {
  const problem = moveUseProblem(character, move, pack)
  const cost = moveUseCost(character, move, pack)
  if (problem || !cost) return { ok: false, problem: problem ?? 'no-pp' }
  if ('hp' in cost) return { ok: true, character: revised(character, { hp: character.hp - cost.hp }) }
  return { ok: true, character: revised(character, { moves: character.moves.map((slot) => (slot.id === move ? { ...slot, pp: slot.pp - 1 } : slot)) }) }
}
