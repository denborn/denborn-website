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
  it('are its common moves and those of its move groups, each once', () => {
    const rules = testRules({ commonMoves: ['shared'], moveGroups: [{ name: 'Weather', moves: ['raindance', 'shared'] }] })
    expect(campaignMovesFor(rules, of('kit'), pack)).toEqual(['shared', 'raindance'])
  })

  it('add the moves of the roles that are on, a typed one by the first type', () => {
    const rules = testRules({ commonMoves: [], roles: ['bastion', 'striker'] })
    expect(campaignMovesFor(rules, of('boulder'), pack)).toEqual(['protect', 'followme', 'rocktomb', 'quickattack'])
    // An evolution keeps the move its earlier stage could take.
    expect(campaignMovesFor(rules, of('blaze'), pack)).toEqual(['protect', 'followme', 'flamewheel', 'headbutt', 'quickattack'])
    expect(campaignMovesFor(testRules({ commonMoves: [], roles: [] }), of('boulder'), pack)).toEqual([])
  })
})

describe('the moves every Pokémon of a campaign has', () => {
  it('leave out the moves that follow a type', () => {
    const rules = testRules({ commonMoves: ['shared'], moveGroups: [{ name: 'Weather', moves: ['raindance'] }], roles: ['striker', 'gambler'] })
    expect(movesEveryoneHas(rules)).toEqual(['shared', 'raindance', 'quickattack', 'metronome', 'iciclespear'])
  })
})

describe('every move a Pokémon may choose', () => {
  it('is what its species learns by its level, then the campaign’s own', () => {
    const rules = testRules({ commonMoves: ['shared'] })
    expect(movesOpenFor(of('kit'), 5, rules, pack)).toEqual(['tackle', 'onechance', 'shared'])
    expect(movesOpenFor(of('kit'), 10, rules, pack)).toEqual(['tackle', 'spark', 'onechance', 'shared'])
  })

  it('takes in what its Sketch copied, each once, only when Sketch itself is open to it (decision 386)', () => {
    const copied = ['megabolt', 'shared']
    // Nothing gives this Pokémon Sketch: what its sheet says it sketched opens nothing.
    expect(movesOpenFor(of('kit'), 5, testRules(), pack, copied)).toEqual(['tackle', 'onechance', 'shared'])
    // The campaign gives Sketch to all: its copies are its own.
    expect(movesOpenFor(of('kit'), 5, testRules({ commonMoves: ['shared', 'sketch'] }), pack, copied)).toEqual(['tackle', 'onechance', 'shared', 'sketch', 'megabolt'])
    // Its species learns Sketch.
    const painter: SpeciesData = { ...of('kit'), learnset: [{ move: 'sketch', level: 1 }] }
    expect(movesOpenFor(painter, 5, testRules({ commonMoves: [] }), pack, copied)).toEqual(['sketch', 'megabolt', 'shared'])
  })
})
