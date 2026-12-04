import { describe, expect, it } from 'vitest'
import { type AbilityLeftOut, type LearnsetAddition, abilitiesKept, additionProblems, leftOutProblems, withAdditions } from './species-rulings.ts'

describe('a move added to what a Pokémon learns by level', () => {
  const addition: LearnsetAddition = { decision: 1, moves: [{ move: 'shieldbash', level: 35 }] }

  it('is learnt by level, beside however the engine teaches it', () => {
    expect(withAdditions({ shieldbash: ['9E'], tackle: ['9L1'] }, addition)).toEqual({ shieldbash: ['9E', '9L35'], tackle: ['9L1'] })
    expect(withAdditions({ tackle: ['9L1'] }, addition)).toEqual({ tackle: ['9L1'], shieldbash: ['9L35'] })
    expect(withAdditions({ tackle: ['9L1'] }, undefined)).toEqual({ tackle: ['9L1'] })
  })

  it('stops the build when it names no Pokémon of the data, no move of the engine, no level, or a move the engine already teaches by level', () => {
    const problems = (learnset: Record<string, string[]>, additions: Record<string, LearnsetAddition> = { deer: addition }, playable = new Set(['deer'])) =>
      additionProblems(additions, playable, () => learnset, (move) => move !== 'nomove').length
    expect(problems({ shieldbash: ['9E'] })).toBe(0)
    expect(problems({ shieldbash: ['9E'] }, { deer: addition }, new Set())).toBe(1)
    expect(problems({}, { deer: { decision: 1, moves: [{ move: 'nomove', level: 5 }] } })).toBe(1)
    expect(problems({}, { deer: { decision: 1, moves: [{ move: 'shieldbash', level: 0 }] } })).toBe(1)
    expect(problems({ shieldbash: ['9E', '9L40'] })).toBe(1)
    // Learnt by level in an older game only: still needed.
    expect(problems({ shieldbash: ['8L30'] })).toBe(0)
  })
})

describe('an Ability left out of a Pokémon', () => {
  const leftOut: Record<string, AbilityLeftOut> = { frog: { decision: 1, ability: 'bond' } }

  it('is not among those it may have', () => {
    expect(abilitiesKept('frog', ['torrent', 'protean', 'bond'], leftOut)).toEqual(['torrent', 'protean'])
    expect(abilitiesKept('toad', ['torrent', 'bond'], leftOut)).toEqual(['torrent', 'bond'])
  })

  it('stops the build when it names no Pokémon of the data, or an Ability that Pokémon does not have', () => {
    expect(leftOutProblems(leftOut, () => ['torrent', 'bond'])).toEqual([])
    expect(leftOutProblems(leftOut, () => undefined)).toHaveLength(1)
    expect(leftOutProblems(leftOut, () => ['torrent'])).toHaveLength(1)
  })
})
