import { describe, expect, it } from 'vitest'
import { expForLevel } from '../game-rules/exp'
import type { CharacterDocument } from '../shared/schema/character'
import { checkCharacter, maxHpOf } from './character-check'
import { type EvolutionContext, abilityAfterEvolving, evolutionOffers, evolved, itemsToPick } from './evolution'
import { progressPack } from './progress-pack'
import { newcomer, testRules } from './test-pack'

const at = (level: number, changes: Partial<CharacterDocument> = {}): CharacterDocument => newcomer({ level, exp: expForLevel(level), ...changes })
const rat = (changes: Partial<CharacterDocument> = {}): CharacterDocument => at(25, { species: 'sparkrat', ...changes })
const pup = (changes: Partial<CharacterDocument> = {}): CharacterDocument => at(changes.level ?? 5, { species: 'sparkpup', ...changes })
/** The evolutions that lack nothing. */
const ready = (character: CharacterDocument, context?: EvolutionContext): string[] =>
  evolutionOffers(character, progressPack, context)
    .filter((offer) => offer.missing.length === 0)
    .map((offer) => offer.to)
const speciesOf = (id: string) => {
  const species = progressPack.species[id]
  if (!species) throw new Error(`The test pack has no ${id}`)
  return species
}

describe('the evolutions a character is offered', () => {
  it('are those of its species into Pokémon the game data has, each with what it still lacks', () => {
    const byLevel = { need: 'level', level: 20 }
    expect(evolutionOffers(at(19), progressPack)).toEqual([{ to: 'sparkrat', needs: [byLevel], missing: [byLevel] }])
    expect(evolutionOffers(at(20), progressPack)).toEqual([{ to: 'sparkrat', needs: [byLevel], missing: [] }])
    // A stone or the cord must be in its own Bag; the form the pack lacks is not offered.
    expect(evolutionOffers(rat({ bag: [{ item: 'cord', quantity: 1 }] }), progressPack)).toEqual([
      { to: 'sparklord', needs: [{ need: 'item', item: 'stone' }], missing: [{ need: 'item', item: 'stone' }] },
      { to: 'sparkking', needs: [{ need: 'item', item: 'cord' }], missing: [] },
    ])
  })

  it('wait for a move until it is among the character\'s own, and an item it holds is not one in its Bag', () => {
    expect(ready(pup())).not.toContain('sparkdancer')
    expect(ready(pup({ moves: [{ id: 'tackle', ppUps: 0, pp: 35 }, { id: 'spark', ppUps: 0, pp: 20 }] }))).toContain('sparkdancer')
    expect(ready(rat({ heldItem: 'stone', bag: [] }))).toEqual([])
  })

  it('go by its own Attack against its own Defense, as its points and its nature make them', () => {
    const evenly = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
    // The test's nature lowers Attack and raises Defense; a neutral one leaves them as the species has them, equal.
    expect(ready(pup({ level: 20 }))).toEqual(['sparkwall'])
    expect(ready(pup({ level: 20, nature: 'plain' }))).toEqual(['sparkpost'])
    expect(ready(pup({ level: 20, nature: 'plain', evs: { ...evenly, atk: 252 } }))).toEqual(['sparkbrute'])
    // The level it asks for still counts.
    expect(ready(pup({ level: 19 }))).toEqual([])
  })

  it('ask the session\'s party for a teammate, which nobody has outside a session', () => {
    expect(ready(pup())).not.toContain('sparktwin')
    expect(ready(pup(), { teammates: ['sparkmouse'] })).not.toContain('sparktwin')
    expect(ready(pup(), { teammates: ['sparkmouse', 'stonegolem'] })).toContain('sparktwin')
  })

  it('leave out a form its gender never takes, and keep one with no gender', () => {
    const offered = (gender: CharacterDocument['gender']) => evolutionOffers(pup({ gender }), progressPack).map((offer) => offer.to)
    expect(offered('F')).toContain('sparkqueen')
    expect(offered('M')).not.toContain('sparkqueen')
    expect(offered('M')).toContain('sparkshell')
  })
})

describe('evolving', () => {
  it('changes the species, raises the HP by what its maximum gained, and keeps the rest', () => {
    const before = at(20, { hp: 12 })
    const after = evolved(before, 'sparkrat', progressPack)
    const gain = (maxHpOf({ ...before, species: 'sparkrat' }, progressPack) ?? 0) - (maxHpOf(before, progressPack) ?? 0)
    expect(gain).toBeGreaterThan(0)
    expect(after).toMatchObject({ ok: true, character: { species: 'sparkrat', hp: 12 + gain, nickname: before.nickname, level: 20, moves: before.moves, bag: before.bag, revision: before.revision + 1 } })
    // The moves it knew are still moves it may know: the sheet is still a valid one.
    expect(after.ok && checkCharacter(after.character, testRules({ species: ['sparkmouse'] }), progressPack)).toEqual([])
  })

  it('spends the stone or the cord, and nothing for a level', () => {
    const carrying = rat({ bag: [{ item: 'stone', quantity: 2 }, { item: 'cord', quantity: 1 }] })
    expect(evolved(carrying, 'sparklord', progressPack)).toMatchObject({ ok: true, character: { species: 'sparklord', bag: [{ item: 'stone', quantity: 1 }, { item: 'cord', quantity: 1 }] } })
    expect(evolved(carrying, 'sparkking', progressPack)).toMatchObject({ ok: true, character: { species: 'sparkking', bag: [{ item: 'stone', quantity: 2 }] } })
  })

  it('spends nothing for a move, for its stats or for a teammate, and keeps the move', () => {
    const knowing = pup({ moves: [{ id: 'spark', ppUps: 0, pp: 20 }] })
    expect(evolved(knowing, 'sparkdancer', progressPack)).toMatchObject({ ok: true, character: { species: 'sparkdancer', moves: knowing.moves, bag: knowing.bag } })
    expect(evolved(pup({ level: 20 }), 'sparkwall', progressPack)).toMatchObject({ ok: true, character: { species: 'sparkwall' } })
    expect(evolved(pup(), 'sparktwin', progressPack, { teammates: ['stonegolem'] })).toMatchObject({ ok: true, character: { species: 'sparktwin' } })
  })

  it('never makes a Pokémon of a gender its new form cannot be: it loses its gender for a form that has none', () => {
    const rules = testRules({ species: ['sparkpup'] })
    const shell = evolved(pup({ level: 30, gender: 'M' }), 'sparkshell', progressPack)
    expect(shell).toMatchObject({ ok: true, character: { species: 'sparkshell', gender: 'N' } })
    expect(shell.ok && checkCharacter(shell.character, rules, progressPack)).toEqual([])
    expect(evolved(pup({ level: 30, gender: 'F' }), 'sparkqueen', progressPack)).toMatchObject({ ok: true, character: { gender: 'F' } })
    // The form only females take is no evolution of a male.
    expect(evolved(pup({ level: 30, gender: 'M' }), 'sparkqueen', progressPack)).toEqual({ ok: false, problem: 'no-such-evolution' })
  })

  it('leaves a downed Pokémon at 0 HP, and is not for the dead', () => {
    expect(evolved(at(20, { hp: 0, condition: { state: 'downed', stacks: 1 } }), 'sparkrat', progressPack)).toMatchObject({ ok: true, character: { species: 'sparkrat', hp: 0 } })
    expect(evolved(at(20, { hp: 0, condition: { state: 'dead' } }), 'sparkrat', progressPack)).toEqual({ ok: false, problem: 'dead' })
  })

  it('says what is missing, or that the species has no such evolution', () => {
    expect(evolved(at(19), 'sparkrat', progressPack)).toEqual({ ok: false, problem: 'level' })
    expect(evolved(rat(), 'sparklord', progressPack)).toEqual({ ok: false, problem: 'item' })
    expect(evolved(pup(), 'sparkdancer', progressPack)).toEqual({ ok: false, problem: 'move' })
    expect(evolved(pup({ level: 20 }), 'sparkbrute', progressPack)).toEqual({ ok: false, problem: 'stats' })
    expect(evolved(pup(), 'sparktwin', progressPack)).toEqual({ ok: false, problem: 'teammate' })
    expect(evolved(at(50), 'sparklord', progressPack)).toEqual({ ok: false, problem: 'no-such-evolution' })
    expect(evolved(rat(), 'nowhere', progressPack)).toEqual({ ok: false, problem: 'no-such-evolution' })
  })
})

describe('the needs of decisions 396 to 408', () => {
  const kit = (changes: Partial<CharacterDocument> = {}): CharacterDocument => at(changes.level ?? 5, { species: 'sparkkit', money: 0, ...changes })
  const glitter = { id: 'glitter', ppUps: 0, pp: 15 }
  const candies = (red: number, blue: number) => [...(red ? [{ item: 'candyred', quantity: red }] : []), ...(blue ? [{ item: 'candyblue', quantity: blue }] : [])]

  it('wait for a move of the type among its own, and spend the item beside it but not the move', () => {
    const bell = [{ item: 'bell', quantity: 1 }]
    expect(ready(kit({ bag: bell }))).not.toContain('sparkfay')
    expect(ready(kit({ moves: [glitter] }))).not.toContain('sparkfay')
    const knowing = kit({ moves: [glitter], bag: bell })
    expect(ready(knowing)).toContain('sparkfay')
    expect(evolved(knowing, 'sparkfay', progressPack)).toMatchObject({ ok: true, character: { species: 'sparkfay', moves: [glitter], bag: [] } })
    expect(evolved(kit({ bag: bell }), 'sparkfay', progressPack)).toEqual({ ok: false, problem: 'moveType' })
  })

  it('ask the session\'s party for a teammate of the type, which nobody has outside a session, and spend nothing', () => {
    expect(ready(kit({ level: 32 }))).not.toContain('sparkshade')
    expect(ready(kit({ level: 32 }), { teammates: ['stonegolem'] })).not.toContain('sparkshade')
    expect(ready(kit({ level: 31 }), { teammates: ['shadegolem'] })).not.toContain('sparkshade')
    expect(ready(kit({ level: 32 }), { teammates: ['stonegolem', 'shadegolem'] })).toContain('sparkshade')
    const grown = kit({ level: 32 })
    expect(evolved(grown, 'sparkshade', progressPack, { teammates: ['shadegolem'] })).toMatchObject({ ok: true, character: { species: 'sparkshade', bag: grown.bag, money: grown.money } })
    expect(evolved(kit({ level: 32 }), 'sparkshade', progressPack)).toEqual({ ok: false, problem: 'teammateType' })
  })

  it('spend one of several items: the only one its Bag holds, or the one its player picks (decision 405)', () => {
    expect(ready(kit())).not.toContain('sparkcake')
    expect(itemsToPick(kit({ bag: candies(0, 2) }), [{ need: 'anyItem', items: ['candyred', 'candyblue'] }])).toEqual(['candyblue'])
    expect(evolved(kit({ bag: candies(0, 2) }), 'sparkcake', progressPack)).toMatchObject({ ok: true, character: { species: 'sparkcake', bag: candies(0, 1) } })
    // Both: which is spent is the player's to say, and only one it holds.
    const both = kit({ bag: candies(1, 1) })
    expect(itemsToPick(both, [{ need: 'anyItem', items: ['candyred', 'candyblue'] }])).toEqual(['candyred', 'candyblue'])
    expect(evolved(both, 'sparkcake', progressPack)).toEqual({ ok: false, problem: 'item' })
    expect(evolved(both, 'sparkcake', progressPack, undefined, 'candyblue')).toMatchObject({ ok: true, character: { bag: candies(1, 0) } })
    expect(evolved(kit({ bag: candies(1, 0) }), 'sparkcake', progressPack, undefined, 'candyblue')).toEqual({ ok: false, problem: 'item' })
    expect(evolved(kit({ bag: candies(1, 0) }), 'sparkcake', progressPack, undefined, 'bell')).toEqual({ ok: false, problem: 'item' })
  })

  it('wait for a move used so many times, as its sheet counts the uses, and spend nothing', () => {
    expect(ready(kit())).not.toContain('sparkfist')
    expect(ready(kit({ moveUses: [{ move: 'spark', uses: 19 }] }))).not.toContain('sparkfist')
    expect(ready(kit({ moveUses: [{ move: 'tackle', uses: 99 }] }))).not.toContain('sparkfist')
    const counted = kit({ moveUses: [{ move: 'spark', uses: 20 }] })
    expect(ready(counted)).toContain('sparkfist')
    expect(evolved(counted, 'sparkfist', progressPack)).toMatchObject({ ok: true, character: { species: 'sparkfist', moveUses: counted.moveUses, bag: counted.bag } })
    expect(evolved(kit(), 'sparkfist', progressPack)).toEqual({ ok: false, problem: 'moveUses' })
  })

  it('spend its own Pokédollars, and wait while it has fewer', () => {
    expect(ready(kit({ money: 998 }))).not.toContain('sparkgold')
    expect(evolved(kit({ money: 998 }), 'sparkgold', progressPack)).toEqual({ ok: false, problem: 'money' })
    expect(evolved(kit({ money: 999 }), 'sparkgold', progressPack)).toMatchObject({ ok: true, character: { species: 'sparkgold', money: 0 } })
    expect(evolved(kit({ money: 1500 }), 'sparkgold', progressPack)).toMatchObject({ ok: true, character: { money: 501 } })
  })
})

describe('the Ability of a Pokémon that evolves (decision 169)', () => {
  it('keeps its place: first to first, second to second, hidden to hidden', () => {
    expect(abilityAfterEvolving('zap', speciesOf('sparkmouse'), speciesOf('sparkrat'))).toBe('zap')
    expect(abilityAfterEvolving('zap', speciesOf('sparkrat'), speciesOf('sparkduke'))).toBe('calm')
    expect(abilityAfterEvolving('buzz', speciesOf('sparkrat'), speciesOf('sparkduke'))).toBe('storm')
    expect(abilityAfterEvolving('hiddenzap', speciesOf('sparkmouse'), speciesOf('sparkrat'))).toBe('hiddenbuzz')
    expect(abilityAfterEvolving('hiddenbuzz', speciesOf('sparkrat'), speciesOf('sparkking'))).toBe('hiddenking')
    expect(evolved(at(20, { ability: 'hiddenzap' }), 'sparkrat', progressPack)).toMatchObject({ ok: true, character: { ability: 'hiddenbuzz' } })
  })

  it('is the new form\'s first where it has no such place', () => {
    // A second place the new form lacks, and a hidden place it lacks.
    expect(abilityAfterEvolving('buzz', speciesOf('sparkrat'), speciesOf('sparkking'))).toBe('zap')
    expect(abilityAfterEvolving('buzz', speciesOf('sparkrat'), speciesOf('sparklord'))).toBe('lordly')
    expect(abilityAfterEvolving('hiddenbuzz', speciesOf('sparkrat'), speciesOf('sparklord'))).toBe('lordly')
    // An Ability the old form never had.
    expect(abilityAfterEvolving('borrowed', speciesOf('sparkrat'), speciesOf('sparkking'))).toBe('zap')
  })
})
