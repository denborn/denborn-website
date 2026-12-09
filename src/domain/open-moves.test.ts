import { describe, expect, it } from 'vitest'
import type { SpeciesData } from '../data/types'
import { CLASSES, CLASS_IDS } from '../game-rules/classes'
import { classMoves, movesOpenFor } from './open-moves'
import { testPack, testRules } from './test-pack'

const mouse = testPack.species.sparkmouse
if (!mouse) throw new Error('The test pack lost its first species')

/** A class that opens a move, and one that opens none. */
const opening = CLASS_IDS.find((id) => CLASSES[id].opens.length > 0)
const closed = CLASS_IDS.find((id) => CLASSES[id].opens.length === 0)
if (opening === undefined || closed === undefined) throw new Error('The tests need a class that opens a move and one that opens none')

describe('every move a Pokémon may choose', () => {
  it('is what its species learns by its level under the campaign’s ruling', () => {
    expect(movesOpenFor(mouse, 5, testRules())).toEqual(['tackle', 'onechance', 'shared'])
    expect(movesOpenFor(mouse, 10, testRules())).toEqual(['tackle', 'spark', 'onechance', 'shared'])
    expect(movesOpenFor(mouse, 5, testRules({ moveAccess: 'level-up-tm-tutor-egg' }))).toEqual(['tackle', 'onechance', 'tmwave', 'eggkick', 'shared'])
  })

  it('takes in what its class opens, whatever its learnset, after its own (decision 610)', () => {
    expect(movesOpenFor(mouse, 5, testRules(), { class: opening })).toEqual(['tackle', 'onechance', 'shared', ...CLASSES[opening].opens])
    expect(movesOpenFor(mouse, 5, testRules(), { class: closed })).toEqual(['tackle', 'onechance', 'shared'])
  })

  it('counts once a move its class opens that its species learns too', () => {
    const [opened] = CLASSES[opening].opens
    if (opened === undefined) throw new Error('The class opens nothing')
    const learner: SpeciesData = { ...mouse, learnset: [{ move: opened, level: 1 }] }
    expect(movesOpenFor(learner, 5, testRules(), { class: opening }).filter((move) => move === opened)).toEqual([opened])
  })

  it('is its species’ alone for a Pokémon without a class: an enemy, or a character made before the classes (decisions 624 and 629)', () => {
    expect(classMoves(undefined)).toEqual([])
    for (const id of CLASS_IDS) for (const opened of CLASSES[id].opens) expect(movesOpenFor(mouse, 100, testRules({ moveAccess: 'level-up-tm-tutor-egg' }))).not.toContain(opened)
  })

  it('takes in what the change into its form taught (decision 434)', () => {
    expect(movesOpenFor({ ...mouse, taught: ['kept', 'tackle'] }, 5, testRules())).toEqual(['tackle', 'onechance', 'shared', 'kept'])
  })

  it('takes in what its Sketch copied, each once, only when Sketch itself is open to it (decision 386)', () => {
    const sketched = ['megabolt', 'tackle']
    // Nothing gives this Pokémon Sketch: what its sheet says it sketched opens nothing.
    expect(movesOpenFor(mouse, 5, testRules(), { sketched })).toEqual(['tackle', 'onechance', 'shared'])
    // Its species learns Sketch.
    const painter: SpeciesData = { ...mouse, learnset: [{ move: 'sketch', level: 1 }] }
    expect(movesOpenFor(painter, 5, testRules(), { sketched })).toEqual(['sketch', 'megabolt', 'tackle'])
  })
})
