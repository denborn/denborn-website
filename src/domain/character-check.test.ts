import { describe, expect, it } from 'vitest'
import type { DataPack } from '../data/types'
import { expForLevel } from '../game-rules/exp'
import type { CharacterDocument } from '../shared/schema/character'
import { type CharacterProblem, type CreationProblem, checkCharacter, checkCreation, maxHpOf } from './character-check'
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

  it('starts with nothing where the campaign gives no object and has no role on', () => {
    const bare = testRules({ items: [] })
    expect(create({ heldItem: undefined, bag: [] }, bare)).toEqual([])
    expect(create({}, bare)).toEqual(['not-an-item-pack'])
  })

  it.each([
    ['a species the campaign does not offer', { species: 'stonegolem', gender: 'N' as const, ability: 'sturdy' }, testRules({ species: ['sparkmouse'] }), 'species-not-playable'],
    ['a level above the starting level', { level: 6, exp: expForLevel(6) }, testRules(), 'not-starting-level'],
    ['EXP beyond the level’s threshold', { exp: expForLevel(5) + 1 }, testRules(), 'not-starting-level'],
    ['other money than the starting money', { money: 501 }, testRules(), 'not-starting-money'],
    ['less than full HP', { hp: 1 }, testRules(), 'not-full-hp'],
    ['a status condition', { status: 'par' as const }, testRules(), 'not-full-hp'],
    ['a move short of PP', { moves: [{ id: 'tackle', ppUps: 0, pp: 34 }] }, testRules(), 'pp-not-full'],
    ['fewer items than it received', { bag: [{ item: 'potion', quantity: 2 }] }, testRules(), 'not-an-item-pack'],
    ['an item nobody gave it', { bag: [{ item: 'potion', quantity: 3 }, { item: 'rope', quantity: 1 }] }, testRules(), 'not-an-item-pack'],
  ])('is refused with %s', (_, changes, rules, problem) => {
    expect(create(changes, rules)).toEqual([problem])
  })
})

describe('a character made with a role’s moves and pack', () => {
  // The roles name moves and items of the games: this pack is given the Bastion's.
  const rolesPack: DataPack = {
    ...testPack,
    moves: { ...testPack.moves, protect: move('protect', 10), followme: move('followme', 20) },
    items: { ...testPack.items, rockyhelmet: item('rockyhelmet', true), oranberry: item('oranberry', true) },
  }
  const bastion = newcomer({
    moves: [
      { id: 'protect', ppUps: 0, pp: 10 },
      { id: 'followme', ppUps: 0, pp: 20 },
    ],
    heldItem: 'rockyhelmet',
    bag: [
      { item: 'potion', quantity: 3 },
      { item: 'oranberry', quantity: 2 },
    ],
  })

  it('is accepted while the campaign has the role on', () => {
    expect(kinds(checkCreation(bastion, testRules({ roles: ['bastion'], items: [] }), rolesPack))).toEqual([])
  })

  it('is refused them under rules that have the role off', () => {
    expect(kinds(checkCreation(bastion, testRules({ roles: ['warden'], items: [] }), rolesPack))).toEqual(['move-not-eligible', 'move-not-eligible', 'not-an-item-pack'])
  })

  it('receives the campaign’s objects with its role’s pack, an item of both counted once (decision 578)', () => {
    const rules = testRules({ roles: ['bastion'], items: [{ item: 'potion', quantity: 2 }, { item: 'rope', quantity: 1 }] })
    const both = { ...bastion, bag: [{ item: 'potion', quantity: 5 }, { item: 'oranberry', quantity: 2 }, { item: 'rope', quantity: 1 }] }
    expect(kinds(checkCreation(both, rules, rolesPack))).toEqual([])
    // Its role's pack alone is no longer what it starts with.
    expect(kinds(checkCreation(bastion, rules, rolesPack))).toEqual(['not-an-item-pack'])
  })

  it('must take a role’s pack where a role is on: the campaign’s objects alone are not a start', () => {
    const rules = testRules({ roles: ['bastion'], items: [{ item: 'potion', quantity: 3 }, { item: 'berry', quantity: 1 }] })
    expect(kinds(checkCreation(newcomer(), rules, rolesPack))).toEqual(['not-an-item-pack'])
  })

  it('may hold an object of its campaign in place of the item its role suggests (decision 580)', () => {
    const rules = testRules({ roles: ['bastion'], items: [{ item: 'berry', quantity: 1 }] })
    const holdingBerry = { ...bastion, heldItem: 'berry', bag: [{ item: 'rockyhelmet', quantity: 1 }, { item: 'potion', quantity: 3 }, { item: 'oranberry', quantity: 2 }] }
    expect(kinds(checkCreation(holdingBerry, rules, rolesPack))).toEqual([])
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
