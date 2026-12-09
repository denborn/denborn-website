import { describe, expect, it } from 'vitest'
import type { CharacterDocument } from '../shared/schema/character'
import { moveUseProblem, withMoveUsed } from './move-use'
import { newcomer } from './test-pack'

const known = (changes: Partial<CharacterDocument> = {}): CharacterDocument =>
  newcomer({ moves: [{ id: 'tackle', ppUps: 1, pp: 12 }, { id: 'spark', ppUps: 0, pp: 0 }], ...changes })

describe('a move used outside a fight', () => {
  it('spends one PP of that move, and of no other', () => {
    const before = known()
    const result = withMoveUsed(before, 'tackle')
    expect(result).toEqual({ ok: true, character: { ...before, moves: [{ id: 'tackle', ppUps: 1, pp: 11 }, { id: 'spark', ppUps: 0, pp: 0 }], revision: before.revision + 1 } })
    expect(before.moves[0]?.pp).toBe(12)
  })

  it('is refused for a move with no PP left, or one the character does not know', () => {
    expect(withMoveUsed(known(), 'spark')).toEqual({ ok: false, problem: 'no-pp' })
    expect(withMoveUsed(known(), 'ember')).toEqual({ ok: false, problem: 'not-known' })
  })

  it('is refused to a character that is downed or dead', () => {
    expect(moveUseProblem(known({ hp: 0, condition: { state: 'downed', stacks: 1 } }), 'tackle')).toBe('cannot-act')
    expect(moveUseProblem(known({ hp: 0, condition: { state: 'dead' } }), 'tackle')).toBe('cannot-act')
    expect(moveUseProblem(known(), 'tackle')).toBeUndefined()
  })
})
