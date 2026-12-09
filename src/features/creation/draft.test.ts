import { describe, expect, it } from 'vitest'
import type { DataPack } from '../../data/types'
import { maxHpOf } from '../../domain/character-check'
import { ATTRIBUTE_IDS, CREATION_MIN, attributeScores, unplacedPoints } from '../../game-rules/attributes'
import { tvOf } from '../../game-rules/training'
import { formsPack } from '../../domain/forms-pack'
import { progressPack } from '../../domain/progress-pack'
import { item, move, testPack, testRules } from '../../domain/test-pack'
import type { Invitation } from '../../shared/codec/codes'
import type { CampaignRules } from '../../shared/schema/rules'
import {
  type CreationDraft,
  type DraftChoice,
  STEPS,
  attributeCeiling,
  choose,
  creationProblems,
  emptyDraft,
  identityProblems,
  isStepDone,
  movesOffered,
  roleInPlace,
  speciesProblem,
  toCharacter,
} from './draft'

const context = (rules: CampaignRules = testRules()) => ({ pack: testPack, rules })
/** Applies choices in order, under the test rules or others. */
const after = (choices: DraftChoice[], rules?: CampaignRules, from: CreationDraft = emptyDraft): CreationDraft =>
  choices.reduce((draft, choice) => choose(draft, choice, context(rules)), from)
const pick = (species: string, from: CreationDraft = emptyDraft): CreationDraft => after([{ choose: 'species', species }], undefined, from)

describe('choosing a species', () => {
  it('fills in the gender and the Ability when the species has only one', () => {
    expect(pick('stonegolem')).toMatchObject({ species: 'stonegolem', gender: 'N', ability: 'sturdy' })
  })

  it('leaves the gender to choose when the species has both, and takes its first Ability until another is chosen (decision 304)', () => {
    const draft = pick('sparkmouse')
    expect(draft.gender).toBeUndefined()
    expect(draft.ability).toBe(testPack.species.sparkmouse?.abilities[0])
  })

  it('keeps an Ability chosen before where the next species can have it', () => {
    const second = testPack.species.sparkmouse?.abilities[1]
    if (!second) throw new Error('The test mouse lost its second Ability')
    const chosen = after([{ choose: 'ability', ability: second }], undefined, pick('sparkmouse'))
    expect(chosen.ability).toBe(second)
  })

  it('keeps the name and the points, drops what no longer fits, and starts the moves over', () => {
    const mouse = after([
      { choose: 'species', species: 'sparkmouse' },
      { choose: 'nickname', nickname: 'Volt' },
      { choose: 'gender', gender: 'F' },
      { choose: 'ability', ability: 'zap' },
      { choose: 'nature', nature: 'bold' },
      { choose: 'tv', stat: 'spe', value: 5 },
      { choose: 'move', move: 'tackle' },
    ])
    const golem = pick('stonegolem', mouse)
    expect(golem).toMatchObject({ nickname: 'Volt', species: 'stonegolem', gender: 'N', ability: 'sturdy', nature: 'bold', moves: [] })
    expect(golem.ivs.spe).toBe(5)
    // Back again: a gender that does not fit a species with a choice is dropped; an Ability that does not fit gives way to its first.
    const back = pick('sparkmouse', golem)
    expect(back.gender).toBeUndefined()
    expect(back.ability).toBe('zap')
  })

  it('changes nothing when it is the species already chosen, or one the data does not have', () => {
    const mouse = after([
      { choose: 'species', species: 'sparkmouse' },
      { choose: 'move', move: 'tackle' },
    ])
    expect(pick('sparkmouse', mouse)).toBe(mouse)
    expect(pick('nosuchmon', mouse)).toBe(mouse)
  })

  it('must be one the campaign offers', () => {
    const rules = testRules({ species: ['sparkmouse'] })
    expect(speciesProblem(emptyDraft, rules)).toBe('none-chosen')
    expect(speciesProblem(pick('stonegolem'), rules)).toBe('not-playable')
    expect(speciesProblem(pick('sparkmouse'), rules)).toBeUndefined()
  })
})

describe('the identity step', () => {
  const done = after([
    { choose: 'species', species: 'sparkmouse' },
    { choose: 'nickname', nickname: 'Volt' },
    { choose: 'gender', gender: 'F' },
    { choose: 'ability', ability: 'zap' },
    { choose: 'nature', nature: 'bold' },
  ])

  it('is done when a name, a gender, a nature and an Ability are chosen', () => {
    expect(identityProblems(done, context())).toEqual({})
  })

  it('says what is still missing', () => {
    expect(identityProblems(pick('sparkmouse'), context())).toEqual({ nickname: 'empty', gender: true, nature: true })
    expect(identityProblems(emptyDraft, context())).toEqual({ nickname: 'empty', gender: true, nature: true, ability: true })
  })

  it('checks the name as it is typed, tidied', () => {
    expect(identityProblems({ ...done, nickname: '  Volt  ' }, context())).toEqual({})
    expect(identityProblems({ ...done, nickname: 'Volt!' }, context())).toEqual({ nickname: 'characters' })
    expect(identityProblems({ ...done, nickname: 'x'.repeat(25) }, context())).toEqual({ nickname: 'too-long' })
  })

  it('asks for no nature where every Pokémon is neutral', () => {
    const withoutNature = after([
      { choose: 'species', species: 'sparkmouse' },
      { choose: 'nickname', nickname: 'Volt' },
      { choose: 'gender', gender: 'F' },
      { choose: 'ability', ability: 'zap' },
    ])
    expect(identityProblems(withoutNature, context(testRules({ natures: 'neutral' })))).toEqual({})
    expect(identityProblems(withoutNature, context())).toEqual({ nature: true })
  })

  it('refuses an Ability or a gender the species cannot have', () => {
    expect(identityProblems({ ...done, ability: 'sturdy', gender: 'N' }, context())).toEqual({ gender: true, ability: true })
  })
})

describe('the combat step', () => {
  const named = after([
    { choose: 'species', species: 'sparkmouse' },
    { choose: 'nickname', nickname: 'Volt' },
    { choose: 'gender', gender: 'F' },
  ])

  it('is done with an Ability, whatever the name and the nature (decision 306)', () => {
    expect(isStepDone('combat', { ...named, nickname: '' }, context())).toBe(true)
    expect(isStepDone('combat', { ...named, ability: 'sturdy' }, context())).toBe(false)
  })

  it('leaves the nature to the TV step, which needs it where natures are chosen (decision 306)', () => {
    expect(isStepDone('training', named, context())).toBe(false)
    expect(isStepDone('training', after([{ choose: 'nature', nature: 'bold' }], undefined, named), context())).toBe(true)
    expect(isStepDone('training', named, context(testRules({ natures: 'neutral' })))).toBe(true)
  })
})

/** The 265 points of creation all placed: 45 in strength, 44 in each of the others. */
const FULL_CHOICES: DraftChoice[] = ATTRIBUTE_IDS.map((attribute) => ({ choose: 'attribute', attribute, value: attribute === 'strength' ? 45 : 44 }))
const FULL = after(FULL_CHOICES)

describe('placing roleplay attributes', () => {
  const named = after([
    { choose: 'species', species: 'sparkmouse' },
    { choose: 'nickname', nickname: 'Volt' },
    { choose: 'gender', gender: 'F' },
  ])

  it('starts every attribute at the least (decision 302), and lets the points wait (decision 307)', () => {
    expect(ATTRIBUTE_IDS.every((attribute) => emptyDraft.attributes[attribute] === CREATION_MIN)).toBe(true)
    expect(isStepDone('identity', named, context())).toBe(true)
    expect(isStepDone('identity', after(FULL_CHOICES, undefined, named), context())).toBe(true)
  })

  it('never goes under 5', () => {
    expect(after([{ choose: 'attribute', attribute: 'strength', value: 0 }]).attributes.strength).toBe(5)
  })

  it('goes over the 300 only as far as the level’s extra points allow', () => {
    // The test campaign starts at level 5: four extra points.
    // All 265 placed: strength rises by the four extra points only.
    expect(after([{ choose: 'attribute', attribute: 'strength', value: 80 }], undefined, FULL).attributes.strength).toBe(49)
    expect(attributeCeiling(FULL.attributes, 'strength', 5)).toBe(49)
    // At level 1 there are none: nothing rises until something else is lowered.
    const levelOne = testRules({ startingLevel: 1 })
    expect(after([{ choose: 'attribute', attribute: 'strength', value: 80 }], levelOne, FULL).attributes.strength).toBe(45)
    const moved = after(
      [
        { choose: 'attribute', attribute: 'charisma', value: 24 },
        { choose: 'attribute', attribute: 'strength', value: 80 },
      ],
      levelOne,
      FULL,
    )
    expect(moved.attributes.strength).toBe(65)
  })

  it('goes past 75, up to 95, when the level gives enough extra points', () => {
    const veteran = testRules({ startingLevel: 60 })
    expect(after([{ choose: 'attribute', attribute: 'strength', value: 120 }], veteran, FULL).attributes.strength).toBe(95)
  })
})

describe('placing TV', () => {
  it('stops at the TV of the level, and at what one stat takes', () => {
    // Level 5: 15 TV.
    const spent = after([
      { choose: 'tv', stat: 'hp', value: 6 },
      { choose: 'tv', stat: 'spe', value: 31 },
    ])
    expect(tvOf(spent)).toMatchObject({ hp: 6, spe: 9 })
    expect(after([{ choose: 'tv', stat: 'atk', value: 999 }], testRules({ startingLevel: 100 }))).toMatchObject({ ivs: { atk: 31 }, evs: { atk: 252 } })
  })

  it('gives points back when a stat is lowered', () => {
    const moved = after([
      { choose: 'tv', stat: 'hp', value: 15 },
      { choose: 'tv', stat: 'hp', value: 2 },
      { choose: 'tv', stat: 'atk', value: 31 },
    ])
    expect(tvOf(moved)).toMatchObject({ hp: 2, atk: 13 })
  })

  it('may leave TV unplaced, and is not done with more than the level gives', () => {
    // With its nature chosen, which the TV step asks for too (decision 306).
    const natured = { ...emptyDraft, nature: 'bold' }
    expect(isStepDone('training', natured, context())).toBe(true)
    expect(isStepDone('training', { ...natured, ivs: { ...emptyDraft.ivs, hp: 16 } }, context())).toBe(false)
  })
})

describe('choosing moves', () => {
  const mouse = pick('sparkmouse')

  it('offers what the rules allow at the starting level, common moves included', () => {
    expect(movesOffered(mouse, context())).toEqual(['tackle', 'onechance', 'shared'])
    expect(movesOffered(mouse, context(testRules({ moveAccess: 'level-up-tm-tutor-egg' })))).toEqual(['tackle', 'onechance', 'tmwave', 'eggkick', 'shared'])
    expect(movesOffered(emptyDraft, context())).toEqual([])
  })

  it('adds a move, takes it back out, and ignores one that is not offered', () => {
    const one = after([{ choose: 'move', move: 'tackle' }], undefined, mouse)
    expect(one.moves).toEqual(['tackle'])
    expect(after([{ choose: 'move', move: 'megabolt' }], undefined, one).moves).toEqual(['tackle'])
    expect(after([{ choose: 'move', move: 'tackle' }], undefined, one).moves).toEqual([])
  })

  it('takes no more than six', () => {
    const wide = testRules({ startingLevel: 50, moveAccess: 'level-up-tm-tutor-egg' })
    const all = ['tackle', 'spark', 'megabolt', 'onechance', 'tmwave', 'eggkick', 'shared']
    const draft = after([{ choose: 'species', species: 'sparkmouse' }, ...all.map((move): DraftChoice => ({ choose: 'move', move }))], wide)
    expect(draft.moves).toEqual(all.slice(0, 6))
  })

  it('needs at least one (decision 293)', () => {
    expect(isStepDone('moves', mouse, context())).toBe(false)
    expect(isStepDone('moves', after([{ choose: 'move', move: 'tackle' }], undefined, mouse), context())).toBe(true)
  })

  it('needs every one of them to be offered still', () => {
    // A draft from elsewhere, or made under other rules: a move this Pokémon is not offered.
    expect(isStepDone('moves', { ...mouse, moves: ['tackle', 'megabolt'] }, context())).toBe(false)
  })
})

describe('the six places of its moves', () => {
  const mouse = pick('sparkmouse')
  const put = (slot: number, move: string | undefined, from: CreationDraft = mouse): CreationDraft => after([{ choose: 'slot', slot, move }], undefined, from)

  it('fill from the first, whichever place is pressed', () => {
    expect(put(4, 'tackle').moves).toEqual(['tackle'])
    expect(put(1, 'shared', put(4, 'tackle')).moves).toEqual(['tackle', 'shared'])
  })

  it('take another move in the place of the one there', () => {
    const two = put(1, 'shared', put(0, 'tackle'))
    expect(put(0, 'onechance', two).moves).toEqual(['onechance', 'shared'])
  })

  it('are emptied, the moves after closing up', () => {
    const two = put(1, 'shared', put(0, 'tackle'))
    expect(put(0, undefined, two).moves).toEqual(['shared'])
    expect(put(3, undefined, two)).toBe(two)
  })

  it('refuse a move known in another place, and one that is not offered', () => {
    const two = put(1, 'shared', put(0, 'tackle'))
    expect(put(1, 'tackle', two)).toBe(two)
    expect(put(2, 'megabolt', two)).toBe(two)
  })

  it('are six at most', () => {
    const wide = testRules({ startingLevel: 50, moveAccess: 'level-up-tm-tutor-egg' })
    const six = after([{ choose: 'species', species: 'sparkmouse' }, ...['tackle', 'spark', 'megabolt', 'onechance', 'tmwave', 'eggkick'].map((move, slot): DraftChoice => ({ choose: 'slot', slot, move }))], wide)
    expect(six.moves).toHaveLength(6)
    expect(after([{ choose: 'slot', slot: 6, move: 'shared' }], wide, six)).toBe(six)
  })
})

describe('what a character starts with, where the campaign has no role on (decision 578)', () => {
  it('needs no pack: the campaign’s objects are its own as they are', () => {
    expect(isStepDone('items', emptyDraft, context())).toBe(true)
    expect(isStepDone('items', emptyDraft, context(testRules({ items: [] })))).toBe(true)
  })

  it('takes no pack of a role that is off', () => {
    expect(after([{ choose: 'pack', pack: 'role:bastion' }]).pack).toBeUndefined()
  })

  it('lets the Pokémon hold one of those objects, if it can be held (decision 580)', () => {
    expect(after([{ choose: 'held', item: 'berry' }]).heldItem).toBe('berry')
    // A Potion cannot be held; a rope is not given.
    expect(after([{ choose: 'held', item: 'potion' }]).heldItem).toBeUndefined()
    expect(after([{ choose: 'held', item: 'rope' }]).heldItem).toBeUndefined()
  })

  it('puts the held item back when asked', () => {
    const holding = after([{ choose: 'held', item: 'berry' }])
    expect(after([{ choose: 'held', item: undefined }], undefined, holding).heldItem).toBeUndefined()
  })

  it('is not finished while it holds what a Pokémon cannot hold, or what it was not given', () => {
    expect(isStepDone('items', { ...emptyDraft, heldItem: 'potion' }, context())).toBe(false)
    expect(isStepDone('items', { ...emptyDraft, heldItem: 'rope' }, context())).toBe(false)
  })
})

describe('a role', () => {
  // The roles name moves and items of the games: this pack is given the few these tests need, and a species of another first type.
  const stonegolem = testPack.species.stonegolem
  if (!stonegolem) throw new Error('The test pack lost its second species')
  const rolesPack: DataPack = {
    ...testPack,
    species: { ...testPack.species, stonegolem: { ...stonegolem, types: ['Rock', 'Ground'] } },
    moves: { ...testPack.moves, protect: move('protect', 10), followme: move('followme', 20), headbutt: move('headbutt', 15), rocktomb: move('rocktomb', 15), quickattack: move('quickattack', 30) },
    items: { ...testPack.items, rockyhelmet: item('rockyhelmet', true), oranberry: item('oranberry', true), potion: item('potion', false) },
  }
  const rolesContext = (rules: CampaignRules = testRules({ roles: ['bastion', 'striker'] })) => ({ pack: rolesPack, rules })
  const play = (choices: DraftChoice[], rules?: CampaignRules, from: CreationDraft = emptyDraft): CreationDraft => choices.reduce((draft, choice) => choose(draft, choice, rolesContext(rules)), from)
  const mouse = play([{ choose: 'species', species: 'sparkmouse' }])

  it('puts its two moves in the first places free, the typed one of the Pokémon’s first type', () => {
    expect(play([{ choose: 'role', role: 'striker' }], undefined, mouse).moves).toEqual(['headbutt', 'quickattack'])
    expect(play([{ choose: 'species', species: 'stonegolem' }, { choose: 'role', role: 'striker' }]).moves).toEqual(['rocktomb', 'quickattack'])
  })

  it('leaves a move already in place where it is, and adds only the other', () => {
    const placed = play([{ choose: 'move', move: 'tackle' }, { choose: 'move', move: 'protect' }, { choose: 'role', role: 'bastion' }], undefined, mouse)
    expect(placed.moves).toEqual(['tackle', 'protect', 'followme'])
  })

  it('changes nothing without room for its moves, or when the campaign has it off', () => {
    const full = { ...mouse, moves: ['tackle', 'spark', 'onechance', 'shared', 'protect'] }
    expect(play([{ choose: 'role', role: 'striker' }], undefined, full)).toBe(full)
    expect(play([{ choose: 'role', role: 'bastion' }], testRules({ roles: ['striker'] }), mouse)).toBe(mouse)
    // A role that is off opens none of its moves either.
    expect(movesOffered(mouse, rolesContext(testRules({ roles: ['striker'] })))).not.toContain('followme')
  })

  it('is the one whose pack the Items step opens on, while its moves are all in place', () => {
    const striker = play([{ choose: 'move', move: 'tackle' }, { choose: 'role', role: 'bastion' }, { choose: 'role', role: 'striker' }], undefined, mouse)
    // Both roles' moves are in place: the one placed first.
    expect(roleInPlace(striker, rolesContext())).toBe('bastion')
    expect(roleInPlace(play([{ choose: 'slot', slot: 1, move: undefined }], undefined, striker), rolesContext())).toBe('striker')
    expect(roleInPlace(mouse, rolesContext())).toBeUndefined()
  })

  it('has a pack to take where a role is on, which comes with the item it suggests held', () => {
    expect(isStepDone('items', mouse, rolesContext())).toBe(false)
    const bastion = play([{ choose: 'pack', pack: 'role:bastion' }], undefined, mouse)
    expect(bastion).toMatchObject({ pack: 'role:bastion', heldItem: 'rockyhelmet' })
    expect(isStepDone('items', bastion, rolesContext())).toBe(true)
    // Another role's pack does not give that item: it goes back with its pack.
    expect(play([{ choose: 'pack', pack: 'role:striker' }], undefined, bastion).heldItem).not.toBe('rockyhelmet')
    // The pack of a role that is off is not there to choose.
    expect(play([{ choose: 'pack', pack: 'role:warden' }], undefined, mouse).pack).toBeUndefined()
  })

  it('may hold an object of the campaign in place of the item its role suggests, and keeps it from pack to pack (decision 580)', () => {
    const holding = play([{ choose: 'pack', pack: 'role:bastion' }, { choose: 'held', item: 'berry' }], undefined, mouse)
    expect(holding.heldItem).toBe('berry')
    expect(isStepDone('items', holding, rolesContext())).toBe(true)
    // Every pack comes with the campaign's objects.
    expect(play([{ choose: 'pack', pack: 'role:striker' }], undefined, holding).heldItem).toBe('berry')
    // Before a pack is taken, nothing is received yet: nothing can be held.
    expect(play([{ choose: 'held', item: 'berry' }], undefined, mouse).heldItem).toBeUndefined()
  })

  it('makes a character the rules accept, its pack and the campaign’s objects in its Bag', () => {
    const invitation: Invitation = { campaign: { id: 'campaign-0001', name: 'Test' }, dataPackVersion: 'test-pack', rules: testRules({ roles: ['bastion', 'striker'] }) }
    const made = play([
      { choose: 'species', species: 'stonegolem' },
      { choose: 'nickname', nickname: 'Rocky' },
      { choose: 'nature', nature: 'bold' },
      ...FULL_CHOICES,
      { choose: 'role', role: 'bastion' },
      { choose: 'pack', pack: 'role:bastion' },
    ])
    expect(creationProblems(made, invitation, rolesPack)).toEqual([])
    expect(toCharacter(made, invitation, rolesPack, 'character-0009')).toMatchObject({
      moves: [
        { id: 'protect', ppUps: 0, pp: 10 },
        { id: 'followme', ppUps: 0, pp: 20 },
      ],
      heldItem: 'rockyhelmet',
      // Three Potions of its role and three of its campaign are six.
      bag: [
        { item: 'potion', quantity: 6 },
        { item: 'oranberry', quantity: 2 },
        { item: 'berry', quantity: 1 },
      ],
    })
  })
})

describe('the character a finished draft makes', () => {
  const invitation: Invitation = { campaign: { id: 'campaign-0001', name: 'Test' }, dataPackVersion: 'test-pack', rules: testRules() }
  const finished = after([
    { choose: 'species', species: 'sparkmouse' },
    { choose: 'nickname', nickname: '  Volt ' },
    { choose: 'gender', gender: 'F' },
    { choose: 'ability', ability: 'zap' },
    { choose: 'nature', nature: 'bold' },
    ...FULL_CHOICES,
    { choose: 'attribute', attribute: 'charisma', value: 48 },
    { choose: 'tv', stat: 'spe', value: 9 },
    { choose: 'tv', stat: 'hp', value: 6 },
    { choose: 'move', move: 'tackle' },
    { choose: 'move', move: 'shared' },
    { choose: 'held', item: 'berry' },
  ])

  it('passes every rule of creation', () => {
    expect(STEPS.every((step) => isStepDone(step, finished, context()))).toBe(true)
    expect(creationProblems(finished, invitation, testPack)).toEqual([])
  })

  it('starts at the campaign’s level and money, at full HP and PP, with the objects its campaign gives', () => {
    const character = toCharacter(finished, invitation, testPack, 'character-0009')
    expect(character).toMatchObject({
      id: 'character-0009',
      campaign: { id: 'campaign-0001', name: 'Test', rulesVersion: 1 },
      nickname: 'Volt',
      level: 5,
      exp: 125,
      money: 500,
      nature: 'bold',
      moves: [
        { id: 'tackle', ppUps: 0, pp: 35 },
        { id: 'shared', ppUps: 0, pp: 10 },
      ],
      heldItem: 'berry',
      bag: [{ item: 'potion', quantity: 3 }],
      condition: { state: 'standing' },
    })
    // Full HP, whatever its points make its maximum.
    expect(character && character.hp).toBe(character && maxHpOf(character, testPack))
    // 304 points in all: the 300 of creation, and the four that level 5 adds.
    expect(character && attributeScores(character.attributes)).toMatchObject({ charisma: 48, strength: 45 })
    expect(character && unplacedPoints(character.attributes, 5)).toBe(0)
  })

  it('holds nothing and keeps the whole pack when no item was chosen to hold', () => {
    const character = toCharacter(after([{ choose: 'held', item: undefined }], undefined, finished), invitation, testPack, 'character-0009')
    expect(character?.heldItem).toBeUndefined()
    expect(character?.bag).toEqual([
      { item: 'potion', quantity: 3 },
      { item: 'berry', quantity: 1 },
    ])
  })

  it('has no nature where every Pokémon is neutral, whatever was picked before', () => {
    const neutral: Invitation = { ...invitation, rules: testRules({ natures: 'neutral' }) }
    const character = toCharacter(finished, neutral, testPack, 'character-0009')
    expect(character && 'nature' in character).toBe(false)
    expect(creationProblems(finished, neutral, testPack)).toEqual([])
  })

  it('is not made while a step is unfinished', () => {
    const noName = after([{ choose: 'nickname', nickname: '' }], undefined, finished)
    expect(toCharacter(noName, invitation, testPack, 'character-0009')).toBeUndefined()
    expect(creationProblems({ ...finished, moves: [] }, invitation, testPack)).toBeUndefined()
  })
})

describe('the sex of a Pokémon the engine splits by gender (decision 409)', () => {
  // In the progress pack the cat's females are its female form: another hidden Ability, and Glitter among their moves.
  const catContext = { pack: progressPack, rules: testRules({ species: ['sparkcat'], startingLevel: 30 }) }
  const step = (draft: CreationDraft, choice: DraftChoice): CreationDraft => choose(draft, choice, catContext)
  const male = [{ choose: 'species', species: 'sparkcat' }, { choose: 'gender', gender: 'M' }, { choose: 'ability', ability: 'trick' }, { choose: 'move', move: 'tackle' }] as const

  it('puts its Ability back by its place, and offers the form\'s moves', () => {
    const draft = male.reduce<CreationDraft>((made, choice) => step(made, choice), emptyDraft)
    expect(draft).toMatchObject({ gender: 'M', ability: 'trick', moves: ['tackle'] })
    expect(movesOffered(draft, catContext)).not.toContain('glitter')
    const female = step(draft, { choose: 'gender', gender: 'F' })
    expect(female).toMatchObject({ gender: 'F', ability: 'charm', moves: ['tackle'] })
    expect(movesOffered(female, catContext)).toContain('glitter')
  })

  it('drops a move the other sex cannot have', () => {
    const female = step(step(step(emptyDraft, { choose: 'species', species: 'sparkcat' }), { choose: 'gender', gender: 'F' }), { choose: 'move', move: 'glitter' })
    expect(female.moves).toEqual(['glitter'])
    expect(step(female, { choose: 'gender', gender: 'M' }).moves).toEqual([])
  })
})

describe('choosing a form (decision 389)', () => {
  // In the forms pack the mouse has a northern form for life: other Abilities, a hidden one among them, and Tackle alone to learn.
  const formsContext = (pack: DataPack = formsPack) => ({ pack, rules: testRules({ species: ['sparkmouse', 'stonegolem'] }) })
  const steps = (choices: readonly DraftChoice[], pack?: DataPack): CreationDraft => choices.reduce((made, choice) => choose(made, choice, formsContext(pack)), emptyDraft)
  const mouse = [{ choose: 'species', species: 'sparkmouse' }, { choose: 'ability', ability: 'hiddenzap' }, { choose: 'move', move: 'tackle' }, { choose: 'move', move: 'onechance' }] as const

  it('keeps the Ability\'s place, drops a move the form cannot know, and goes back the same way (decision 431)', () => {
    const north = steps([...mouse, { choose: 'form', form: 'sparkmousenorth' }])
    expect(north).toMatchObject({ species: 'sparkmouse', form: 'sparkmousenorth', ability: 'frost', moves: ['tackle'] })
    const back = steps([...mouse, { choose: 'form', form: 'sparkmousenorth' }, { choose: 'form', form: undefined }])
    expect(back.ability).toBe('hiddenzap')
    expect('form' in back).toBe(false)
  })

  it('takes no form of another species, nor one an item or a move gives', () => {
    const draft = steps(mouse)
    expect(choose(draft, { choose: 'form', form: 'sparkratnorth' }, formsContext())).toBe(draft)
    expect(choose(draft, { choose: 'form', form: 'sparkmouseplate' }, formsContext())).toBe(draft)
    expect(choose(draft, { choose: 'form', form: 'nosuchform' }, formsContext())).toBe(draft)
  })

  it('applies the form\'s genders as a species\' are', () => {
    const north = formsPack.forms.sparkmousenorth
    if (north?.kind !== 'life') throw new Error('The forms pack lost its northern mouse')
    const femaleOnly: DataPack = { ...formsPack, forms: { ...formsPack.forms, sparkmousenorth: { ...north, genders: ['F'] } } }
    expect(steps([...mouse, { choose: 'gender', gender: 'M' }, { choose: 'form', form: 'sparkmousenorth' }], femaleOnly).gender).toBe('F')
    expect(steps([...mouse, { choose: 'form', form: 'sparkmousenorth' }], femaleOnly).gender).toBe('F')
  })

  it('is let go with another species', () => {
    const golem = steps([...mouse, { choose: 'form', form: 'sparkmousenorth' }, { choose: 'species', species: 'stonegolem' }])
    expect('form' in golem).toBe(false)
  })
})
