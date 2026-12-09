/**
 * The Brawler's features, against the real engine (decisions 651 to 654).
 */
import { Dex } from '@pkmn/sim'
import { describe, expect, it } from 'vitest'
import { CHAMPIONS_PRIDE_STAGES, ENRAGED_ATTACK, type FeatureId } from '../game-rules/class-features'
import { computeStats } from '../game-rules/stats'
import type { DenbornBattle } from './denborn-battle'
import { enemy, eventsOf, move, player, round, seedNumber, start, timeline } from './test-kit'

const movers = (battle: DenbornBattle, actions: Parameters<typeof round>[1]): string[] =>
  timeline(battle, round(battle, actions))
    .filter((step) => step.startsWith('move '))
    .map((step) => step.split(' ')[1] ?? '')

describe("Champion's fury", () => {
  /** A slow Fighting-type Brawler against a fast foe. */
  const duel = (features: FeatureId[], moves: string[]): DenbornBattle =>
    start([player('brawler', 'Machamp', moves, { features })], [enemy('foe', 'Jolteon', ['quickattack', 'tackle'])])

  it('gives a punch move of one of its own types one more priority', () => {
    // Drain Punch, a Fighting move of ordinary priority, goes before a faster Tackle.
    const drain = { brawler: move('drainpunch', 'foe'), foe: move('tackle', 'brawler') }
    expect(movers(duel([], ['drainpunch']), drain)).toEqual(['foe', 'brawler'])
    expect(movers(duel(['championsfury'], ['drainpunch']), drain)).toEqual(['brawler', 'foe'])

    // Mach Punch, already a priority move, goes before a faster Quick Attack.
    const mach = { brawler: move('machpunch', 'foe'), foe: move('quickattack', 'brawler') }
    expect(movers(duel([], ['machpunch']), mach)).toEqual(['foe', 'brawler'])
    expect(movers(duel(['championsfury'], ['machpunch']), mach)).toEqual(['brawler', 'foe'])
  })

  it('changes nothing for a punch of another type, nor for a move of its type that is no punch', () => {
    const fire = { brawler: move('firepunch', 'foe'), foe: move('tackle', 'brawler') }
    expect(movers(duel(['championsfury'], ['firepunch']), fire)).toEqual(['foe', 'brawler'])
    const chop = { brawler: move('karatechop', 'foe'), foe: move('tackle', 'brawler') }
    expect(movers(duel(['championsfury'], ['karatechop']), chop)).toEqual(['foe', 'brawler'])
  })
})

describe('Enraged', () => {
  /** The Attack the engine plays a Pokémon with, as its kept state says it. */
  const attackOf = (battle: DenbornBattle): number => {
    const state = battle.snapshot().state as { sides: { pokemon: { storedStats: { atk: number } }[] }[] }
    return state.sides[0]?.pokemon[0]?.storedStats.atk ?? 0
  }
  const brawler = (features: FeatureId[], moves: string[]): DenbornBattle => start([player('brawler', 'Hitmonchan', moves, { features })], [enemy('foe', 'Chansey', ['splash'])])
  /** What a Hitmonchan of the kit has in Attack, were its base Attack that much higher. */
  const attackWith = (gain: number): number => {
    const base = Dex.species.get('Hitmonchan').baseStats
    const full = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }
    const none = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
    return computeStats({ baseStats: { ...base, atk: base.atk + gain }, fixedHp: undefined, ivs: full, evs: none, level: 50 }).atk
  }

  it('raises its base Attack for each punch move among its moves, in the stat the engine plays it with', () => {
    expect(attackOf(brawler([], ['firepunch', 'icepunch', 'tackle']))).toBe(attackWith(0))
    expect(attackOf(brawler(['enraged'], ['firepunch', 'icepunch', 'tackle']))).toBe(attackWith(2 * ENRAGED_ATTACK))
    expect(attackOf(brawler(['enraged'], ['firepunch', 'tackle']))).toBe(attackWith(ENRAGED_ATTACK))
    // No punch among its moves: nothing to gain.
    expect(attackOf(brawler(['enraged'], ['tackle']))).toBe(attackWith(0))
  })

  it('counts Sucker Punch, which the owner added to the punches (decision 652)', () => {
    expect(attackOf(brawler(['enraged'], ['suckerpunch', 'tackle']))).toBe(attackWith(ENRAGED_ATTACK))
  })

  it('is kept when the Pokémon changes form in the fight', () => {
    // A Lucario that Mega Evolves: its Mega form's stats are worked out anew, and its punches still count.
    const mega = (features: FeatureId[]): number => {
      const battle = start([player('brawler', 'Lucario', ['bulletpunch', 'drainpunch'], { features, item: 'lucarionite' })], [enemy('foe', 'Chansey', ['splash'])])
      round(battle, { brawler: { type: 'move', move: 'bulletpunch', target: 'foe', gimmick: 'mega' } })
      return attackOf(battle)
    }
    expect(mega(['enraged'])).toBeGreaterThan(mega([]))
  })
})

describe("Champion's Pride", () => {
  /** A Brawler sure of its critical hits once it has used Focus Energy: two stages, and one from the Scope Lens. */
  const sure = (features: FeatureId[], moves: string[]): DenbornBattle => {
    const battle = start([player('brawler', 'Hitmonchan', [...moves, 'focusenergy'], { features, item: 'scopelens' })], [enemy('foe', 'Blissey', ['splash'], { level: 100 })])
    round(battle, { brawler: move('focusenergy') })
    return battle
  }
  const attackStages = (battle: DenbornBattle): number => battle.combatant('brawler').boosts.atk ?? 0

  it('raises its Attack by one stage when a punch move lands a critical hit, and names itself', () => {
    const battle = sure(['championspride'], ['firepunch'])
    const result = round(battle, { brawler: move('firepunch', 'foe') })

    expect(result.log.some((line) => line.startsWith('|-crit|'))).toBe(true)
    expect(attackStages(battle)).toBe(CHAMPIONS_PRIDE_STAGES)
    // Named in its band; the games' own sentence says the Attack rose.
    expect(eventsOf(result, 'feature')).toEqual([{ type: 'feature', id: 'brawler', feature: 'championspride', named: true }])
    const lines = result.log.filter((line) => line.startsWith('|denborn|feature|') || line.startsWith('|-boost|'))
    expect(lines.map((line) => line.split('|')[1])).toEqual(['denborn', '-boost'])
  })

  it('raises it once a move, however many of its hits are critical', () => {
    // Surging Strikes hits three times, each a critical hit.
    const battle = sure(['championspride'], ['surgingstrikes'])
    const result = round(battle, { brawler: move('surgingstrikes', 'foe') })
    expect(result.log.filter((line) => line.startsWith('|-crit|')).length).toBeGreaterThan(1)
    expect(attackStages(battle)).toBe(CHAMPIONS_PRIDE_STAGES)
  })

  it('does nothing for a critical hit of a move that is no punch, nor without the feature', () => {
    const slash = sure(['championspride'], ['slash'])
    expect(round(slash, { brawler: move('slash', 'foe') }).log.some((line) => line.startsWith('|-crit|'))).toBe(true)
    expect(attackStages(slash)).toBe(0)

    const plain = sure([], ['firepunch'])
    round(plain, { brawler: move('firepunch', 'foe') })
    expect(attackStages(plain)).toBe(0)
  })
})

describe("Let's brawl", () => {
  const FIGHTS = 25
  /**
   * How many times Hammer Arm, 90% accurate, misses over these fights: the Brawler first uses a punch that never
   * misses that many times, on a foe its Fighting moves do little to, then Hammer Arm for six rounds, with another move between its uses or not.
   */
  const misses = (features: FeatureId[], warmUp: number, broken: boolean): number => {
    let count = 0
    for (let n = 1; n <= FIGHTS; n++) {
      const battle = start([player('brawler', 'Hitmonchan', ['hammerarm', 'machpunch', 'tackle'], { features })], [enemy('foe', 'Cresselia', ['splash'], { level: 100 })], { seed: seedNumber(n) })
      for (let turn = 0; turn < warmUp; turn++) round(battle, { brawler: move('machpunch', 'foe') })
      for (let turn = 0; turn < 6; turn++) {
        if (broken) round(battle, { brawler: move('tackle', 'foe') })
        count += round(battle, { brawler: move('hammerarm', 'foe') }).log.filter((line) => line.startsWith('|-miss|')).length
      }
    }
    return count
  }

  it('gives its punch moves a point of accuracy for each punch move used before in a row: after ten, a move of 90 never misses', () => {
    expect(misses(['letsbrawl'], 10, false)).toBe(0)
    expect(misses([], 10, false)).toBeGreaterThan(0)
  })

  it('starts again from nothing when another move breaks the row (decision 653)', () => {
    // A Tackle before each Hammer Arm: the row is never longer than the punch before it.
    expect(misses(['letsbrawl'], 10, true)).toBeGreaterThan(0)
  })

  it('is broken by a Bag use and by a wait, as by another move', () => {
    const unbroken = (between: Parameters<typeof round>[1]): number => {
      let count = 0
      for (let n = 1; n <= FIGHTS; n++) {
        const battle = start([player('brawler', 'Hitmonchan', ['hammerarm', 'machpunch'], { features: ['letsbrawl'] })], [enemy('foe', 'Cresselia', ['splash'], { level: 100 })], { seed: seedNumber(n) })
        for (let turn = 0; turn < 10; turn++) round(battle, { brawler: move('machpunch', 'foe') })
        for (let turn = 0; turn < 6; turn++) {
          round(battle, between)
          count += round(battle, { brawler: move('hammerarm', 'foe') }).log.filter((line) => line.startsWith('|-miss|')).length
        }
      }
      return count
    }
    expect(unbroken({ brawler: { type: 'wait' } })).toBeGreaterThan(0)
    expect(unbroken({ brawler: { type: 'bag', use: { item: 'potion', target: 'brawler', effect: { heal: 20 } } } })).toBeGreaterThan(0)
  })
})

describe('Kata', () => {
  /** A Brawler against a foe of many HP; the same fight is played with and without the feature, and what each move takes compared. */
  const fight = (features: FeatureId[]): DenbornBattle =>
    start([player('brawler', 'Hitmonchan', ['firepunch', 'thunderpunch', 'icepunch', 'tackle'], { features })], [enemy('foe', 'Blissey', ['splash'], { level: 100 })])
  const taken = (battle: DenbornBattle, used: string): number => {
    const before = battle.combatant('foe').hp
    round(battle, { brawler: move(used, 'foe') })
    return before - battle.combatant('foe').hp
  }
  /** What each move of a row takes, with Kata and without. */
  const row = (moves: string[]): { kata: number; plain: number }[] => {
    const withKata = fight(['kata'])
    const plain = fight([])
    return moves.map((used) => ({ kata: taken(withKata, used), plain: taken(plain, used) }))
  }

  it('adds power for each type new to the row: nothing on the first punch, more on the second, more again on the third', () => {
    const [fire, thunder, ice] = row(['firepunch', 'thunderpunch', 'icepunch'])
    expect(fire?.kata).toBe(fire?.plain)
    expect(thunder?.kata).toBeGreaterThan(thunder?.plain ?? 0)
    // Ten more power on a move of 75 is more than five more.
    const gain = (hit: { kata: number; plain: number } | undefined): number => (hit ? hit.kata / hit.plain : 0)
    expect(gain(ice)).toBeGreaterThan(gain(thunder))
  })

  it('adds nothing for a type the row already had', () => {
    const [, again] = row(['firepunch', 'firepunch'])
    expect(again?.kata).toBe(again?.plain)
  })

  it('goes back to nothing when another move breaks the row (decision 654)', () => {
    const [, , , after] = row(['firepunch', 'thunderpunch', 'tackle', 'icepunch'])
    expect(after?.kata).toBe(after?.plain)
  })
})
