import { describe, expect, it } from 'vitest'
import { expForLevel } from '../game-rules/exp'
import { type FightLeft, afterFight, awarded } from './after-fight'
import { maxHpOf } from './character-check'
import { formsPack } from './forms-pack'
import { progressPack } from './progress-pack'
import { newcomer, testPack } from './test-pack'

const hero = newcomer({ status: 'par', bag: [{ item: 'potion', quantity: 3 }] })
/** Its maximum on its sheet, which a fight keeps unless a form changes it. */
const sheetMax = maxHpOf(hero, testPack) ?? 0
const left = (changes: Partial<FightLeft> = {}): FightLeft => ({ hp: 9, maxHp: sheetMax, status: '', downed: false, dead: false, stacks: 0, moves: [{ id: 'tackle', pp: 30 }], itemSpent: false, ...changes })

describe('a character as a fight left it (decisions 58 and 136)', () => {
  it('keeps the HP, the PP and the status the fight ended with, and what is left of its bag', () => {
    const after = afterFight(hero, left({ hp: 7, status: 'brn' }), [{ item: 'potion', quantity: 1 }], testPack)
    expect(after).toMatchObject({ hp: 7, status: 'brn', condition: { state: 'standing' }, moves: [{ id: 'tackle', pp: 30 }], bag: [{ item: 'potion', quantity: 1 }], revision: hero.revision + 1 })
    // RIP, Denborn's own status, is kept as the games' are (decisions 634 and 659).
    expect(afterFight(hero, left({ status: 'rip' }), [], testPack)).toMatchObject({ status: 'rip' })
    // A status that was cured in the fight is gone from the sheet too.
    expect(afterFight(hero, left(), [], testPack)).not.toHaveProperty('status')
  })

  it('stays downed with its stacks, or dead, at 0 HP and with no status', () => {
    const downed = afterFight(hero, left({ hp: 0, downed: true, stacks: 2, status: 'psn' }), [], testPack)
    expect(downed).toMatchObject({ hp: 0, condition: { state: 'downed', stacks: 2 } })
    expect(downed).not.toHaveProperty('status')
    expect(afterFight(hero, left({ hp: 0, dead: true }), [], testPack)).toMatchObject({ hp: 0, condition: { state: 'dead' } })
  })

  it('loses a held item that was eaten or used up, and keeps one that was only taken from it', () => {
    expect(afterFight(hero, left({ itemSpent: true }), [], testPack)).not.toHaveProperty('heldItem')
    expect(afterFight(hero, left({ itemSpent: false }), [], testPack).heldItem).toBe(hero.heldItem)
  })

  it('keeps the damage a form with more HP took, on its sheet\'s own maximum (decision 413)', () => {
    // It took 5 in a form whose maximum was 40 higher than its sheet's.
    expect(afterFight(hero, left({ maxHp: sheetMax + 40, hp: sheetMax + 35 }), [], testPack).hp).toBe(sheetMax - 5)
    // More damage than its sheet's maximum: still standing, so 1.
    expect(afterFight(hero, left({ maxHp: sheetMax + 40, hp: 5 }), [], testPack).hp).toBe(1)
    // Fallen in that form: 0, as any fallen Pokémon.
    expect(afterFight(hero, left({ maxHp: sheetMax + 40, hp: 0, downed: true, stacks: 3 }), [], testPack).hp).toBe(0)
  })

  it('gives back the HP of a fight that ends with it Dynamaxed as they are undoubled (decision 562)', () => {
    expect(afterFight(hero, left({ maxHp: 2 * sheetMax, hp: 2 * sheetMax - 10, dynamax: { hp: sheetMax - 5, maxHp: sheetMax } }), [], testPack).hp).toBe(sheetMax - 5)
  })

  it('leaves alone the PP of a move the fight says nothing of', () => {
    expect(afterFight(hero, left({ moves: [] }), [], testPack).moves).toEqual(hero.moves)
  })
})

describe('a character that used in the fight a move an evolution counts (decisions 397 and 398)', () => {
  // In the progress pack, an evolution asks for Spark used 20 times; nothing asks for Tackle.
  it('adds the fight\'s uses to those its sheet counted, and keeps no count of a move no evolution asks for', () => {
    const before = newcomer({ moveUses: [{ move: 'spark', uses: 7 }] })
    const after = afterFight(before, left({ moveUses: { spark: 3, tackle: 12 } }), [], progressPack)
    expect(after.moveUses).toEqual([{ move: 'spark', uses: 10 }])
    expect(afterFight(hero, left({ moveUses: { tackle: 12 } }), [], progressPack)).not.toHaveProperty('moveUses')
    expect(afterFight(hero, left({ moveUses: { spark: 2 } }), [], progressPack).moveUses).toEqual([{ move: 'spark', uses: 2 }])
  })

  it('keeps what it counted when it used none of them, and counts no further than the sheet holds', () => {
    const before = newcomer({ moveUses: [{ move: 'spark', uses: 998 }] })
    expect(afterFight(before, left(), [], progressPack).moveUses).toEqual([{ move: 'spark', uses: 998 }])
    expect(afterFight(before, left({ moveUses: { spark: 5 } }), [], progressPack).moveUses).toEqual([{ move: 'spark', uses: 999 }])
  })
})

describe('a character awarded EXP and Pokédollars', () => {
  it('adds both, and stays at its level while the next is not reached', () => {
    const after = awarded(hero, 10, 250, testPack)
    expect(after).toMatchObject({ exp: hero.exp + 10, money: hero.money + 250, level: hero.level, hp: hero.hp, revision: hero.revision + 1 })
  })

  it('rises to the level its EXP gives at once, its HP rising by what its maximum gained (decision 161)', () => {
    const hurt = { ...hero, hp: hero.hp - 4 }
    const after = awarded(hurt, expForLevel(8) - hurt.exp, 0, testPack)
    expect(after.level).toBe(8)
    const gained = (maxHpOf(after, testPack) ?? 0) - (maxHpOf(hurt, testPack) ?? 0)
    expect(gained).toBeGreaterThan(0)
    expect(after.hp).toBe(hurt.hp + gained)
    // Its moves and the points already placed do not move.
    expect(after).toMatchObject({ moves: hurt.moves, ivs: hurt.ivs, evs: hurt.evs, attributes: hurt.attributes })
  })

  it('leaves a Pokémon at 0 HP there, whatever level it reaches', () => {
    const down = { ...hero, hp: 0, condition: { state: 'downed' as const, stacks: 2 } }
    expect(awarded(down, expForLevel(10), 0, testPack)).toMatchObject({ level: 10, hp: 0 })
  })

  it('stops at level 100 and at the most a character can carry, and takes nothing away', () => {
    const after = awarded(hero, 5_000_000, 5_000_000_000, testPack)
    expect(after).toMatchObject({ level: 100, exp: expForLevel(100), money: 999_999_999 })
    expect(awarded(hero, -50, -50, testPack)).toMatchObject({ exp: hero.exp, money: hero.money })
  })
})

describe('a character whose Sketch copied moves in the fight (decision 386)', () => {
  const painter = newcomer({ moves: [{ id: 'tackle', ppUps: 2, pp: 30 }, { id: 'sketch', ppUps: 0, pp: 1 }] })

  it('has the moves the fight left it with, a move it kept keeping its PP Ups and a copy coming with none', () => {
    const after = afterFight(painter, left({ moves: [{ id: 'tackle', pp: 12 }, { id: 'sketch', pp: 0 }, { id: 'spark', pp: 20 }], sketched: ['spark'] }), [], testPack)
    expect(after.moves).toEqual([{ id: 'tackle', ppUps: 2, pp: 12 }, { id: 'sketch', ppUps: 0, pp: 0 }, { id: 'spark', ppUps: 0, pp: 20 }])
    expect(after.sketched).toEqual(['spark'])
  })

  it('keeps as its own a copy that a later one took the place of, and each copy once', () => {
    const before = { ...painter, sketched: ['megabolt'] }
    const after = afterFight(before, left({ moves: [{ id: 'sketch', pp: 0 }, { id: 'megabolt', pp: 5 }], sketched: ['spark', 'megabolt'] }), [], testPack)
    expect(after.moves.map((slot) => slot.id)).toEqual(['sketch', 'megabolt'])
    expect(after.sketched).toEqual(['megabolt', 'spark'])
  })

  it('that copied nothing keeps its moves and what it had copied before', () => {
    const before = { ...painter, sketched: ['megabolt'] }
    const after = afterFight(before, left({ moves: [{ id: 'tackle', pp: 3 }] }), [], testPack)
    expect(after.moves).toEqual([{ id: 'tackle', ppUps: 2, pp: 3 }, { id: 'sketch', ppUps: 0, pp: 1 }])
    expect(after.sketched).toEqual(['megabolt'])
    expect(afterFight(painter, left(), [], testPack)).not.toHaveProperty('sketched')
  })
})

describe('what a fight leaves of forms (decisions 393, 428 and 430)', () => {
  const mouse = formsPack.species.sparkmouse
  if (!mouse) throw new Error('The forms pack has no sparkmouse')
  /** The mouse evolving after three critical hits in one fight and 294 HP of recoil. */
  const counting = { ...formsPack, species: { ...formsPack.species, sparkmouse: { ...mouse, evolutions: [{ to: 'sparkrat', needs: [{ need: 'fightCrits' as const, crits: 3 }, { need: 'recoilTaken' as const, hp: 294 }] }] } } }
  const leftFull = (changes: Partial<FightLeft> = {}): FightLeft => ({ ...left(changes), maxHp: maxHpOf(newcomer(), counting) ?? 0 })

  it('keeps the most critical hits landed in one fight, and adds up the recoil, of a Pokémon whose evolution counts them', () => {
    const once = afterFight(newcomer({ critsInOneFight: 2, recoilTaken: 100 }), leftFull({ crits: 1, recoil: 40 }), [], counting)
    expect(once).toMatchObject({ critsInOneFight: 2, recoilTaken: 140 })
    expect(afterFight(newcomer({ critsInOneFight: 2 }), leftFull({ crits: 3 }), [], counting).critsInOneFight).toBe(3)
  })

  it('counts nothing of a Pokémon none of whose evolutions asks', () => {
    const plain = afterFight(newcomer(), leftFull({ crits: 3, recoil: 40 }), [], formsPack)
    expect(plain.critsInOneFight).toBeUndefined()
    expect(plain.recoilTaken).toBeUndefined()
  })

  it('takes away a form it was changed into that the fight took away for good, and keeps a form for life', () => {
    expect(afterFight(newcomer({ form: 'sparkmousewash' }), leftFull({ species: 'sparkmouse' }), [], formsPack).form).toBeUndefined()
    expect(afterFight(newcomer({ form: 'sparkmousewash' }), leftFull({ species: 'sparkmousewash' }), [], formsPack).form).toBe('sparkmousewash')
    expect(afterFight(newcomer({ form: 'sparkmousenorth' }), leftFull({ species: 'sparkmouse' }), [], formsPack).form).toBe('sparkmousenorth')
  })
})
