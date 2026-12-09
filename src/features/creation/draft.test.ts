import { describe, expect, it } from 'vitest'
import type { DataPack } from '../../data/types'
import { maxHpOf } from '../../domain/character-check'
import { ATTRIBUTE_IDS, CREATION_MIN, attributeScores, unplacedPoints } from '../../game-rules/attributes'
import { FEATURE_LEVELS, TRAINING_SEASON_POINTS, TRAINING_SEASON_TV } from '../../game-rules/class-features'
import { CLASSES, CLASS_IDS, type ClassId, classItems } from '../../game-rules/classes'
import { TV_MAX, tvBudget, tvOf } from '../../game-rules/training'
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
  classesOffered,
  creationProblems,
  emptyDraft,
  identityProblems,
  isStepDone,
  movesOffered,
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
    const rules = context(testRules({ species: ['sparkmouse'] }))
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
    expect(attributeCeiling(FULL.attributes, 'strength', { level: 5 })).toBe(49)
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

describe('what a character starts with, where the campaign has no class on (decisions 578 and 625)', () => {
  const mouse = pick('sparkmouse')

  it('needs no class: there is none to take, and the campaign’s objects are its own as they are', () => {
    expect(isStepDone('class', mouse, context())).toBe(true)
    expect(isStepDone('class', mouse, context(testRules({ items: [] })))).toBe(true)
    expect(classesOffered(mouse, context())).toEqual([])
  })

  it('takes no class, whichever is asked', () => {
    for (const id of CLASS_IDS) expect(after([{ choose: 'class', class: id }], undefined, mouse)).toBe(mouse)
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
    expect(isStepDone('class', { ...mouse, heldItem: 'potion' }, context())).toBe(false)
    expect(isStepDone('class', { ...mouse, heldItem: 'rope' }, context())).toBe(false)
  })
})

describe('a class (decisions 610, 621 and 662)', () => {
  // The classes name moves and items of the games: this pack is given what two of them name, a mouse that can learn a mark
  // of each, by a TM its campaign does not allow, and a golem that can learn neither.
  const [first, second] = CLASS_IDS.filter((id) => CLASSES[id].marks && CLASSES[id].opens.length > 0)
  const forAll = CLASS_IDS.find((id) => !CLASSES[id].marks)
  const mouseData = testPack.species.sparkmouse
  if (first === undefined || second === undefined || forAll === undefined || !mouseData) throw new Error('The tests need two classes with a mark that open a move, one open to every Pokémon, and the mouse')
  const markOf = (id: ClassId): string => CLASSES[id].marks?.moves[0] ?? ''
  const opened = (id: ClassId): string[] => [...CLASSES[id].opens]
  const classPack: DataPack = {
    ...testPack,
    species: { ...testPack.species, sparkmouse: { ...mouseData, learnset: [...mouseData.learnset, { move: markOf(first), tm: true }, { move: markOf(second), tm: true }] } },
    moves: { ...testPack.moves, ...Object.fromEntries([...opened(first), ...opened(second)].map((id) => [id, move(id, 20)])) },
    items: { ...Object.fromEntries([first, second, forAll].flatMap((id) => classItems(id)).map((stack) => [stack.item, item(stack.item, true)])), ...testPack.items },
  }
  const classRules = (classes: ClassId[] = [first, second]): CampaignRules => testRules({ classes })
  const classContext = (rules: CampaignRules = classRules()) => ({ pack: classPack, rules })
  const play = (choices: DraftChoice[], rules?: CampaignRules, from: CreationDraft = emptyDraft): CreationDraft => choices.reduce((draft, choice) => choose(draft, choice, classContext(rules)), from)
  const mouse = play([{ choose: 'species', species: 'sparkmouse' }])
  const golem = play([{ choose: 'species', species: 'stonegolem' }])

  it('is offered when the campaign has it on and the Pokémon unlocks it, in the campaign’s order', () => {
    expect(classesOffered(mouse, classContext())).toEqual([first, second])
    expect(classesOffered(mouse, classContext(classRules([second, forAll])))).toEqual([second, forAll])
    expect(classesOffered(golem, classContext())).toEqual([])
    expect(classesOffered(emptyDraft, classContext())).toEqual([])
  })

  it('is taken with the item it suggests held, and the step is then done', () => {
    expect(isStepDone('class', mouse, classContext())).toBe(false)
    const taken = play([{ choose: 'class', class: first }], undefined, mouse)
    expect(taken).toMatchObject({ class: first, heldItem: CLASSES[first].held })
    expect(isStepDone('class', taken, classContext())).toBe(true)
  })

  it('is not taken when the campaign has it off, or the Pokémon does not unlock it', () => {
    expect(play([{ choose: 'class', class: first }], classRules([second]), mouse)).toBe(mouse)
    expect(play([{ choose: 'class', class: first }], undefined, golem)).toBe(golem)
  })

  it('must be taken where one is open: a Pokémon that unlocks none is not playable (decision 662)', () => {
    expect(speciesProblem(mouse, classContext())).toBeUndefined()
    expect(speciesProblem(golem, classContext())).toBe('not-playable')
    // A class open to every Pokémon offers them all.
    expect(speciesProblem(golem, classContext(classRules([first, forAll])))).toBeUndefined()
    expect(isStepDone('class', golem, classContext())).toBe(false)
  })

  it('opens its moves to the Pokémon, and takes them back with it', () => {
    expect(movesOffered(mouse, classContext())).not.toContain(opened(first)[0])
    const taken = play([{ choose: 'class', class: first }, { choose: 'move', move: 'tackle' }, ...opened(first).map((id): DraftChoice => ({ choose: 'move', move: id }))], undefined, mouse)
    expect(taken.moves).toEqual(['tackle', ...opened(first)])
    // Another class opens other moves: those of the first are dropped, the Pokémon's own stay.
    const other = play([{ choose: 'class', class: second }], undefined, taken)
    expect(other.moves).toEqual(['tackle', ...opened(first).filter((id) => opened(second).includes(id))])
  })

  it('gives its items: the one held of another class goes back with it, an object of the campaign stays held (decision 580)', () => {
    const taken = play([{ choose: 'class', class: first }], undefined, mouse)
    expect(play([{ choose: 'class', class: second }], undefined, taken).heldItem).toBe(CLASSES[second].held)
    const holding = play([{ choose: 'held', item: 'berry' }], undefined, taken)
    expect(holding.heldItem).toBe('berry')
    expect(isStepDone('class', holding, classContext())).toBe(true)
    // Every class comes with the campaign's objects.
    expect(play([{ choose: 'class', class: second }], undefined, holding).heldItem).toBe('berry')
    // The item of a class it has not taken is not one it receives.
    expect(play([{ choose: 'held', item: CLASSES[second].held }], undefined, taken).heldItem).toBeUndefined()
  })

  it('is let go, with the item it gave, when the Pokémon becomes one that does not unlock it', () => {
    const taken = play([{ choose: 'class', class: first }], undefined, mouse)
    const changed = play([{ choose: 'species', species: 'stonegolem' }], undefined, taken)
    expect(changed.class).toBeUndefined()
    expect(changed.heldItem).toBeUndefined()
    // An object of the campaign is its own whatever its class.
    const holding = play([{ choose: 'held', item: 'berry' }, { choose: 'species', species: 'stonegolem' }], undefined, taken)
    expect(holding.heldItem).toBe('berry')
  })

  it('adds Training season’s TV and roleplay points to what its level gives, as soon as it is taken (decision 656)', () => {
    const level = FEATURE_LEVELS[0]
    const rules = testRules({ classes: ['fighter', first], startingLevel: level })
    const budget = tvBudget({ level })
    const fighter = play([{ choose: 'class', class: 'fighter' }, { choose: 'tv', stat: 'hp', value: TV_MAX }, { choose: 'attribute', attribute: 'strength', value: 95 }], rules, mouse)
    const other = play([{ choose: 'class', class: first }, { choose: 'tv', stat: 'hp', value: TV_MAX }, { choose: 'attribute', attribute: 'strength', value: 95 }], rules, mouse)
    expect(tvOf(fighter).hp).toBe(budget + TRAINING_SEASON_TV)
    expect(tvOf(other).hp).toBe(budget)
    expect(fighter.attributes.strength - other.attributes.strength).toBe(TRAINING_SEASON_POINTS)
    // Another class taken afterwards has no such points: what was placed with them is over what its level gives.
    const changed = play([{ choose: 'class', class: first }], rules, fighter)
    expect(isStepDone('training', { ...changed, nature: 'bold' }, classContext(rules))).toBe(false)
    expect(isStepDone('training', { ...fighter, nature: 'bold' }, classContext(rules))).toBe(true)
  })

  it('makes a character the rules accept, with its class, the move it opens, its items and the campaign’s objects', () => {
    const invitation: Invitation = { campaign: { id: 'campaign-0001', name: 'Test' }, dataPackVersion: 'test-pack', rules: classRules() }
    const made = play([
      { choose: 'species', species: 'sparkmouse' },
      { choose: 'class', class: first },
      { choose: 'nickname', nickname: 'Volt' },
      { choose: 'gender', gender: 'F' },
      { choose: 'nature', nature: 'bold' },
      ...FULL_CHOICES,
      ...opened(first).map((id): DraftChoice => ({ choose: 'move', move: id })),
    ])
    expect(creationProblems(made, invitation, classPack)).toEqual([])
    const character = toCharacter(made, invitation, classPack, 'character-0009')
    expect(character).toMatchObject({ class: first, moves: opened(first).map((id) => ({ id, ppUps: 0, pp: 20 })), heldItem: CLASSES[first].held })
    // What its class gives without the item held, then what its campaign gives, an item of both counted once.
    const received = new Map<string, number>()
    for (const stack of [...CLASSES[first].bag, ...invitation.rules.items]) received.set(stack.item, (received.get(stack.item) ?? 0) + stack.quantity)
    expect(character?.bag).toEqual([...received].map(([id, quantity]) => ({ item: id, quantity })))
  })

  it('is none for an enemy: made under rules with no class on, it keeps the item the game master gave it', () => {
    const enemy = { ...mouse, heldItem: 'rope' }
    expect(play([{ choose: 'gender', gender: 'F' }], testRules({ classes: [] }), enemy).heldItem).toBe('rope')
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
    expect(character && unplacedPoints(character.attributes, { level: 5 })).toBe(0)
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
