import { describe, expect, it } from 'vitest'
import type { TypeData } from '../data/types'
import { matchupsOf } from './matchups'

// A made-up chart of four types: what is tested is how the multipliers combine and are grouped, not the games' chart.
const type = (id: string, against: Record<string, number>): TypeData => ({ id, name: { en: id, fr: id }, against })
const flame = type('flame', { leaf: 2, wave: 0.5 })
const chart: Record<string, TypeData> = {
  flame,
  wave: type('wave', { flame: 2, leaf: 0.5 }),
  leaf: type('leaf', { wave: 2, flame: 0.5, leaf: 0.5 }),
  ghost: type('ghost', { plain: 0 }),
}

describe('what each type does to a Pokémon', () => {
  it('groups the attacking types by their multiplier, strongest first, leaving ×1 out', () => {
    expect(matchupsOf(['Leaf'], chart)).toEqual([
      { multiplier: 2, types: ['flame'] },
      { multiplier: 0.5, types: ['wave', 'leaf'] },
    ])
  })

  it('multiplies over two types, to ×4 and ×¼', () => {
    const twice = { ...chart, spark: type('spark', { wave: 2, sky: 2 }), rock: type('rock', { leaf: 0.5, wave: 0.5 }) }
    expect(matchupsOf(['Wave', 'Sky'], twice)).toEqual(expect.arrayContaining([{ multiplier: 4, types: ['spark'] }]))
    expect(matchupsOf(['Leaf', 'Wave'], twice)).toEqual(expect.arrayContaining([{ multiplier: 0.25, types: ['rock'] }]))
  })

  it('keeps an immunity whatever the other type does', () => {
    const groups = matchupsOf(['Plain', 'Leaf'], { ...chart, ghost: type('ghost', { plain: 0, leaf: 2 }) })
    expect(groups).toContainEqual({ multiplier: 0, types: ['ghost'] })
  })

  it('says nothing of types that do the usual damage, nor of empty groups', () => {
    expect(matchupsOf(['Plain'], { flame })).toEqual([])
  })
})
