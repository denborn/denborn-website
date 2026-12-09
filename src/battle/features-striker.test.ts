/**
 * The Striker's features, against the real engine (decisions 616, 649 and 650).
 */
import { describe, expect, it } from 'vitest'
import { type FeatureId, GRAND_OPPENING_SHARE } from '../game-rules/class-features'
import type { DenbornBattle } from './denborn-battle'
import { bag, enemy, eventsOf, move, player, round, seedNumber, start, timeline } from './test-kit'

/** Who moved, in order, in a round. */
const movers = (battle: DenbornBattle, actions: Parameters<typeof round>[1]): string[] =>
  timeline(battle, round(battle, actions))
    .filter((step) => step.startsWith('move ') || step.startsWith('bag '))
    .map((step) => step.split(' ')[1] ?? '')

/** A slow Striker against a fast foe: at the same priority, the foe always goes first. */
const duel = (features: FeatureId[], moves: string[], foeMoves = ['quickattack', 'tackle']): DenbornBattle =>
  start([player('striker', 'Snorlax', moves, { features })], [enemy('foe', 'Jolteon', foeMoves)])

describe('Too fast for you', () => {
  it('gives its priority attacks one more priority: Quick Attack goes before a faster Quick Attack', () => {
    const actions = { striker: move('quickattack', 'foe'), foe: move('quickattack', 'striker') }
    expect(movers(duel([], ['quickattack']), actions)).toEqual(['foe', 'striker'])

    const fast = duel(['toofastforyou'], ['quickattack'])
    // The order the players are shown is the order the round is played in.
    expect(fast.turnOrder(actions)).toEqual(['striker', 'foe'])
    expect(movers(fast, actions)).toEqual(['striker', 'foe'])
  })

  it('makes Quick Attack go before the Bag, which is used at priority +1 (decision 649)', () => {
    const actions = { striker: move('quickattack', 'foe'), foe: bag('potion', 'foe', { heal: 20 }) }
    expect(movers(duel([], ['quickattack']), actions)).toEqual(['foe', 'striker'])
    expect(movers(duel(['toofastforyou'], ['quickattack']), actions)).toEqual(['striker', 'foe'])
  })

  it('changes nothing for a move that is no priority attack', () => {
    const actions = { striker: move('tackle', 'foe'), foe: move('tackle', 'striker') }
    expect(movers(duel(['toofastforyou'], ['tackle']), actions)).toEqual(['foe', 'striker'])
  })

  it('is its holder\'s alone: an ally\'s Quick Attack keeps its priority', () => {
    const battle = start(
      [player('striker', 'Snorlax', ['quickattack'], { features: ['toofastforyou'] }), player('ally', 'Snorlax', ['quickattack'])],
      [enemy('foe', 'Jolteon', ['quickattack'])],
    )
    const actions = { striker: move('quickattack', 'foe'), ally: move('quickattack', 'foe'), foe: move('quickattack', 'ally') }
    expect(movers(battle, actions)).toEqual(['striker', 'foe', 'ally'])
  })
})

describe('Precision strike', () => {
  /** How many of these fights see the Striker's Quick Attack hit critically, once it has used Focus Energy (two stages). */
  const criticals = (features: FeatureId[], fights: number): number => {
    let count = 0
    for (let n = 1; n <= fights; n++) {
      const battle = start([player('striker', 'Snorlax', ['quickattack', 'focusenergy'], { features })], [enemy('foe', 'Chansey', ['splash'])], { seed: seedNumber(n) })
      round(battle, { striker: move('focusenergy') })
      if (round(battle, { striker: move('quickattack', 'foe') }).log.some((line) => line.startsWith('|-crit|'))) count += 1
    }
    return count
  }

  it('gives its priority attacks one more stage of critical chance: with two more, every one is a critical hit', () => {
    const FIGHTS = 40
    // Two stages are one hit in two; three are every hit.
    expect(criticals(['precisionstrike'], FIGHTS)).toBe(FIGHTS)
    const without = criticals([], FIGHTS)
    expect(without).toBeGreaterThan(0)
    expect(without).toBeLessThan(FIGHTS)
  })
})

/** The HP a Pokémon has lost. */
const lost = (battle: DenbornBattle, id: string): number => battle.combatant(id).maxHp - battle.combatant(id).hp
const featureEvents = (result: ReturnType<typeof round>) => eventsOf(result, 'feature')
const criticalHits = (result: ReturnType<typeof round>): number => result.log.filter((line) => line.startsWith('|-crit|')).length

describe('Reveal flaw', () => {
  const FIGHTS = 12
  /** A Fighting-type Striker against two Normal-type foes, each weak to its Fighting moves. */
  const fight = (features: FeatureId[], seed: number): DenbornBattle =>
    start(
      [player('striker', 'Machamp', ['machpunch', 'drainpunch', 'tackle', 'watershuriken'], { features })],
      [enemy('one', 'Blissey', ['splash'], { level: 100 }), enemy('two', 'Blissey', ['splash'], { level: 100 })],
      { seed: seedNumber(seed) },
    )

  it('makes its next priority attack on a Pokémon a critical hit, once it has damaged it with a super-effective move', () => {
    for (let n = 1; n <= FIGHTS; n++) {
      const battle = fight(['revealflaw'], n)
      const revealed = round(battle, { striker: move('drainpunch', 'one') })
      expect(featureEvents(revealed)).toEqual([{ type: 'feature', id: 'striker', feature: 'revealflaw', target: 'one' }])
      // However late: a round goes by.
      round(battle)
      expect(criticalHits(round(battle, { striker: move('machpunch', 'one') }))).toBe(1)
    }
  })

  it('is spent by that critical hit: the priority attack after it is as any other', () => {
    let critical = 0
    for (let n = 1; n <= FIGHTS; n++) {
      const battle = fight(['revealflaw'], n)
      round(battle, { striker: move('drainpunch', 'one') })
      round(battle, { striker: move('machpunch', 'one') })
      critical += criticalHits(round(battle, { striker: move('machpunch', 'one') }))
    }
    expect(critical).toBeLessThan(FIGHTS)
  })

  it('is not revealed by a hit that is not super effective (decision 649), nor used on another Pokémon', () => {
    const battle = fight(['revealflaw'], 1)
    expect(featureEvents(round(battle, { striker: move('tackle', 'one') }))).toEqual([])

    let critical = 0
    for (let n = 1; n <= FIGHTS; n++) {
      const other = fight(['revealflaw'], n)
      round(other, { striker: move('drainpunch', 'one') })
      critical += criticalHits(round(other, { striker: move('machpunch', 'two') }))
    }
    expect(critical).toBeLessThan(FIGHTS)
  })

  it('is once a fight, and once for each Pokémon with Reveal flaw+', () => {
    const once = fight(['revealflaw'], 1)
    round(once, { striker: move('drainpunch', 'one') })
    expect(featureEvents(round(once, { striker: move('drainpunch', 'two') }))).toEqual([])
    expect(featureEvents(round(once, { striker: move('drainpunch', 'one') }))).toEqual([])

    const each = fight(['revealflawplus'], 1)
    expect(featureEvents(round(each, { striker: move('drainpunch', 'one') }))).toEqual([{ type: 'feature', id: 'striker', feature: 'revealflawplus', target: 'one' }])
    expect(featureEvents(round(each, { striker: move('drainpunch', 'two') }))).toEqual([{ type: 'feature', id: 'striker', feature: 'revealflawplus', target: 'two' }])
    expect(featureEvents(round(each, { striker: move('drainpunch', 'one') }))).toEqual([])
  })

  it('makes one hit critical of a priority attack that hits several times (decision 653)', () => {
    let hits = 0
    let critical = 0
    for (let n = 1; n <= FIGHTS; n++) {
      const battle = fight(['revealflaw'], n)
      round(battle, { striker: move('drainpunch', 'one') })
      const result = round(battle, { striker: move('watershuriken', 'one') })
      const dealt = result.log.filter((line) => line.startsWith('|-damage|')).length
      const sure = criticalHits(result)
      expect(sure).toBeGreaterThanOrEqual(1)
      hits += dealt
      critical += sure
    }
    // Water Shuriken hits two to five times: were every hit critical, there would be as many critical hits as hits.
    expect(critical).toBeLessThan(hits)
  })
})

describe('Grand Oppening', () => {
  /** A Striker and an ally against a foe of many HP; the same fight is played with and without the feature. */
  const fight = (features: FeatureId[]): DenbornBattle =>
    start(
      [player('striker', 'Snorlax', ['quickattack', 'watershuriken', 'tackle'], { features }), player('ally', 'Snorlax', ['tackle'])],
      [enemy('foe', 'Blissey', ['splash'], { level: 100 })],
    )
  const share = (battle: DenbornBattle): number => Math.floor(battle.combatant('foe').maxHp / GRAND_OPPENING_SHARE)

  it('marks a Pokémon it damages with a priority attack: the next attack that Pokémon takes deals a sixteenth of its HP more', () => {
    const marked = fight(['grandoppening'])
    const plain = fight([])
    // Quick Attack goes first, then the ally's Tackle, which is the next attack the foe takes.
    const actions = { striker: move('quickattack', 'foe'), ally: move('tackle', 'foe') }
    const result = round(marked, actions)
    round(plain, actions)

    expect(lost(marked, 'foe') - lost(plain, 'foe')).toBe(share(marked))
    expect(featureEvents(result)).toEqual([
      { type: 'feature', id: 'striker', feature: 'grandoppening', target: 'foe' },
      { type: 'feature', id: 'striker', feature: 'grandoppening', target: 'foe', amount: share(marked) },
    ])
  })

  it('is one mark, spent by one attack, and set again by a new priority hit', () => {
    const marked = fight(['grandoppening'])
    const plain = fight([])
    const first = { striker: move('quickattack', 'foe'), ally: move('tackle', 'foe') }
    round(marked, first)
    round(plain, first)
    const before = lost(marked, 'foe') - lost(plain, 'foe')

    // The mark is spent: two Tackles deal what they deal.
    const tackles = { striker: move('tackle', 'foe'), ally: move('tackle', 'foe') }
    round(marked, tackles)
    round(plain, tackles)
    expect(lost(marked, 'foe') - lost(plain, 'foe')).toBe(before)

    // A new priority hit marks it again, and the Striker's own next attack may be the one that takes it.
    round(marked, { striker: move('quickattack', 'foe') })
    round(plain, { striker: move('quickattack', 'foe') })
    round(marked, { striker: move('tackle', 'foe') })
    round(plain, { striker: move('tackle', 'foe') })
    expect(lost(marked, 'foe') - lost(plain, 'foe')).toBe(before + share(marked))
  })

  it('is not spent by the later hits of the move that marks', () => {
    const marked = fight(['grandoppening'])
    const plain = fight([])
    round(marked, { striker: move('watershuriken', 'foe') })
    round(plain, { striker: move('watershuriken', 'foe') })
    expect(lost(marked, 'foe')).toBe(lost(plain, 'foe'))
  })
})
