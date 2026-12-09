/**
 * The Warden's features, against the real engine (decisions 615, 647 and 648).
 */
import { describe, expect, it } from 'vitest'
import { SCREENER_TURNS, type FeatureId } from '../game-rules/class-features'
import type { DenbornBattle } from './denborn-battle'
import { enemy, eventsOf, hitsOn, move, player, round, seedNumber, start } from './test-kit'

/** The turns a screen on the players' side still lasts, as the field says it; none when it is not there. */
const turnsOf = (battle: DenbornBattle, screen: string): number | undefined => battle.field().sides.players.find((effect) => effect.id === screen)?.turns

describe('Screener', () => {
  /** A Warden that sets a screen in the first round: the turns that screen then still lasts. */
  const lasting = (features: FeatureId[], moves: string[], screen: string, item?: string): number | undefined => {
    const battle = start([player('warden', 'Alakazam', moves, { features, ...(item ? { item } : {}) })], [enemy('foe', 'Chansey', ['splash'])])
    round(battle, { warden: move(screen) })
    return turnsOf(battle, screen)
  }

  it('makes its screens last one turn more for each screen move it has equipped', () => {
    const plain = lasting([], ['reflect', 'lightscreen'], 'reflect') ?? 0
    expect(plain).toBeGreaterThan(0)
    expect(lasting(['screener'], ['reflect'], 'reflect')).toBe(plain + SCREENER_TURNS)
    expect(lasting(['screener'], ['reflect', 'lightscreen'], 'reflect')).toBe(plain + 2 * SCREENER_TURNS)
    expect(lasting(['screener'], ['reflect', 'lightscreen'], 'lightscreen')).toBe(plain + 2 * SCREENER_TURNS)
    expect(lasting(['screener'], ['reflect', 'lightscreen', 'auroraveil'], 'reflect')).toBe(plain + 3 * SCREENER_TURNS)
  })

  it('adds to what a Light Clay gives (decision 647)', () => {
    const clay = lasting([], ['reflect', 'lightscreen'], 'reflect', 'lightclay') ?? 0
    expect(clay).toBeGreaterThan(lasting([], ['reflect', 'lightscreen'], 'reflect') ?? 0)
    expect(lasting(['screener'], ['reflect', 'lightscreen'], 'reflect', 'lightclay')).toBe(clay + 2 * SCREENER_TURNS)
  })

  it('is for the screens the Warden sets: an ally\'s screen lasts as it always did, and so does what is no screen', () => {
    const battle = start(
      [player('warden', 'Alakazam', ['reflect', 'lightscreen', 'safeguard'], { features: ['screener'] }), player('ally', 'Alakazam', ['reflect', 'safeguard'])],
      [enemy('foe', 'Chansey', ['splash'])],
    )
    const plain = start([player('ally', 'Alakazam', ['reflect', 'safeguard'])], [enemy('foe', 'Chansey', ['splash'])])
    round(plain, { ally: move('reflect') })
    round(battle, { ally: move('reflect'), warden: move('safeguard') })
    expect(turnsOf(battle, 'reflect')).toBe(turnsOf(plain, 'reflect'))

    const safe = start([player('ally', 'Alakazam', ['reflect', 'safeguard'])], [enemy('foe', 'Chansey', ['splash'])])
    round(safe, { ally: move('safeguard') })
    expect(turnsOf(battle, 'safeguard')).toBe(turnsOf(safe, 'safeguard'))
  })
})

describe('Mirrored arena', () => {
  const FIGHTS = 30
  const ROUNDS = 4

  /**
   * How many times an ally's Rock Slide, 90% accurate, misses over these fights: the Warden sets Reflect and the ally
   * the other screen named in the first round, then the ally attacks.
   */
  const misses = (features: FeatureId[], second: string | undefined): number => {
    let count = 0
    for (let n = 1; n <= FIGHTS; n++) {
      const battle = start(
        [player('warden', 'Alakazam', ['reflect'], { features }), player('ally', 'Snorlax', ['rockslide', 'lightscreen'])],
        [enemy('foe', 'Blissey', ['splash'], { level: 100 })],
        { seed: seedNumber(n) },
      )
      round(battle, { warden: move('reflect'), ...(second ? { ally: move(second) } : {}) })
      for (let turn = 0; turn < ROUNDS; turn++) count += round(battle, { ally: move('rockslide') }).log.filter((line) => line.startsWith('|-miss|')).length
    }
    return count
  }

  it('gives its team ten points of accuracy while Reflect and Light Screen are both on its side: 90 becomes 100', () => {
    expect(misses(['mirroredarena'], 'lightscreen')).toBe(0)
    // Without the feature, or with one screen only, a move of 90 still misses now and then.
    expect(misses([], 'lightscreen')).toBeGreaterThan(0)
    expect(misses(['mirroredarena'], undefined)).toBeGreaterThan(0)
  })

  it('stops with the Warden: once it is downed, its team\'s moves miss as they did', () => {
    let count = 0
    for (let n = 1; n <= FIGHTS; n++) {
      const battle = start(
        [player('warden', 'Alakazam', ['reflect'], { features: ['mirroredarena'], hp: 1 }), player('ally', 'Snorlax', ['rockslide', 'lightscreen'])],
        [enemy('foe', 'Blissey', ['seismictoss'], { level: 100 })],
        { seed: seedNumber(n) },
      )
      // The screens go up, then the Warden falls to the foe's hit.
      round(battle, { warden: move('reflect'), ally: move('lightscreen'), foe: move('seismictoss', 'warden') })
      expect(battle.combatant('warden').downed).toBe(true)
      for (let turn = 0; turn < ROUNDS; turn++) count += round(battle, { ally: move('rockslide') }).log.filter((line) => line.startsWith('|-miss|')).length
    }
    expect(count).toBeGreaterThan(0)
  })
})

describe('Magical house', () => {
  /** A fast Warden that sets a screen before a slow foe hits it; the same fight is played with and without the feature. */
  const fight = (features: FeatureId[], seed: number): DenbornBattle =>
    start([player('warden', 'Alakazam', ['reflect', 'lightscreen'], { features, level: 100 })], [enemy('foe', 'Snorlax', ['bodyslam', 'swift'], { level: 30 })], { seed: seedNumber(seed) })
  const hpOf = (battle: DenbornBattle): number => battle.combatant('warden').hp
  const taken = (battle: DenbornBattle, actions: Parameters<typeof round>[1]): { lost: number; result: ReturnType<typeof round> } => {
    const before = hpOf(battle)
    const result = round(battle, actions)
    return { lost: before - hpOf(battle), result }
  }
  /** The first of these fights in which no hit of the rounds played is critical: a critical hit goes through a screen. */
  const calm = (rounds: (house: DenbornBattle, plain: DenbornBattle) => boolean): void => {
    for (let n = 1; n <= 40; n++) if (rounds(fight(['magicalhouse'], n), fight([], n))) return
    throw new Error('Every one of these fights had a critical hit')
  }
  const critical = (result: ReturnType<typeof round>): boolean => result.log.some((line) => line.startsWith('|-crit|'))

  it('makes the first screen the Warden sets take off two thirds in the round it is set, then one third as any screen', () => {
    calm((house, plain) => {
      const set = { warden: move('reflect'), foe: move('bodyslam', 'warden') }
      const first = taken(house, set)
      const firstPlain = taken(plain, set)
      const hit = { foe: move('bodyslam', 'warden') }
      const second = taken(house, hit)
      const secondPlain = taken(plain, hit)
      if ([first, firstPlain, second, secondPlain].some((round) => critical(round.result))) return false

      // Behind a screen a hit is two thirds of itself; behind the Magical house, a third: half of that.
      expect(Math.abs(first.lost * 2 - firstPlain.lost)).toBeLessThanOrEqual(2)
      expect(first.lost).toBeLessThan(firstPlain.lost)
      expect(eventsOf(first.result, 'feature')).toEqual([{ type: 'feature', id: 'warden', feature: 'magicalhouse' }])
      // The round after, the screen is a screen.
      expect(second.lost).toBe(secondPlain.lost)
      return true
    })
  })

  it('is once a fight: the next screen it sets is as any screen', () => {
    calm((house, plain) => {
      const results = [house, plain].map((battle) => {
        round(battle, { warden: move('reflect') })
        return taken(battle, { warden: move('lightscreen'), foe: move('swift') })
      })
      const [second, secondPlain] = results
      if (!second || !secondPlain || results.some((round) => critical(round.result))) return false
      expect(second.lost).toBe(secondPlain.lost)
      expect(eventsOf(second.result, 'feature')).toEqual([])
      return true
    })
  })
})

describe('Run for his life', () => {
  /**
   * A Warden beside an ally, against two foes of different Speeds; the same fight is played with and without the
   * feature, the Warden running to its ally's spot before the round in both.
   */
  const fight = (features: FeatureId[]): DenbornBattle =>
    start(
      [player('warden', 'Blissey', ['reflect'], { features, level: 100 }), player('ally', 'Snorlax', ['splash'], { level: 100 })],
      [enemy('fast', 'Jolteon', ['tackle', 'brickbreak'], { level: 40 }), enemy('slow', 'Machop', ['tackle', 'brickbreak'], { level: 30 })],
    )
  const run = (battle: DenbornBattle): void => battle.run('warden', battle.combatant('ally').position)
  const taken = (battle: DenbornBattle, actions: Parameters<typeof round>[1]): { hits: number[]; result: ReturnType<typeof round> } => {
    const before = battle.combatant('warden').hp
    const result = round(battle, actions)
    return { hits: hitsOn(battle, result, 'warden', before), result }
  }
  const half = (damage: number | undefined): number => Math.max(1, Math.floor((damage ?? 0) / 2))
  const both = { fast: move('tackle', 'warden'), slow: move('tackle', 'warden') }
  const screensOf = (battle: DenbornBattle): string[] => battle.field().sides.players.map((effect) => effect.id)

  it('halves the first damaging attack it takes in the round it ran before, and says so; the next is whole', () => {
    const plain = fight([])
    const ran = fight(['runforhislife'])
    for (const battle of [plain, ran]) run(battle)
    const without = taken(plain, both)
    const softened = taken(ran, both)

    expect(without.hits).toHaveLength(2)
    expect(softened.hits).toEqual([half(without.hits[0]), without.hits[1]])
    expect(eventsOf(softened.result, 'feature')).toEqual([{ type: 'feature', id: 'warden', feature: 'runforhislife' }])
  })

  it('is for the round right after the Run: nothing is halved without one, nor the round after', () => {
    const plain = fight([])
    const ran = fight(['runforhislife'])
    // No Run: both take the same.
    expect(taken(ran, both).hits).toEqual(taken(plain, both).hits)
    // A Run that nothing follows is lost with its round.
    for (const battle of [plain, ran]) {
      run(battle)
      round(battle)
    }
    expect(taken(ran, both).hits).toEqual(taken(plain, both).hits)
  })

  it('is for the one that ran, not the ally it traded places with', () => {
    const plain = fight([])
    const ran = fight(['runforhislife'])
    // The ally runs to the Warden's spot: the Warden moved, and did not run.
    for (const battle of [plain, ran]) battle.run('ally', battle.combatant('warden').position)
    expect(taken(ran, both).hits).toEqual(taken(plain, both).hits)
  })

  it('with Run for his life+, takes nothing of a screen-removing attack, and its screens stay (decision 648)', () => {
    const plus = fight(['runforhislifeplus'])
    round(plus, { warden: move('reflect') })
    run(plus)
    const cleared = taken(plus, { fast: move('brickbreak', 'warden') })

    expect(cleared.hits).toEqual([])
    expect(screensOf(plus)).toContain('reflect')
    expect(eventsOf(cleared.result, 'feature')).toEqual([{ type: 'feature', id: 'warden', feature: 'runforhislifeplus', amount: 0 }])

    // It is spent by it: the next attack of the round is whole, and a Brick Break breaks the screen.
    const next = fight(['runforhislifeplus'])
    round(next, { warden: move('reflect') })
    run(next)
    const two = taken(next, { fast: move('brickbreak', 'warden'), slow: move('brickbreak', 'warden') })
    expect(two.hits).toHaveLength(1)
    expect(screensOf(next)).not.toContain('reflect')
  })

  it('with Run for his life+, still halves an attack that removes no screen', () => {
    const plain = fight([])
    const plus = fight(['runforhislifeplus'])
    for (const battle of [plain, plus]) run(battle)
    const without = taken(plain, both)
    expect(taken(plus, both).hits).toEqual([half(without.hits[0]), without.hits[1]])
  })

  it('without the "+", a screen-removing attack is halved as any other, and breaks the screen', () => {
    const plain = fight([])
    const ran = fight(['runforhislife'])
    for (const battle of [plain, ran]) {
      round(battle, { warden: move('reflect') })
      run(battle)
    }
    const without = taken(plain, { fast: move('brickbreak', 'warden') })
    const softened = taken(ran, { fast: move('brickbreak', 'warden') })
    expect(softened.hits).toEqual([half(without.hits[0])])
    expect(screensOf(ran)).not.toContain('reflect')
  })
})
