import { describe, expect, it } from 'vitest'
import { readPlace } from './place'
import { SCENES, placeNamed } from './places'

/** A place as small as a place may be, to be spoilt one way at a time. */
function place(): Record<string, unknown> {
  const forest = placeNamed('forest')
  return { ...structuredClone(forest), placed: [['Rock_Medium_1', 10, 30, 1]], treeLine: { trees: [['Pine_1']], count: 1, height: [5, 8] } }
}

describe('a place’s file', () => {
  it.each(SCENES)('is read for the %s', (name) => {
    expect(() => placeNamed(name)).not.toThrow()
  })

  it('is read with a thing placed without a colour, or with one', () => {
    expect(readPlace('test', { ...place(), placed: [['Rock_Medium_1', 10, 30, 1], ['Bush_Common', 20, 25, 1.8, '#5fae34']] }).placed).toHaveLength(2)
  })

  it('is refused, saying where, for a colour not written #rrggbb', () => {
    expect(() => readPlace('test', { ...place(), windLeaves: ['#7cc23a', 'green'] })).toThrow(/The place test .*windLeaves\.1: a colour is written #rrggbb/)
  })

  it('is refused for leaves with no colour for any other model', () => {
    expect(() => readPlace('test', { ...place(), leaves: { Pine: '#3f8f30' } })).toThrow(/leaves: the leaves need a colour for any other model/)
  })

  it('is refused for what a place does not hold, and for a path that does not reach both grounds', () => {
    expect(() => readPlace('test', { ...place(), water: true })).toThrow(/The place test/)
    expect(() => readPlace('test', { ...place(), path: [[7, 17], [0, 5.449]] })).toThrow(/path/)
  })

  it('is refused for hills that would rise under a ground, and for water above the grounds', () => {
    expect(() => readPlace('test', { ...place(), relief: { base: 1, amount: 3, scale: [0.02, 0.02], ridged: false, from: 12 } })).toThrow(/relief\.from/)
    expect(() => readPlace('test', { ...place(), water: { level: 0.5, shallow: '#5fd8d0', deep: '#1a78b8', foam: '#f4fbff' } })).toThrow(/water\.level/)
  })

  it('is refused for a blade of a colour Grass.png has no column for, and for a model not named as its file', () => {
    expect(() => readPlace('test', { ...place(), grass: { clusters: 1, kinds: [['Grass_Common_Short', 1, 'blue']] } })).toThrow(/grass\.kinds/)
    expect(() => readPlace('test', { ...place(), placed: [['Rock Medium 1', 10, 30, 1]] })).toThrow(/a model is named as its file/)
  })
})
