import { describe, expect, it } from 'vitest'
import type { CharacterDocument } from '../shared/schema/character'
import { moveUseCost, moveUseProblem, withMoveUsed } from './move-use'
import { maxHpOf } from './character-check'
import { newcomer, testPack } from './test-pack'

const known = (changes: Partial<CharacterDocument> = {}): CharacterDocument =>
  newcomer({ moves: [{ id: 'tackle', ppUps: 1, pp: 12 }, { id: 'spark', ppUps: 0, pp: 0 }], ...changes })

describe('a move used outside a fight', () => {
  it('spends one PP of that move, and of no other', () => {
    const before = known()
    const result = withMoveUsed(before, 'tackle', testPack)
    expect(result).toEqual({ ok: true, character: { ...before, moves: [{ id: 'tackle', ppUps: 1, pp: 11 }, { id: 'spark', ppUps: 0, pp: 0 }], revision: before.revision + 1 } })
    expect(before.moves[0]?.pp).toBe(12)
  })

  it('is refused for a move with no PP left, or one the character does not know', () => {
    expect(withMoveUsed(known(), 'spark', testPack)).toEqual({ ok: false, problem: 'no-pp' })
    expect(withMoveUsed(known(), 'ember', testPack)).toEqual({ ok: false, problem: 'not-known' })
  })

  it('is refused to a character that is downed or dead', () => {
    expect(moveUseProblem(known({ hp: 0, condition: { state: 'downed', stacks: 1 } }), 'tackle', testPack)).toBe('cannot-act')
    expect(moveUseProblem(known({ hp: 0, condition: { state: 'dead' } }), 'tackle', testPack)).toBe('cannot-act')
    expect(moveUseProblem(known(), 'tackle', testPack)).toBeUndefined()
  })
})

describe('Limitless struggle, outside a fight (decisions 657 and 682)', () => {
  const fighter = (changes: Partial<CharacterDocument> = {}): CharacterDocument => known({ class: 'fighter', level: 100, ...changes })
  const maxHp = maxHpOf(fighter(), testPack) ?? 0
  const share = Math.floor(maxHp / 8)

  it('uses a move with no PP left for an eighth of its maximum HP, its PP staying at none', () => {
    const before = fighter()
    expect(moveUseCost(before, 'spark', testPack)).toEqual({ hp: share })
    const result = withMoveUsed(before, 'spark', testPack)
    expect(result).toEqual({ ok: true, character: { ...before, hp: maxHp - share, revision: before.revision + 1 } })
  })

  it('costs nothing but its PP for a move that has some left', () => {
    const before = fighter()
    expect(moveUseCost(before, 'tackle', testPack)).toEqual({ pp: 1 })
    const result = withMoveUsed(before, 'tackle', testPack)
    expect(result.ok && result.character.hp).toBe(maxHp)
  })

  it('is for a Fighter that has reached the feature, and no other character', () => {
    expect(moveUseProblem(fighter({ level: 99 }), 'spark', testPack)).toBe('no-pp')
    expect(moveUseProblem(fighter({ class: 'arcanist' }), 'spark', testPack)).toBe('no-pp')
    expect(moveUseProblem(known({ level: 100 }), 'spark', testPack)).toBe('no-pp')
  })

  it('is refused when it would take its last HP: what a character at 0 HP outside a fight is has not been ruled', () => {
    expect(moveUseProblem(fighter({ hp: share }), 'spark', testPack)).toBe('would-fall')
    expect(withMoveUsed(fighter({ hp: share }), 'spark', testPack)).toEqual({ ok: false, problem: 'would-fall' })
    expect(moveUseProblem(fighter({ hp: share + 1 }), 'spark', testPack)).toBeUndefined()
  })
})
