import { describe, expect, it } from 'vitest'
import { checkRules, isRulesHistoryInOrder } from './rules-check'
import { testPack, testRules } from './test-pack'

describe('campaign rules against the game data', () => {
  it('accepts rules that only name what exists', () => {
    expect(checkRules(testRules(), testPack)).toEqual([])
  })

  it('refuses a species the data does not have, or one listed twice', () => {
    expect(checkRules(testRules({ species: ['sparkmouse', 'nosuchmon', 'sparkmouse'] }), testPack)).toEqual([
      { kind: 'unknown-species', species: 'nosuchmon' },
      { kind: 'repeated-species', species: 'sparkmouse' },
    ])
  })

  it('refuses a class on twice', () => {
    expect(checkRules(testRules({ classes: ['bastion', 'bastion'] }), testPack)).toEqual([{ kind: 'repeated-class', class: 'bastion' }])
  })

  it('refuses an object the data does not have, or one listed twice', () => {
    const items = [
      { item: 'potion', quantity: 1 },
      { item: 'nosuchitem', quantity: 1 },
      { item: 'potion', quantity: 2 },
    ]
    expect(checkRules(testRules({ items }), testPack)).toEqual([
      { kind: 'unknown-item', item: 'nosuchitem' },
      { kind: 'repeated-item', item: 'potion' },
    ])
  })
})

describe('a rules history', () => {
  it('runs 1, 2, 3 with nothing missing', () => {
    expect(isRulesHistoryInOrder([testRules({ version: 1 }), testRules({ version: 2 })])).toBe(true)
    expect(isRulesHistoryInOrder([testRules({ version: 1 }), testRules({ version: 3 })])).toBe(false)
    expect(isRulesHistoryInOrder([testRules({ version: 2 })])).toBe(false)
  })
})
