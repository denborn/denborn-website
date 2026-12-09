import { describe, expect, it } from 'vitest'
import type { DataPack } from '../data/types'
import { FEATURE_LEVELS, TRAINING_SEASON_POINTS, TRAINING_SEASON_TV, enragedAttack } from '../game-rules/class-features'
import { PUNCH_MOVES } from '../game-rules/class-lists'
import { CLASSES, type ClassId, classItems } from '../game-rules/classes'
import { expForLevel } from '../game-rules/exp'
import { tvBudget } from '../game-rules/training'
import type { CharacterDocument } from '../shared/schema/character'
import type { CampaignRules } from '../shared/schema/rules'
import { type CharacterProblem, type CreationProblem, checkCharacter, checkCreation, maxHpOf, statsOf } from './character-check'
import { item, move, newcomer, testPack, testRules } from './test-pack'

const kinds = (problems: readonly (CharacterProblem | CreationProblem)[]): string[] => problems.map((problem) => problem.kind)
const check = (changes: Partial<CharacterDocument>, rules = testRules()): string[] => kinds(checkCharacter(newcomer(changes), rules, testPack))
const create = (changes: Partial<CharacterDocument>, rules = testRules()): string[] => kinds(checkCreation(newcomer(changes), rules, testPack))

describe('a character at any time', () => {
  it('is accepted when everything follows its rules', () => {
    expect(check({})).toEqual([])
  })

  it('is refused when checked against another version of the rules', () => {
    expect(checkCharacter(newcomer(), testRules({ version: 2 }), testPack)).toEqual([{ kind: 'other-rules-version', character: 1, rules: 2 }])
  })

  it.each([
    ['a species the data does not have', { species: 'nosuchmon' }, 'unknown-species'],
    ['a gender its species cannot be', { species: 'stonegolem', gender: 'F' as const, ability: 'sturdy' }, 'gender'],
    ['an Ability its species cannot have', { ability: 'sturdy' }, 'ability'],
    ['a nature the data does not have', { nature: 'nosuchnature' }, 'unknown-nature'],
    ['no nature where players choose one', { nature: undefined }, 'nature-missing'],
    ['EXP that is not its level’s', { exp: expForLevel(6) }, 'exp-does-not-match-level'],
    ['a level under the campaign’s starting level', { level: 4, exp: expForLevel(4) }, 'below-starting-level'],
    ['a held item that cannot be held', { heldItem: 'potion' }, 'held-item'],
    ['a bag item the data does not have', { bag: [{ item: 'nosuchitem', quantity: 1 }] }, 'unknown-item'],
    ['the same item in two stacks', { bag: [{ item: 'potion', quantity: 1 }, { item: 'potion', quantity: 2 }] }, 'repeated-item'],
    ['a name with a character that is not allowed', { nickname: 'Volt!' }, 'nickname'],
    ['a name stored untidied', { nickname: ' Volt' }, 'nickname'],
  ])('is refused with %s', (_, changes, problem) => {
    expect(check(changes)).toContain(problem)
  })

  it('must have no nature when the campaign makes every Pokémon neutral', () => {
    const neutral = testRules({ natures: 'neutral' })
    expect(check({ nature: 'bold' }, neutral)).toEqual(['nature-not-allowed'])
    expect(check({ nature: undefined }, neutral)).toEqual([])
  })

  it('reports each broken budget with its detail', () => {
    const problems = checkCharacter(newcomer({ ivs: { hp: 16, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }), testRules(), testPack)
    // At level 5 there are 15 TV.
    expect(problems).toEqual([{ kind: 'training', problem: { kind: 'over-budget', by: 1 } }])
  })

  it('reports each broken attribute rule with its detail', () => {
    const attributes = newcomer().attributes
    const problems = checkCharacter(newcomer({ attributes: { ...attributes, gained: { ...attributes.gained, charisma: 5 } } }), testRules(), testPack)
    // Level 5 gives 4 points.
    expect(problems).toEqual([{ kind: 'attributes', problem: { kind: 'too-many-gained', by: 1 } }])
  })
})

describe('a character’s moves', () => {
  const slot = (id: string, pp: number, ppUps = 0) => ({ id, pp, ppUps })

  it('may be level-up moves at or under its level, and the campaign’s common moves', () => {
    expect(check({ moves: [slot('tackle', 35), slot('shared', 10)] })).toEqual([])
    expect(check({ moves: [slot('spark', 20)] })).toEqual(['move-not-eligible'])
    expect(check({ level: 10, exp: expForLevel(10), moves: [slot('spark', 20)] })).toEqual([])
  })

  it('may be TM and egg moves only when the campaign allows them', () => {
    const moves = [slot('tmwave', 20), slot('eggkick', 15)]
    expect(check({ moves })).toEqual(['move-not-eligible', 'move-not-eligible'])
    expect(check({ moves }, testRules({ moveAccess: 'level-up-tm-tutor-egg' }))).toEqual([])
  })

  it('cannot be the same move twice, nor a move the data does not have', () => {
    expect(check({ moves: [slot('tackle', 35), slot('tackle', 35)] })).toEqual(['repeated-move'])
    expect(check({ moves: [slot('nosuchmove', 1)] })).toEqual(['unknown-move'])
  })

  it('have at most their base PP, plus a fifth per PP Up', () => {
    expect(check({ moves: [slot('tackle', 36)] })).toEqual(['pp-above-max'])
    expect(check({ moves: [slot('tackle', 42, 1)] })).toEqual([])
    expect(check({ moves: [slot('tackle', 43, 1)] })).toEqual(['pp-above-max'])
  })

  it('cannot take a PP Up when their PP are fixed', () => {
    expect(check({ moves: [slot('onechance', 1, 1)] })).toEqual(['pp-ups-not-allowed'])
  })
})

describe('a character’s HP and condition', () => {
  const full = maxHpOf(newcomer(), testPack) ?? 0

  it('standing: between 1 and its maximum', () => {
    expect(check({ hp: 1 })).toEqual([])
    expect(check({ hp: 0 })).toEqual(['hp'])
    expect(check({ hp: full + 1 })).toEqual(['hp'])
  })

  it('downed or dead: no HP, and no status condition', () => {
    expect(check({ hp: 0, condition: { state: 'downed', stacks: 2 } })).toEqual([])
    expect(check({ hp: 3, condition: { state: 'downed', stacks: 2 } })).toEqual(['hp'])
    expect(check({ hp: 0, condition: { state: 'dead' }, status: 'psn' })).toEqual(['status-while-down'])
  })
})

describe('a character just created', () => {
  it('is accepted at the starting level, with full HP and PP, the starting money and the objects its campaign gives', () => {
    expect(create({})).toEqual([])
  })

  it('may hold nothing, with everything it received in its bag', () => {
    expect(create({ heldItem: undefined, bag: [{ item: 'berry', quantity: 1 }, { item: 'potion', quantity: 3 }] })).toEqual([])
  })

  it('starts with nothing where the campaign gives no object and has no class on', () => {
    const bare = testRules({ items: [] })
    expect(create({ heldItem: undefined, bag: [] }, bare)).toEqual([])
    expect(create({}, bare)).toEqual(['not-starting-items'])
  })

  it.each([
    ['a species the campaign does not offer', { species: 'stonegolem', gender: 'N' as const, ability: 'sturdy' }, testRules({ species: ['sparkmouse'] }), 'species-not-playable'],
    ['a level above the starting level', { level: 6, exp: expForLevel(6) }, testRules(), 'not-starting-level'],
    ['EXP beyond the level’s threshold', { exp: expForLevel(5) + 1 }, testRules(), 'not-starting-level'],
    ['other money than the starting money', { money: 501 }, testRules(), 'not-starting-money'],
    ['less than full HP', { hp: 1 }, testRules(), 'not-full-hp'],
    ['a status condition', { status: 'par' as const }, testRules(), 'not-full-hp'],
    ['a move short of PP', { moves: [{ id: 'tackle', ppUps: 0, pp: 34 }] }, testRules(), 'pp-not-full'],
    ['fewer items than it received', { bag: [{ item: 'potion', quantity: 2 }] }, testRules(), 'not-starting-items'],
    ['an item nobody gave it', { bag: [{ item: 'potion', quantity: 3 }, { item: 'rope', quantity: 1 }] }, testRules(), 'not-starting-items'],
  ])('is refused with %s', (_, changes, rules, problem) => {
    expect(create(changes, rules)).toEqual([problem])
  })
})

describe('a character made with a class (decisions 610, 621 and 662)', () => {
  // A class names moves and items of the games: this pack is given the Bastion's, and its mouse can learn one of its marks.
  const id: ClassId = 'bastion'
  const own = CLASSES[id]
  const [mark] = own.marks?.moves ?? []
  const [opened] = own.opens
  const mouse = testPack.species.sparkmouse
  if (!mouse || mark === undefined || opened === undefined) throw new Error('The test needs a mouse, and a class with a mark that opens a move')
  const classPack: DataPack = {
    ...testPack,
    // By a TM, out of reach under this campaign's ruling: a mark is a move anywhere in the learnset (decision 611).
    species: { ...testPack.species, sparkmouse: { ...mouse, learnset: [...mouse.learnset, { move: mark, tm: true }] } },
    moves: { ...testPack.moves, [opened]: move(opened, 20) },
    items: { ...testPack.items, ...Object.fromEntries(classItems(id).map((stack) => [stack.item, item(stack.item, true)])) },
  }
  const on = (items: CampaignRules['items'] = []): CampaignRules => testRules({ classes: [id], items })
  const bastion = newcomer({ class: id, moves: [{ id: opened, ppUps: 0, pp: 20 }], heldItem: own.held, bag: own.bag.map((stack) => ({ ...stack })) })
  const classProblems = (character: CharacterDocument, rules: CampaignRules, pack: DataPack): unknown[] => checkCreation(character, rules, pack).filter((problem) => problem.kind === 'class')

  it('is accepted with a class the campaign has on that its Pokémon unlocks, the move the class opens and the items it gives', () => {
    expect(checkCreation(bastion, on(), classPack)).toEqual([])
  })

  it('is refused a class the campaign has off', () => {
    expect(checkCreation(bastion, testRules({ classes: ['fighter'], items: [] }), classPack)).toEqual([{ kind: 'class', problem: 'not-on' }])
    expect(classProblems(bastion, testRules({ items: [] }), classPack)).toEqual([{ kind: 'class', problem: 'not-on' }])
  })

  it('is refused a class its Pokémon does not unlock', () => {
    expect(classProblems(bastion, on(), { ...classPack, species: testPack.species })).toEqual([{ kind: 'class', problem: 'not-unlocked' }])
  })

  it('must take a class where one is open to it: the campaign’s objects alone are not a start', () => {
    const rules = on([{ item: 'potion', quantity: 3 }, { item: 'berry', quantity: 1 }])
    expect(checkCreation(newcomer(), rules, classPack)).toEqual([{ kind: 'class', problem: 'missing' }])
  })

  it('is not offered at all where its Pokémon unlocks none of the classes that are on', () => {
    const rules = on([{ item: 'potion', quantity: 3 }, { item: 'berry', quantity: 1 }])
    expect(checkCreation(newcomer(), rules, testPack)).toEqual([{ kind: 'class', problem: 'none-open' }])
  })

  it('receives the campaign’s objects with its class’s items, an item of both counted once (decision 578)', () => {
    const rules = on([{ item: 'potion', quantity: 2 }, { item: 'rope', quantity: 1 }])
    const both = { ...bastion, bag: [...own.bag.map((stack) => (stack.item === 'potion' ? { ...stack, quantity: stack.quantity + 2 } : stack)), { item: 'rope', quantity: 1 }] }
    expect(kinds(checkCreation(both, rules, classPack))).toEqual([])
    // Its class's items alone are no longer what it starts with.
    expect(kinds(checkCreation(bastion, rules, classPack))).toEqual(['not-starting-items'])
  })

  it('may hold an object of its campaign in place of the item its class suggests (decision 580)', () => {
    const holdingBerry = { ...bastion, heldItem: 'berry', bag: [{ item: own.held, quantity: 1 }, ...own.bag] }
    expect(kinds(checkCreation(holdingBerry, on([{ item: 'berry', quantity: 1 }]), classPack))).toEqual([])
  })

  it('keeps its class afterwards, whatever the campaign has on since (decision 626)', () => {
    expect(checkCharacter(bastion, testRules({ classes: [] }), classPack)).toEqual([])
  })

  it('knows the move its class opens only with that class: made before the classes, it is refused it (decision 629)', () => {
    const before: CharacterDocument = { ...bastion }
    delete before.class
    expect(kinds(checkCharacter(before, on(), classPack))).toEqual(['move-not-eligible'])
  })
})

describe('what a class adds to a character’s numbers', () => {
  /** That much TV placed, in two stats: no stat's IVs hold more than 31. */
  const spent = (tv: number): Partial<CharacterDocument> => ({ ivs: { hp: Math.min(tv, 31), atk: Math.max(0, tv - 31), def: 0, spa: 0, spd: 0, spe: 0 } })
  const budget = tvBudget({ level: FEATURE_LEVELS[0] })

  it('is Training season’s TV and roleplay points, for a character that has the feature (decision 656)', () => {
    const level = FEATURE_LEVELS[0]
    const grown = { level, exp: expForLevel(level) }
    const more = { ...grown, ...spent(budget + TRAINING_SEASON_TV), attributes: { creation: newcomer().attributes.creation, gained: { ...newcomer().attributes.gained, strength: level - 1 + TRAINING_SEASON_POINTS } } }
    expect(check({ ...more, class: 'fighter' })).toEqual([])
    expect(check({ ...more, class: 'arcanist' })).toEqual([])
    expect(check(more)).toEqual(['attributes', 'training'])
    expect(check({ ...more, class: 'striker' })).toEqual(['attributes', 'training'])
  })

  it('is Enraged’s Attack on its sheet, for each punch move it knows (decision 653)', () => {
    const [punch, other] = PUNCH_MOVES
    const level = FEATURE_LEVELS[1]
    const knowing = (moves: string[], changes: Partial<CharacterDocument> = {}): CharacterDocument => newcomer({ level, class: 'brawler', moves: moves.map((id) => ({ id, ppUps: 0, pp: 1 })), ...changes })
    const plain = statsOf(knowing(['tackle']), testPack)
    const stronger = (gain: number): number | undefined => {
      const mouse = testPack.species.sparkmouse
      if (!mouse) throw new Error('The test pack has no sparkmouse')
      const raised: DataPack = { ...testPack, species: { ...testPack.species, sparkmouse: { ...mouse, baseStats: { ...mouse.baseStats, atk: mouse.baseStats.atk + gain } } } }
      return statsOf(knowing(['tackle']), raised)?.atk
    }
    expect(statsOf(knowing([punch, 'tackle']), testPack)).toEqual({ ...plain, atk: stronger(enragedAttack([punch])) })
    expect(statsOf(knowing([punch, other]), testPack)?.atk).toBe(stronger(enragedAttack([punch, other])))
    // Not before the feature's level, nor for another class.
    expect(statsOf(knowing([punch], { level: level - 1 }), testPack)).toEqual(statsOf(knowing(['tackle'], { level: level - 1 }), testPack))
    expect(statsOf(knowing([punch], { class: 'fighter' }), testPack)).toEqual(plain)
  })
})

describe('a character’s form (decision 389)', () => {
  const mouse = testPack.species.sparkmouse
  if (!mouse) throw new Error('The test pack has no sparkmouse')
  const looks = { of: 'sparkmouse', num: mouse.num, types: mouse.types, baseStats: mouse.baseStats, sprite: null, femaleSprite: false, iconCell: mouse.num }
  const formed: DataPack = {
    ...testPack,
    forms: {
      sparkmousenorth: { ...looks, kind: 'life', id: 'sparkmousenorth', name: { en: 'Northern Sparkmouse', fr: 'Sparkmouse du Nord' }, formName: { en: 'North', fr: 'Nord' }, spriteFile: 'sparkmouse-north', abilities: mouse.abilities, genders: mouse.genders, baseExp: 1, earlierStages: [], evolutions: [] },
      sparkmousesunny: { ...looks, kind: 'fight', id: 'sparkmousesunny', name: { en: 'Sunny Sparkmouse', fr: 'Sparkmouse Soleil' }, formName: { en: 'Sunny', fr: 'Soleil' }, spriteFile: 'sparkmouse-sunny', from: 'sparkmouse' },
      sparkmousefused: { ...looks, kind: 'change', id: 'sparkmousefused', from: 'sparkmouse', partners: ['stonegolem'], name: { en: 'Fused Sparkmouse', fr: 'Sparkmouse fusionné' }, formName: { en: 'Fused', fr: 'Fusionné' }, spriteFile: 'sparkmouse-fused', abilities: mouse.abilities, genders: mouse.genders, baseExp: 1, earlierStages: [], evolutions: [], taught: [], taughtBack: [] },
      stonegolemwest: { ...looks, kind: 'looks', id: 'stonegolemwest', of: 'stonegolem', name: { en: 'West Stonegolem', fr: 'Stonegolem Ouest' }, formName: { en: 'West', fr: 'Ouest' }, spriteFile: 'stonegolem-west', evolutions: [] },
    },
  }
  const checked = (form: string): string[] => kinds(checkCharacter(newcomer({ form }), testRules(), formed))

  it('is one of its species it is for life', () => {
    expect(checked('sparkmousenorth')).toEqual([])
  })

  it('is a fused one on a sheet, never at a player\'s creation, where there is no party (decision 431)', () => {
    expect(checked('sparkmousefused')).toEqual([])
    expect(kinds(checkCreation(newcomer({ form: 'sparkmousefused' }), testRules(), formed))).toEqual(['fusion'])
    expect(kinds(checkCreation(newcomer({ form: 'sparkmousenorth' }), testRules(), formed))).toEqual([])
  })

  it('is refused when it is of another species, one a fight brings, or none the data has', () => {
    expect(checked('stonegolemwest')).toEqual(['form'])
    expect(checked('sparkmousesunny')).toEqual(['form'])
    expect(checked('sparkmousegone')).toEqual(['form'])
  })
})
