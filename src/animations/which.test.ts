import { describe, expect, it } from 'vitest'
import type { MoveAnimation } from '../features/battle/round-script'
import { type AnimationIndex, bwVariant, chooseAnimation, chooseMoveAnimation, playablePart } from './which'

/** A made-up list: which animations it has. */
const index = (...names: string[]): AnimationIndex => ({ has: (name) => names.includes(name) })
const move = (fields: Partial<MoveAnimation> & { move: string }): MoveAnimation => ({ kind: 'move', user: 'a', target: 'b', targets: 1, hit: 0, ...fields })

describe('which animation answers a move', () => {
  it("plays the foe's own version, its places swapped, where there is one", () => {
    const both = index('Move:MADEUP', 'OppMove:MADEUP')
    expect(chooseMoveAnimation(move({ move: 'madeup' }), 'near', both)).toEqual({ name: 'Move:MADEUP', part: 0, swapped: false, onUser: false })
    expect(chooseMoveAnimation(move({ move: 'madeup' }), 'far', both)).toEqual({ name: 'OppMove:MADEUP', part: 0, swapped: true, onUser: false })
    expect(chooseMoveAnimation(move({ move: 'madeup' }), 'far', index('Move:MADEUP'))).toMatchObject({ name: 'Move:MADEUP', swapped: false })
    expect(chooseMoveAnimation(move({ move: 'madeup' }), 'near', index())).toBeUndefined()
  })

  it('plays a later hit and a charging turn as their own parts, the first part when the file has fewer', () => {
    expect(chooseMoveAnimation(move({ move: 'madeup', hit: 2 }), 'near', index('Move:MADEUP'))?.part).toBe(2)
    expect(chooseMoveAnimation(move({ move: 'madeup', charging: true }), 'near', index('Move:MADEUP'))?.part).toBe(1)
    expect(playablePart(2, 3)).toBe(2)
    expect(playablePart(4, 3)).toBe(0)
  })

  it('plays a charging turn the fan project draws apart, on the user', () => {
    expect(chooseMoveAnimation(move({ move: 'dig', charging: true }), 'far', index('Move:DIG', 'Common:Dig charging'))).toEqual({ name: 'Common:Dig charging', part: 0, swapped: false, onUser: true })
  })

  it('picks the part a move draws for what its turn did, as Essentials does', () => {
    const all = index('Move:PRESENT', 'Move:BRICKBREAK', 'Move:TERRAINPULSE', 'Move:RAGINGBULL', 'Move:FICKLEBEAM', 'Move:DOOMDESIRE')
    expect(chooseMoveAnimation(move({ move: 'present' }), 'near', all, { healed: true })?.part).toBe(1)
    expect(chooseMoveAnimation(move({ move: 'brickbreak' }), 'near', all, { brokeScreens: true })?.part).toBe(1)
    expect(chooseMoveAnimation(move({ move: 'terrainpulse' }), 'near', all, { terrain: 'mistyterrain' })?.part).toBe(3)
    expect(chooseMoveAnimation(move({ move: 'ragingbull' }), 'near', all, { userSpecies: 'taurospaldeaaqua' })?.part).toBe(2)
    expect(chooseMoveAnimation(move({ move: 'ficklebeam' }), 'near', all, { allOut: true })?.part).toBe(1)
    expect(chooseMoveAnimation(move({ move: 'doomdesire' }), 'near', all)?.part).toBe(1)
  })

  it('takes another animation for what draws another way', () => {
    const all = index('Move:WEATHERBALL', 'Move:WEATHERBALLRAIN', 'Move:BODYSLAM', 'Move:VINEWHIP', 'Common:CurseNoGhost', 'Move:CURSE')
    expect(chooseMoveAnimation(move({ move: 'weatherball' }), 'near', all, { weather: 'raindance' })?.name).toBe('Move:WEATHERBALLRAIN')
    expect(chooseMoveAnimation(move({ move: 'weatherball' }), 'near', all, { weather: 'sandstorm' })?.name).toBe('Move:WEATHERBALL')
    expect(chooseMoveAnimation(move({ move: 'secretpower' }), 'near', all)?.name).toBe('Move:BODYSLAM')
    expect(chooseMoveAnimation(move({ move: 'secretpower' }), 'near', all, { terrain: 'grassyterrain' })?.name).toBe('Move:VINEWHIP')
    expect(chooseMoveAnimation(move({ move: 'curse' }), 'near', all, { userTypes: ['Normal'] })).toMatchObject({ name: 'Common:CurseNoGhost', onUser: true })
    expect(chooseMoveAnimation(move({ move: 'curse' }), 'near', all, { userTypes: ['Ghost'] })?.name).toBe('Move:CURSE')
  })

  it('plays nothing for a move that calls another, or one that ends the room it would make', () => {
    expect(chooseMoveAnimation(move({ move: 'mirrormove' }), 'near', index('Move:MIRRORMOVE'))).toBeUndefined()
    expect(chooseMoveAnimation(move({ move: 'trickroom' }), 'near', index('Move:TRICKROOM'), { endedRoom: true })).toBeUndefined()
    expect(chooseMoveAnimation(move({ move: 'trickroom' }), 'near', index('Move:TRICKROOM'))).toBeDefined()
  })
})

describe('which animation answers a shared moment', () => {
  it('is the fan project\'s of that name, played on its Pokémon, or with another when it has one', () => {
    const all = index('Common:Burn', 'Common:LeechSeed')
    expect(chooseAnimation({ kind: 'common', name: 'Burn', user: 'a' }, 'far', all)).toEqual({ name: 'Common:Burn', part: 0, swapped: false, onUser: true })
    expect(chooseAnimation({ kind: 'common', name: 'LeechSeed', user: 'a', target: 'b' }, 'near', all)).toMatchObject({ name: 'Common:LeechSeed', onUser: false })
    expect(chooseAnimation({ kind: 'common', name: 'Frozen', user: 'a' }, 'near', all)).toBeUndefined()
  })
})

describe("which variant of Black and White 2's script a step plays (decision 483)", () => {
  it('charges on a charging turn and strikes after it, and picks by weather, healing, broken screens and a Ghost', () => {
    expect(bwVariant(move({ move: 'solarbeam', charging: true }))).toBe(0)
    expect(bwVariant(move({ move: 'solarbeam' }))).toBe(1)
    expect(bwVariant(move({ move: 'weatherball' }), { weather: 'raindance' })).toBe(4)
    expect(bwVariant(move({ move: 'weatherball' }))).toBe(0)
    expect(bwVariant(move({ move: 'present', facts: { healed: true } }))).toBe(1)
    expect(bwVariant(move({ move: 'curse' }), { userTypes: ['Ghost'] })).toBe(1)
    expect(bwVariant(move({ move: 'tackle' }))).toBe(0)
  })
})
