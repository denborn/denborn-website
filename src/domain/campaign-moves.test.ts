import { describe, expect, it } from 'vitest'
import type { DataPack, SpeciesData } from '../data/types'
import { campaignMovesFor, firstTypesOf, movesEveryoneHas, movesOpenFor } from './campaign-moves'
import { testPack, testRules } from './test-pack'

const base = testPack.species.sparkmouse
if (!base) throw new Error('The test pack lost its first species')
const made = (id: string, types: string[], earlierStages: string[] = []): SpeciesData => ({ ...base, id, types, earlierStages })

/** A line whose first type changes as it evolves, a species of two types, and one whose earlier stage the data does not have. */
const pack: DataPack = {
  ...testPack,
  species: {
    kit: made('kit', ['Normal']),
    blaze: made('blaze', ['Fire'], ['kit']),
    boulder: made('boulder', ['Rock', 'Ground']),
    late: made('late', ['Water'], ['laterbaby']),
  },
}
const of = (id: string): SpeciesData => {
  const species = pack.species[id]
  if (!species) throw new Error(`No ${id} in the test pack`)
  return species
}

describe('the first types a role’s typed move follows', () => {
  it('are the species’ own, then its earlier stages’ that the game data has', () => {
    expect(firstTypesOf(of('blaze'), pack)).toEqual(['Fire', 'Normal'])
    expect(firstTypesOf(of('boulder'), pack)).toEqual(['Rock'])
    expect(firstTypesOf(of('late'), pack)).toEqual(['Water'])
  })
})

describe('the moves a campaign opens to a species', () => {
  it('are those of the roles that are on, a typed one by the first type', () => {
    const rules = testRules({ roles: ['bastion', 'striker'] })
    expect(campaignMovesFor(rules, of('boulder'), pack)).toEqual(['protect', 'followme', 'rocktomb', 'quickattack'])
    // An evolution keeps the move its earlier stage could take.
    expect(campaignMovesFor(rules, of('blaze'), pack)).toEqual(['protect', 'followme', 'flamewheel', 'headbutt', 'quickattack'])
  })

  it('are none where no role is on (decision 578)', () => {
    expect(campaignMovesFor(testRules({ roles: [] }), of('boulder'), pack)).toEqual([])
  })
})

describe('the moves every Pokémon of a campaign has', () => {
  it('leave out the moves that follow a type', () => {
    expect(movesEveryoneHas(testRules({ roles: ['striker', 'gambler'] }))).toEqual(['quickattack', 'metronome', 'iciclespear'])
  })
})

describe('every move a Pokémon may choose', () => {
  it('is what its species learns by its level, then the campaign’s own', () => {
    const rules = testRules({ roles: ['gambler'] })
    expect(movesOpenFor(of('kit'), 5, rules, pack)).toEqual(['tackle', 'onechance', 'shared', 'metronome', 'iciclespear'])
    expect(movesOpenFor(of('kit'), 10, rules, pack)).toEqual(['tackle', 'spark', 'onechance', 'shared', 'metronome', 'iciclespear'])
  })

  it('takes in what its Sketch copied, each once, only when Sketch itself is open to it (decision 386)', () => {
    const copied = ['megabolt', 'tackle']
    // Nothing gives this Pokémon Sketch: what its sheet says it sketched opens nothing.
    expect(movesOpenFor(of('kit'), 5, testRules(), pack, copied)).toEqual(['tackle', 'onechance', 'shared'])
    // Its species learns Sketch.
    const painter: SpeciesData = { ...of('kit'), learnset: [{ move: 'sketch', level: 1 }] }
    expect(movesOpenFor(painter, 5, testRules(), pack, copied)).toEqual(['sketch', 'megabolt', 'tackle'])
  })
})
