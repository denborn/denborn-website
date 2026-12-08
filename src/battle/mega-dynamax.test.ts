/**
 * Mega Evolution, Ultra Burst, Dynamax and Gigantamax on the real engine in Denborn's mod (decisions 559 to 567): once
 * a fight for each Pokémon whoever its allies are, the giant boss for the whole fight, a Dynamax ended by a fall.
 */
import { Dex } from '@pkmn/sim'
import { describe, expect, it } from 'vitest'
import { BattleRuleError, DenbornBattle, type Gimmick, type RoundAction } from './denborn-battle'
import { enemy, extra, move, player, round, start } from './test-kit'

const withGimmick = (id: string, target: string | undefined, gimmick: Gimmick): RoundAction =>
  target === undefined ? { type: 'move', move: id, gimmick } : { type: 'move', move: id, target, gimmick }

const ruleCode = (play: () => unknown): string | undefined => {
  try {
    play()
  } catch (error) {
    if (error instanceof BattleRuleError) return error.code
    throw error
  }
  return undefined
}

describe('the giant boss (decisions 560 and 561)', () => {
  const boss = () => enemy('boss', 'Meowth', ['payday', 'bite', 'protect'], { gigantamax: true, giant: true })

  it('is Gigantamaxed from the start, its HP doubled, and stays so past three rounds', () => {
    const battle = start([player('hero', 'Snorlax', ['splash'])], [boss()])
    expect(battle.opening.log.some((line) => line.startsWith('|-start|p2a: E1|Dynamax|Gmax'))).toBe(true)
    for (let played = 0; played < 5; played++) round(battle)
    const view = battle.combatant('boss')
    expect(view.dynamax).toEqual({ gigantamax: true, hp: view.dynamax?.maxHp, maxHp: view.dynamax?.maxHp })
    expect(view.maxHp).toBe(2 * (view.dynamax?.maxHp ?? 0))
  })

  it('stays giant in a fight kept and taken up again', () => {
    const battle = start([player('hero', 'Snorlax', ['splash'])], [boss()])
    round(battle)
    round(battle)
    const again = DenbornBattle.restore(battle.snapshot())
    for (let played = 0; played < 3; played++) round(again)
    expect(again.combatant('boss').dynamax?.gigantamax).toBe(true)
  })

  it('uses its moves as Max Moves, its G-Max Move for those of its type, extra moves included', () => {
    const battle = start([player('hero', 'Snorlax', ['splash'])], [boss()])
    const gmax = Dex.species.get('Meowth').canGigantamax ?? ''
    const options = battle.request('boss').moves
    expect(options.find((option) => option.id === 'payday')?.max).toBe(Dex.moves.get(gmax).id)
    expect(options.find((option) => option.id === 'bite')?.max).toMatch(/^max/)
    const result = round(battle, { boss: move('payday', 'hero') }, { boss: [extra('bite', 'hero')] })
    const used = result.log.filter((line) => line.startsWith('|move|p2a: E1|')).map((line) => line.split('|')[3])
    expect(used).toEqual([Dex.moves.get(gmax).name, Dex.moves.get(options.find((option) => option.id === 'bite')?.max ?? '').name])
  })

  it('orders a Max Move by its own priority, not its move\'s', () => {
    const battle = start([player('hero', 'Snorlax', ['quickattack'])], [enemy('boss', 'Meowth', ['fakeout'], { gigantamax: true, giant: true })])
    // Fake Out goes first, Max Strike at no priority: after Quick Attack.
    expect(battle.turnOrder({ hero: move('quickattack', 'boss'), boss: move('fakeout', 'hero') })).toEqual(['hero', 'boss'])
    const result = round(battle, { hero: move('quickattack', 'boss'), boss: move('fakeout', 'hero') })
    expect(result.log.filter((line) => line.startsWith('|move|')).map((line) => line.split('|')[2])).toEqual(['p1a: P1', 'p2a: E1'])
  })

  it('comes back from its fall at its own size: its Dynamax ends before it faints', () => {
    const battle = start([player('hero', 'Snorlax', ['splash'])], [enemy('boss', 'Meowth', ['payday'], { gigantamax: true, giant: true, hp: 1, agony: true })])
    const result = round(battle, { hero: { type: 'struggle' }, boss: move('payday', 'hero') })
    const end = result.log.findIndex((line) => line.startsWith('|-end|p2a: E1|Dynamax'))
    const faint = result.log.findIndex((line) => line.startsWith('|faint|p2a: E1'))
    expect(end).toBeGreaterThanOrEqual(0)
    expect(end).toBeLessThan(faint)
    const view = battle.combatant('boss')
    expect(view.downed).toBe(true)
    expect(view.dynamax).toBeUndefined()
    expect(view.maxHp).toBe(start([player('hero', 'Snorlax', ['splash'])], [enemy('boss', 'Meowth', ['payday'])]).combatant('boss').maxHp)
  })

  it('is for enemies only, and those the engine lets Dynamax', () => {
    const giantPlayer = () => start([player('hero', 'Snorlax', ['splash'], { giant: true })], [enemy('foe', 'Snorlax', ['splash'])])
    expect(ruleCode(giantPlayer)).toBe('giant')
    const giantZacian = () => start([player('hero', 'Snorlax', ['splash'])], [enemy('foe', 'Zacian', ['splash'], { giant: true })])
    expect(ruleCode(giantZacian)).toBe('cannot-dynamax')
    const noFactor = () => start([player('hero', 'Pikachu-Original', ['splash'], { gigantamax: true })], [enemy('foe', 'Snorlax', ['splash'])])
    expect(ruleCode(noFactor)).toBe('no-gigantamax')
    const factor = () => start([player('hero', 'Snorlax', ['splash'], { gigantamax: true })], [enemy('foe', 'Pikachu-Original', ['splash'])])
    expect(ruleCode(factor)).toBeUndefined()
  })
})

describe('Dynamax with the Dynamax Stone (decision 562)', () => {
  it('lasts three rounds, once a fight', () => {
    const battle = start([player('hero', 'Snorlax', ['bodyslam'], { item: 'dynamaxstone' })], [enemy('foe', 'Blissey', ['splash'], { level: 100 })])
    expect(battle.request('hero').gimmicks).toEqual(['dynamax'])
    expect(battle.request('hero').maxMoves?.find((option) => option.id === 'bodyslam')?.max).toMatch(/^max/)
    round(battle, { hero: withGimmick('bodyslam', 'foe', 'dynamax') })
    expect(battle.combatant('hero').dynamax?.turns).toBe(2)
    round(battle, { hero: move('bodyslam', 'foe') })
    expect(battle.combatant('hero').dynamax?.turns).toBe(1)
    const third = round(battle, { hero: move('bodyslam', 'foe') })
    expect(third.log.some((line) => line.startsWith('|-end|p1a: P1|Dynamax'))).toBe(true)
    expect(battle.combatant('hero').dynamax).toBeUndefined()
    expect(battle.request('hero').gimmicks).toEqual([])
    expect(ruleCode(() => round(battle, { hero: withGimmick('bodyslam', 'foe', 'dynamax') }))).toBe('gimmick')
  })

  it('is each Pokémon\'s own: two allies with their stones Dynamax in the same round', () => {
    const battle = start(
      [player('one', 'Snorlax', ['bodyslam'], { item: 'dynamaxstone' }), player('two', 'Machamp', ['karatechop'], { item: 'dynamaxstone' })],
      [enemy('foe', 'Blissey', ['splash'])],
    )
    round(battle, { one: withGimmick('bodyslam', 'foe', 'dynamax'), two: withGimmick('karatechop', 'foe', 'dynamax') })
    expect(battle.combatant('one').dynamax).toBeDefined()
    expect(battle.combatant('two').dynamax).toBeDefined()
  })

  it('is refused without the stone, and with an extra move', () => {
    const battle = start([player('hero', 'Snorlax', ['bodyslam'])], [enemy('foe', 'Blissey', ['pound'], { item: 'dynamaxstone' })])
    expect(battle.request('hero').gimmicks).toEqual([])
    expect(ruleCode(() => round(battle, { hero: withGimmick('bodyslam', 'foe', 'dynamax') }))).toBe('gimmick')
    const gimmickExtra = { move: 'pound', target: 'hero', gimmick: 'dynamax' as const }
    expect(ruleCode(() => round(battle, {}, { foe: [gimmickExtra] }))).toBe('gimmick')
  })

  it('is taken up by the extra moves of an enemy Dynamaxing this round', () => {
    const battle = start([player('hero', 'Snorlax', ['splash'])], [enemy('foe', 'Machamp', ['karatechop', 'protect'], { item: 'dynamaxstone' })])
    const result = round(battle, { foe: withGimmick('karatechop', 'hero', 'dynamax') }, { foe: [extra('karatechop', 'hero')] })
    const used = result.log.filter((line) => line.startsWith('|move|p2a: E1|')).map((line) => line.split('|')[3])
    expect(used).toHaveLength(2)
    expect(used.every((name) => name?.startsWith('Max '))).toBe(true)
    expect(result.log.filter((line) => line.startsWith('|-start|p2a: E1|Dynamax'))).toHaveLength(1)
  })

  it('ends when its Pokémon goes down, its maximum HP its own again', () => {
    const battle = start([player('hero', 'Snorlax', ['bodyslam'], { item: 'dynamaxstone', hp: 1 })], [enemy('foe', 'Machamp', ['closecombat'], { level: 100 })])
    const full = battle.combatant('hero').maxHp
    round(battle, { hero: withGimmick('bodyslam', 'foe', 'dynamax'), foe: move('closecombat', 'hero') })
    const hero = battle.combatant('hero')
    expect(hero.downed).toBe(true)
    expect(hero.dynamax).toBeUndefined()
    expect(hero.maxHp).toBe(full)
  })

  it('still offers itself after a Run moved its Pokémon', () => {
    const battle = start(
      [player('one', 'Snorlax', ['bodyslam'], { item: 'dynamaxstone' }), player('two', 'Machamp', ['karatechop'])],
      [enemy('foe', 'Blissey', ['splash']), enemy('foe2', 'Blissey', ['splash'])],
    )
    battle.run('one', 1)
    round(battle, { one: withGimmick('bodyslam', 'foe', 'dynamax') })
    expect(battle.combatant('one').dynamax).toBeDefined()
    expect(battle.combatant('two').dynamax).toBeUndefined()
  })

  it('cannot be knocked off a Pokémon that can Dynamax', () => {
    const battle = start([player('hero', 'Snorlax', ['splash'], { item: 'dynamaxstone' })], [enemy('foe', 'Weavile', ['knockoff'])])
    round(battle, { foe: move('knockoff', 'hero') })
    expect(battle.combatant('hero').item).toBe('dynamaxstone')
  })
})

describe('Mega Evolution and Ultra Burst (decisions 564 and 566)', () => {
  it('is each Pokémon\'s own, once a fight: two allies with their stones Mega Evolve in the same round', () => {
    const battle = start(
      [player('lizard', 'Charizard', ['ember'], { item: 'charizarditey' }), player('turtle', 'Blastoise', ['watergun'], { item: 'blastoisinite' })],
      [enemy('foe', 'Blissey', ['splash'])],
    )
    expect(battle.request('lizard').gimmicks).toEqual(['mega'])
    round(battle, { lizard: withGimmick('ember', 'foe', 'mega'), turtle: withGimmick('watergun', 'foe', 'mega') })
    expect(battle.combatant('lizard').species).toBe('charizardmegay')
    expect(battle.combatant('turtle').species).toBe('blastoisemega')
    expect(battle.request('lizard').gimmicks).toEqual([])
    expect(ruleCode(() => round(battle, { lizard: withGimmick('ember', 'foe', 'mega') }))).toBe('gimmick')
  })

  it('lets Rayquaza Mega Evolve knowing Dragon Ascent, with no stone', () => {
    const battle = start([player('dragon', 'Rayquaza', ['dragonascent'])], [enemy('foe', 'Blissey', ['splash'])])
    expect(battle.request('dragon').gimmicks).toEqual(['mega'])
  })

  it('lets Necrozma Ultra Burst holding its crystal, and use no Z-Move', () => {
    const battle = start([player('prism', 'Necrozma-Dusk-Mane', ['sunsteelstrike'], { item: 'ultranecroziumz' })], [enemy('foe', 'Blissey', ['splash'])])
    expect(battle.request('prism').gimmicks).toEqual(['ultra'])
    round(battle, { prism: withGimmick('sunsteelstrike', 'foe', 'ultra') })
    expect(battle.combatant('prism').species).toBe('necrozmaultra')
  })

  it('brings Groudon holding the Red Orb into the fight in its Primal form', () => {
    const battle = start([player('land', 'Groudon', ['splash'], { item: 'redorb' })], [enemy('foe', 'Blissey', ['splash'])])
    expect(battle.combatant('land').species).toBe('groudonprimal')
  })

  it('lets an enemy start the fight Mega Evolved, played by its Mega form\'s name', () => {
    const battle = start([player('hero', 'Snorlax', ['splash'])], [enemy('foe', 'Charizard-Mega-Y', ['ember'], { item: 'charizarditey' })])
    expect(battle.combatant('foe').species).toBe('charizardmegay')
    expect(battle.request('foe').gimmicks).toEqual([])
  })
})
