/**
 * The Arcanist's features, against the real engine (decisions 617 and 659 to 661).
 */
import { describe, expect, it } from 'vitest'
import { type FeatureId, MYSTICAL_ENERGY_CHANCE, MYSTICAL_ENERGY_PLUS_CHANCE, RIP_HP_SHARE } from '../game-rules/class-features'
import type { DenbornBattle } from './denborn-battle'
import { bag, enemy, eventsOf, move, player, round, seedNumber, start } from './test-kit'

describe('Mystical energy', () => {
  const FIGHTS = 80
  const ROUNDS = 10
  const USES = FIGHTS * ROUNDS

  /** Moves that are aimed at one Pokémon; the others, Swift and Growl, reach every foe by themselves. */
  const AIMED = new Set(['tackle', 'thunderwave'])
  const actionOf = (used: string) => (AIMED.has(used) ? move(used, 'foe') : move(used))

  /** How many times the feature raised the Arcanist's Sp. Atk over these fights, the Arcanist using this move on this foe every round. */
  const rises = (features: FeatureId[], used: string, foe = 'Blissey'): number => {
    let count = 0
    for (let n = 1; n <= FIGHTS; n++) {
      const battle = start([player('arcanist', 'Alakazam', [used], { features })], [enemy('foe', foe, ['splash'], { level: 100 })], { seed: seedNumber(n) })
      for (let turn = 0; turn < ROUNDS && !battle.ended; turn++) {
        const result = round(battle, { arcanist: actionOf(used) })
        count += eventsOf(result, 'feature').filter((event) => event.feature === features[0]).length
      }
    }
    return count
  }
  /** Around what a chance in hundredths gives over that many uses: half as many at least, half as many more at most. */
  const about = (chance: number): [number, number] => [(USES * chance) / 200, (USES * chance * 3) / 200]

  it('raises its Sp. Atk about 5 times in 100 after a Special move that worked, and names itself', () => {
    // Swift never misses.
    const count = rises(['mysticalenergy'], 'swift')
    const [least, most] = about(MYSTICAL_ENERGY_CHANCE)
    expect(count).toBeGreaterThanOrEqual(least)
    expect(count).toBeLessThanOrEqual(most)
  })

  it('raises it about 10 times in 100 with Mystical energy+', () => {
    const count = rises(['mysticalenergyplus'], 'swift')
    const [least, most] = about(MYSTICAL_ENERGY_PLUS_CHANCE)
    expect(count).toBeGreaterThanOrEqual(least)
    expect(count).toBeLessThanOrEqual(most)
  })

  it('counts a Status move too, and no Physical move', () => {
    expect(rises(['mysticalenergyplus'], 'growl')).toBeGreaterThan(0)
    expect(rises(['mysticalenergyplus'], 'tackle')).toBe(0)
  })

  it('does not roll after a move that did not work: one its target is immune to', () => {
    // Thunder Wave on a Ground type fails every time (decision 661).
    expect(rises(['mysticalenergyplus'], 'thunderwave', 'Sandslash')).toBe(0)
  })

  it('is one stage of Sp. Atk, named in its band, the games saying the rise', () => {
    // The first fight in which it happens: what the round then says.
    for (let n = 1; n <= FIGHTS; n++) {
      const battle = start([player('arcanist', 'Alakazam', ['swift'], { features: ['mysticalenergyplus'] })], [enemy('foe', 'Blissey', ['splash'], { level: 100 })], { seed: seedNumber(n) })
      const result = round(battle, { arcanist: move('swift') })
      if (eventsOf(result, 'feature').length === 0) continue

      expect(eventsOf(result, 'feature')).toEqual([{ type: 'feature', id: 'arcanist', feature: 'mysticalenergyplus', named: true }])
      expect(battle.combatant('arcanist').boosts.spa).toBe(1)
      const lines = result.log.filter((line) => line.startsWith('|denborn|feature|') || line.startsWith('|-boost|'))
      expect(lines.map((line) => line.split('|')[1])).toEqual(['denborn', '-boost'])
      return
    }
    throw new Error('Mystical energy+ never acted in the first round of these fights')
  })

  it('draws no random number for a Pokémon without it: the same fight is played with and without an Arcanist beside', () => {
    const fight = (features: FeatureId[]): string[] => {
      const battle = start(
        [player('plain', 'Snorlax', ['rockslide']), player('arcanist', 'Alakazam', ['tackle'], { features })],
        [enemy('foe', 'Blissey', ['splash'], { level: 100 })],
        { seed: seedNumber(7) },
      )
      const log: string[] = []
      // The Arcanist only uses a Physical move, which never rolls: the others' misses and hits must fall the same.
      for (let turn = 0; turn < 8; turn++) log.push(...round(battle, { plain: move('rockslide'), arcanist: move('tackle', 'foe') }).log)
      return log
    }
    expect(fight(['mysticalenergyplus'])).toEqual(fight([]))
  })
})

describe('Rippling energy and RIP', () => {
  /** An Arcanist sure of its critical hits once it has used Focus Energy: two stages, and one from the Scope Lens. */
  const sure = (features: FeatureId[], foe: Parameters<typeof enemy>[3] = {}): DenbornBattle => {
    const battle = start(
      [player('arcanist', 'Alakazam', ['psychic', 'slash', 'focusenergy'], { features, item: 'scopelens' })],
      [enemy('foe', 'Blissey', ['tackle', 'splash'], { level: 100, ...foe })],
    )
    round(battle, { arcanist: move('focusenergy') })
    return battle
  }
  const statusOf = (battle: DenbornBattle, id = 'foe'): string => battle.combatant(id).status
  const critical = (result: ReturnType<typeof round>): boolean => result.log.some((line) => line.startsWith('|-crit|'))

  it('ripples a Pokémon it hits critically with a special move: the feature is named, then the status says itself', () => {
    const battle = sure(['ripplingenergy'])
    const result = round(battle, { arcanist: move('psychic', 'foe') })

    expect(critical(result)).toBe(true)
    expect(statusOf(battle)).toBe('rip')
    expect(eventsOf(result, 'feature')).toEqual([{ type: 'feature', id: 'arcanist', feature: 'ripplingenergy', named: true }])
    const lines = result.log.filter((line) => line.startsWith('|denborn|feature|') || line.startsWith('|-status|'))
    expect(lines.map((line) => line.split('|').slice(1, 4).join(' '))).toEqual(['denborn feature arcanist', expect.stringMatching(/^-status .* rip$/)])
  })

  it('does not ripple with a physical move, nor without the feature', () => {
    const physical = sure(['ripplingenergy'])
    expect(critical(round(physical, { arcanist: move('slash', 'foe') }))).toBe(true)
    expect(statusOf(physical)).toBe('')

    const plain = sure([])
    expect(critical(round(plain, { arcanist: move('psychic', 'foe') }))).toBe(true)
    expect(statusOf(plain)).toBe('')
  })

  it('does not ripple a Pokémon that already has a status, and a rippled one takes no other (decision 659)', () => {
    const paralysed = sure(['ripplingenergy'], { status: 'par' })
    const result = round(paralysed, { arcanist: move('psychic', 'foe') })
    expect(statusOf(paralysed)).toBe('par')
    expect(eventsOf(result, 'feature')).toEqual([])

    const rippled = start([player('one', 'Machamp', ['thunderwave'], { ability: 'No Guard' })], [enemy('foe', 'Blissey', ['splash'], { level: 100, status: 'rip' })])
    round(rippled, { one: move('thunderwave', 'foe') })
    expect(statusOf(rippled)).toBe('rip')
  })

  it('takes a sixteenth of its maximum HP from a rippled Pokémon at each round\'s end', () => {
    const battle = start([player('one', 'Snorlax', ['splash'])], [enemy('foe', 'Blissey', ['splash'], { level: 100, status: 'rip' })])
    const { hp, maxHp } = battle.combatant('foe')
    round(battle)
    expect(hp - battle.combatant('foe').hp).toBe(Math.floor(maxHp / RIP_HP_SHARE))
    round(battle)
    expect(hp - battle.combatant('foe').hp).toBe(2 * Math.floor(maxHp / RIP_HP_SHARE))
  })

  it('takes ten points of accuracy from a rippled Pokémon\'s moves: one that never missed now does', () => {
    const FIGHTS = 30
    const misses = (status: 'rip' | undefined): number => {
      let count = 0
      for (let n = 1; n <= FIGHTS; n++) {
        const battle = start(
          [player('one', 'Blissey', ['splash'], { level: 100 })],
          [enemy('foe', 'Blissey', ['tackle', 'swift'], { level: 100, ...(status ? { status } : {}) })],
          { seed: seedNumber(n) },
        )
        for (let turn = 0; turn < 5; turn++) count += round(battle, { foe: move('tackle', 'one') }).log.filter((line) => line.startsWith('|-miss|')).length
      }
      return count
    }
    // Tackle is 100% accurate; at 90, it misses about one time in ten: 15 of these 150 uses.
    expect(misses(undefined)).toBe(0)
    expect(misses('rip')).toBeGreaterThanOrEqual(5)
    expect(misses('rip')).toBeLessThanOrEqual(30)
  })

  it('leaves a move that never misses as it is', () => {
    const battle = start([player('one', 'Blissey', ['splash'], { level: 100 })], [enemy('foe', 'Blissey', ['swift'], { level: 100, status: 'rip' })])
    let missed = 0
    for (let turn = 0; turn < 12; turn++) missed += round(battle, { foe: move('swift') }).log.filter((line) => line.startsWith('|-miss|')).length
    expect(missed).toBe(0)
  })

  it('is a status as any other: cured by what cures any, kept by the fight until then, and carried into the next', () => {
    const battle = start([player('one', 'Snorlax', ['splash'])], [enemy('foe', 'Blissey', ['splash'], { level: 100, status: 'rip' })])
    // Carried in, it is said as the Pokémon enters, as a burn is.
    expect(battle.opening.log.some((line) => /^\|-status\|.*\|rip$/.test(line))).toBe(true)
    round(battle)
    expect(statusOf(battle)).toBe('rip')

    // An item that cures one status by name does nothing for it; one that cures any cures it.
    round(battle, { one: bag('burnheal', 'foe', { cure: ['brn'] }) })
    expect(statusOf(battle)).toBe('rip')
    const cured = round(battle, { one: bag('fullheal', 'foe', { cure: 'all' }) })
    expect(statusOf(battle)).toBe('')
    expect(cured.log.some((line) => /^\|-curestatus\|.*\|rip\|/.test(line))).toBe(true)
  })

  it('is stopped by what stops a status: Présence of Mind ignores it once (decision 657)', () => {
    const battle = sure(['ripplingenergy'], { features: ['presenceofmind'] })
    const first = round(battle, { arcanist: move('psychic', 'foe') })
    expect(statusOf(battle)).toBe('')
    // Rippling energy is named when its status takes: here only what stopped it speaks.
    expect(eventsOf(first, 'feature').map((event) => event.feature)).toEqual(['presenceofmind'])
    round(battle, { arcanist: move('psychic', 'foe') })
    expect(statusOf(battle)).toBe('rip')
  })
})

describe('Mystical barrier', () => {
  /** An Arcanist against a foe whose moves never miss it: a Machamp, by its No Guard. */
  const fight = (features: FeatureId[], species = 'Alakazam'): DenbornBattle =>
    start(
      [player('arcanist', species, ['splash'], { features, level: 100 }), player('ally', 'Snorlax', ['healpulse', 'earthquake', 'splash'], { level: 100 })],
      [enemy('foe', 'Machamp', ['nuzzle', 'doublekick', 'thunderwave', 'icywind', 'knockoff'], { ability: 'No Guard', level: 50 })],
    )
  const lost = (battle: DenbornBattle): number => battle.combatant('arcanist').maxHp - battle.combatant('arcanist').hp
  const barrier = [{ type: 'feature', id: 'arcanist', feature: 'mysticalbarrier' }]

  it('makes the first move of a foe that hits it deal 1, and do nothing else: no status', () => {
    // Nuzzle always paralyses what it hits.
    const battle = fight(['mysticalbarrier'])
    const first = round(battle, { foe: move('nuzzle', 'arcanist') })
    expect(lost(battle)).toBe(1)
    expect(battle.combatant('arcanist').status).toBe('')
    expect(eventsOf(first, 'feature')).toEqual(barrier)

    // It is once a fight: the next Nuzzle is a Nuzzle.
    const second = round(battle, { foe: move('nuzzle', 'arcanist') })
    expect(lost(battle)).toBeGreaterThan(2)
    expect(battle.combatant('arcanist').status).toBe('par')
    expect(eventsOf(second, 'feature')).toEqual([])
  })

  it('deals 1 for each hit of a move that hits several times (decision 660)', () => {
    const battle = fight(['mysticalbarrier'])
    round(battle, { foe: move('doublekick', 'arcanist') })
    expect(lost(battle)).toBe(2)
  })

  it('keeps the move from lowering its stats and from taking what it holds', () => {
    const wind = fight(['mysticalbarrier'])
    round(wind, { foe: move('icywind') })
    expect(lost(wind)).toBe(1)
    expect(wind.combatant('arcanist').boosts.spe ?? 0).toBe(0)
    // The ally beside it, hit by the same move, is slowed as ever.
    expect(wind.combatant('ally').boosts.spe).toBe(-1)

    const holding = start(
      [player('arcanist', 'Alakazam', ['splash'], { features: ['mysticalbarrier'], level: 100, item: 'leftovers' })],
      [enemy('foe', 'Machamp', ['knockoff'], { ability: 'No Guard', level: 50 })],
    )
    round(holding, { foe: move('knockoff', 'arcanist') })
    expect(holding.combatant('arcanist').item).toBe('leftovers')
  })

  it('makes a move that deals no damage do nothing, and is spent by it', () => {
    const battle = fight(['mysticalbarrier'])
    const first = round(battle, { foe: move('thunderwave', 'arcanist') })
    expect(battle.combatant('arcanist').status).toBe('')
    expect(eventsOf(first, 'feature')).toEqual(barrier)
    // Nothing more is said of the move: it neither worked nor failed.
    expect(first.log.some((line) => line.startsWith('|-fail|'))).toBe(false)

    round(battle, { foe: move('thunderwave', 'arcanist') })
    expect(battle.combatant('arcanist').status).toBe('par')
  })

  it('is not spent by a move that does not reach it: one it is immune to', () => {
    // A Ground type cannot be paralysed by Thunder Wave.
    const battle = fight(['mysticalbarrier'], 'Sandslash')
    expect(eventsOf(round(battle, { foe: move('thunderwave', 'arcanist') }), 'feature')).toEqual([])
    expect(eventsOf(round(battle, { foe: move('doublekick', 'arcanist') }), 'feature')).toEqual(barrier)
    expect(lost(battle)).toBe(2)
  })

  it("lets an ally's helping move through and is not spent by it; an ally's attack that hits it spends it", () => {
    const battle = start(
      [player('arcanist', 'Alakazam', ['splash'], { features: ['mysticalbarrier'], level: 100, hp: 100 }), player('ally', 'Snorlax', ['healpulse', 'earthquake'], { level: 100 })],
      [enemy('foe', 'Skarmory', ['splash'], { level: 50 })],
    )
    const helped = round(battle, { ally: move('healpulse', 'arcanist') })
    expect(battle.combatant('arcanist').hp).toBeGreaterThan(100)
    expect(eventsOf(helped, 'feature')).toEqual([])

    const before = battle.combatant('arcanist').hp
    const shaken = round(battle, { ally: move('earthquake') })
    expect(before - battle.combatant('arcanist').hp).toBe(1)
    expect(eventsOf(shaken, 'feature')).toEqual(barrier)
  })
})
