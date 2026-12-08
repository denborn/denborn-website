import { describe, expect, it } from 'vitest'
import type { DataPack, FightFormData, GigantamaxFormData } from '../data/types'
import { possibleStarts, startFields, startOf, transformOf } from './mega-and-gigantamax'
import { testPack } from './test-pack'

const SPREAD = { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 }
const look = { num: 1, name: { en: 'Form', fr: 'Forme' }, formName: { en: 'Form', fr: 'Forme' }, types: ['Normal'], baseStats: SPREAD, iconCell: 1, sprite: 'gen5ani' as const, femaleSprite: false }
const fight = (id: string, from: string, transform: FightFormData['transform']): FightFormData => ({ ...look, id, of: from, kind: 'fight', from, transform, spriteFile: id })
const gmax: GigantamaxFormData = { ...look, id: 'sparkmousegmax', of: 'sparkmouse', kind: 'gigantamax', from: 'sparkmouse', move: 'gmaxspark', spriteFile: 'sparkmouse-gmax' }
const pack: DataPack = {
  ...testPack,
  forms: {
    ...testPack.forms,
    sparkmousegmax: gmax,
    sparkmousemega: fight('sparkmousemega', 'sparkmouse', { by: 'mega', items: ['sparkmousite'] }),
    sparkmouseskymega: fight('sparkmouseskymega', 'sparkmouse', { by: 'mega', items: [], move: 'skyspark' }),
    sparkmouseprimal: fight('sparkmouseprimal', 'sparkmouse', { by: 'primal', items: ['sparkorb'] }),
  },
}
const mouse = (heldItem?: string, moves = ['tackle']) => ({ species: 'sparkmouse', heldItem, moves: moves.map((id) => ({ id })) })

describe('how an enemy may start a fight (decisions 559 and 560)', () => {
  it('is giant, Gigantamaxed where it has a Gigantamax form, and Mega Evolved by its stone or its move', () => {
    expect(possibleStarts(pack, mouse(), 'sparkmouse')).toEqual(['dynamax', 'gigantamax'])
    expect(possibleStarts(pack, mouse('sparkmousite'), 'sparkmouse')).toEqual(['mega'])
    expect(possibleStarts(pack, mouse(undefined, ['skyspark']), 'sparkmouse')).toEqual(['mega'])
  })

  it('is never giant where the engine would not let it Dynamax: its form\'s orb held, or a species that never does', () => {
    expect(possibleStarts(pack, mouse('sparkorb'), 'sparkmouse')).toEqual([])
    const never: DataPack = { ...pack, species: Object.fromEntries(Object.entries(pack.species).map(([id, species]) => [id, id === 'sparkmouse' ? { ...species, cannotDynamax: true as const } : species])) }
    expect(possibleStarts(never, mouse(), 'sparkmouse')).toEqual([])
  })

  it('is kept in the enemy as two fields, read back the same', () => {
    for (const start of ['mega', 'dynamax', 'gigantamax', undefined] as const) expect(startOf(startFields(start))).toBe(start)
    expect(startOf({ gigantamax: true })).toBeUndefined()
  })
})

describe('the form a fight may bring a Pokémon into', () => {
  it('is the one its held item or its move brings, and none without either', () => {
    expect(transformOf(pack, 'sparkmouse', 'sparkmousite', ['tackle'])?.id).toBe('sparkmousemega')
    expect(transformOf(pack, 'sparkmouse', 'sparkorb', ['tackle'])?.id).toBe('sparkmouseprimal')
    expect(transformOf(pack, 'sparkmouse', undefined, ['skyspark'])?.id).toBe('sparkmouseskymega')
    expect(transformOf(pack, 'sparkmouse', 'leftovers', ['tackle'])).toBeUndefined()
  })
})
