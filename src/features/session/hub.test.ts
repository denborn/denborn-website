import { describe, expect, it } from 'vitest'
import { pointsLeft } from '../../domain/level-up'
import { formsPack } from '../../domain/forms-pack'
import { progressPack } from '../../domain/progress-pack'
import { newcomer } from '../../domain/test-pack'
import { expForLevel } from '../../game-rules/exp'
import type { CharacterDocument } from '../../shared/schema/character'
import { HUB_OPTIONS, hubEvents, hubOptions, readyEvolutions } from './hub'

const at = (level: number, changes: Partial<CharacterDocument> = {}): CharacterDocument => newcomer({ level, exp: expForLevel(level), ...changes })

describe('the options of a session’s hub', () => {
  it('always has the moves, the Bag, the sheet, the party, the way out and the options, in the hub’s order', () => {
    const options = hubOptions(at(5), progressPack)
    for (const always of ['moves', 'bag', 'sheet', 'team', 'exit', 'options'] as const) expect(options).toContain(always)
    expect(options).toEqual(HUB_OPTIONS.filter((option) => options.includes(option)))
  })

  it('starts on the moves, whatever else the character has (decision 680)', () => {
    for (const character of [at(5), at(12), at(20), { ...at(20), hp: 0, condition: { state: 'dead' } as const }]) expect(hubOptions(character, progressPack)[0]).toBe('moves')
  })

  it('ends on the way out, whatever else the character has (decision 372)', () => {
    for (const character of [at(5), at(12), at(20), { ...at(20), hp: 0, condition: { state: 'dead' } as const }]) expect(hubOptions(character, progressPack).at(-1)).toBe('exit')
  })

  it('has LEVEL UP only while points wait to be placed', () => {
    const grown = at(12)
    const waits = pointsLeft(grown)
    expect(waits.tv > 0 || waits.attributes > 0).toBe(true)
    expect(hubOptions(grown, progressPack)).toContain('points')
    // Dead, it places nothing until it is brought back.
    expect(hubOptions({ ...grown, hp: 0, condition: { state: 'dead' } }, progressPack)).not.toContain('points')
  })

  it('has EVOLVE only while an evolution can happen now', () => {
    expect(hubOptions(at(19), progressPack)).not.toContain('evolve')
    expect(hubOptions(at(20), progressPack)).toContain('evolve')
    expect(readyEvolutions(at(20), progressPack)).toEqual(['sparkrat'])
    // One that needs an item is ready once the item is in its own Bag, and not before.
    const rat = at(25, { species: 'sparkrat' })
    expect(readyEvolutions(rat, progressPack)).toEqual([])
    expect(readyEvolutions({ ...rat, bag: [{ item: 'cord', quantity: 1 }] }, progressPack)).toEqual(['sparkking'])
    // A dead character does not evolve.
    expect(hubOptions({ ...at(20), hp: 0, condition: { state: 'dead' } }, progressPack)).not.toContain('evolve')
  })

  it('has FORM only while forms change freely and it has a form to change into (decision 436)', () => {
    expect(hubOptions(at(5), formsPack, { teammates: [] }, 'free')).toContain('form')
    // Offered by the game master, the forms are an event; with no form to change into, nothing.
    expect(hubOptions(at(5), formsPack, { teammates: [] }, ['sparkmousewash'])).not.toContain('form')
    expect(hubOptions(at(5), formsPack, { teammates: [] }, undefined)).not.toContain('form')
    expect(hubOptions(at(5, { species: 'stonegolem', gender: 'N', ability: 'sturdy' }), formsPack, { teammates: [] }, 'free')).not.toContain('form')
    expect(hubOptions({ ...at(5), hp: 0, condition: { state: 'dead' } }, formsPack, { teammates: [] }, 'free')).not.toContain('form')
  })
})

describe('what the game master set off', () => {
  it('is offered a rest first, then the forms offered, then what an encounter gave, then what was given or taken by hand', () => {
    expect(hubEvents({ resting: true, formsOffered: true, rewards: true, notice: true })).toEqual(['rest', 'forms', 'rewards', 'notice'])
    expect(hubEvents({ resting: false, formsOffered: false, rewards: true, notice: false })).toEqual(['rewards'])
    expect(hubEvents({ resting: false, formsOffered: false, rewards: false, notice: false })).toEqual([])
  })
})
