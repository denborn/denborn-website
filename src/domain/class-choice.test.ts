import { describe, expect, it } from 'vitest'
import type { DataPack, SpeciesData } from '../data/types'
import { CLASSES, CLASS_IDS, type ClassId } from '../game-rules/classes'
import { classProblem, classesOpenFor, isOfferedByClasses, speciesOfferedByClasses } from './class-choice'
import { formsPack } from './forms-pack'
import { testPack, testRules } from './test-pack'

/** The classes that ask for a mark, and one open to every Pokémon. */
const marked = CLASS_IDS.filter((id) => CLASSES[id].marks)
const [first, second] = marked
const forAll = CLASS_IDS.find((id) => !CLASSES[id].marks)
if (first === undefined || second === undefined || forAll === undefined) throw new Error('The tests need two classes with marks and one without')

const markOf = (id: ClassId): string => CLASSES[id].marks?.moves[0] ?? ''
const mouse = testPack.species.sparkmouse
if (!mouse) throw new Error('The test pack lost its first species')
/** A mouse that can learn the first class's mark, by a TM its campaign does not allow. */
const marker: SpeciesData = { ...mouse, id: 'marker', learnset: [...mouse.learnset, { move: markOf(first), tm: true }] }
const pack: DataPack = { ...testPack, species: { ...testPack.species, marker } }

describe('the classes a Pokémon may take in a campaign', () => {
  it('are those the campaign has on that it unlocks, in the campaign’s order', () => {
    expect(classesOpenFor(marker, { classes: [forAll, second, first] })).toEqual([forAll, first])
    expect(classesOpenFor(mouse, { classes: [second, first] })).toEqual([])
    expect(classesOpenFor(marker, { classes: [] })).toEqual([])
  })
})

describe('a new character’s class', () => {
  it('is fine when the campaign has it on and its Pokémon unlocks it', () => {
    expect(classProblem(marker, first, { classes: [first] })).toBeUndefined()
    expect(classProblem(mouse, forAll, { classes: [forAll] })).toBeUndefined()
  })

  it('is missing when one is open to its Pokémon and it took none (decision 662)', () => {
    expect(classProblem(marker, undefined, { classes: [first] })).toBe('missing')
  })

  it('is none where the campaign has none on (decision 625)', () => {
    expect(classProblem(marker, undefined, { classes: [] })).toBeUndefined()
    expect(classProblem(marker, first, { classes: [] })).toBe('not-on')
  })

  it('is refused when the campaign has it off, or its Pokémon does not unlock it', () => {
    expect(classProblem(marker, first, { classes: [second] })).toBe('not-on')
    expect(classProblem(mouse, first, { classes: [first] })).toBe('not-unlocked')
  })

  it('cannot be, for a Pokémon that unlocks none of the classes that are on: it is not offered', () => {
    expect(classProblem(mouse, undefined, { classes: [first] })).toBe('none-open')
  })
})

describe('the Pokémon a campaign offers its players (decision 662)', () => {
  const species = ['sparkmouse', 'marker', 'stonegolem']

  it('are all of its species where it has no class on', () => {
    expect(speciesOfferedByClasses(pack, testRules({ species, classes: [] }))).toEqual(species)
  })

  it('are all of its species where a class open to every Pokémon is on', () => {
    expect(speciesOfferedByClasses(pack, testRules({ species, classes: [first, forAll] }))).toEqual(species)
  })

  it('are only those that can take a class it has on', () => {
    expect(speciesOfferedByClasses(pack, testRules({ species, classes: [first] }))).toEqual(['marker'])
    expect(speciesOfferedByClasses(pack, testRules({ species, classes: [second] }))).toEqual([])
    expect(isOfferedByClasses(pack, { classes: [first] }, 'nosuchmon')).toBe(false)
  })

  it('count a form a player may make it in, judged on its own learnset', () => {
    // The forms pack's mouse has a form for life with a learnset of its own: given the mark, it alone opens the class.
    const life = Object.values(formsPack.forms).find((form) => form.kind === 'life' && form.learnset !== undefined)
    if (life?.kind !== 'life' || !life.learnset) throw new Error('The forms pack has no form for life with a learnset of its own')
    const withMark: DataPack = { ...formsPack, forms: { ...formsPack.forms, [life.id]: { ...life, learnset: [...life.learnset, { move: markOf(first), level: 1 }] } } }
    expect(isOfferedByClasses(formsPack, { classes: [first] }, life.of)).toBe(false)
    expect(isOfferedByClasses(withMark, { classes: [first] }, life.of)).toBe(true)
  })
})
