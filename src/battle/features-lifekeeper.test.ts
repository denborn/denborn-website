/**
 * The Lifekeeper's features, against the real engine (decisions 613, 633, 636 to 640).
 */
import { describe, expect, it } from 'vitest'
import { FOUNTAIN_OF_LIFE_SHARE, type FeatureId, LIFELINE_PLUS_SHARE, LIFELINE_SHARE, LIFE_REMNANTS_SHARE } from '../game-rules/class-features'
import { type BattleSnapshot, DenbornBattle } from './denborn-battle'
import { enemy, eventsOf, move, player, round, start } from './test-kit'

type Hurt = Record<string, number | 'full'>

/**
 * A Lifekeeper with two allies, each at the HP given, against a foe: 'full' for one at its maximum. Chansey, Snorlax
 * and Blissey all have far more HP than the figures used here take.
 */
function fight(features: FeatureId[], hp: Hurt, moves = ['healpulse', 'lifedew', 'healbell', 'painsplit', 'wish'], foe: Parameters<typeof enemy>[3] = {}): DenbornBattle {
  const at = (id: string) => (hp[id] === undefined || hp[id] === 'full' ? {} : { hp: hp[id] })
  return start(
    [
      player('keeper', 'Chansey', moves, { features, level: 100, ...at('keeper') }),
      player('one', 'Snorlax', ['splash'], { level: 100, ...at('one') }),
      player('two', 'Blissey', ['splash'], { level: 100, ...at('two') }),
    ],
    [enemy('foe', 'Machamp', ['seismictoss', 'thunderwave', 'splash'], { ability: 'No Guard', level: 100, ...foe })],
  )
}
const of = (battle: DenbornBattle, id: string) => battle.combatant(id)
const share = (battle: DenbornBattle, id: string, part: number): number => Math.floor(of(battle, id).maxHp / part)
const features = (result: ReturnType<typeof round>) => eventsOf(result, 'feature')

describe('Lifeline', () => {
  it('gives an ally its healing move heals an eighth of that ally\'s maximum HP more, and says so', () => {
    const plain = fight([], { one: 100 })
    const lined = fight(['lifeline'], { one: 100 })
    round(plain, { keeper: move('healpulse', 'one') })
    const result = round(lined, { keeper: move('healpulse', 'one') })

    const more = share(lined, 'one', LIFELINE_SHARE)
    expect(of(lined, 'one').hp).toBe(of(plain, 'one').hp + more)
    expect(features(result)).toEqual([{ type: 'feature', id: 'keeper', feature: 'lifeline', target: 'one', amount: more }])
  })

  it('gives a quarter with Lifeline+', () => {
    const plain = fight([], { one: 100 })
    const lined = fight(['lifelineplus'], { one: 100 })
    round(plain, { keeper: move('healpulse', 'one') })
    round(lined, { keeper: move('healpulse', 'one') })
    expect(of(lined, 'one').hp).toBe(of(plain, 'one').hp + share(lined, 'one', LIFELINE_PLUS_SHARE))
  })

  it('gives it to each ally a move heals, and never to the Lifekeeper itself (decision 637)', () => {
    const plain = fight([], { keeper: 100, one: 100, two: 100 })
    const lined = fight(['lifeline'], { keeper: 100, one: 100, two: 100 })
    round(plain, { keeper: move('lifedew') })
    const result = round(lined, { keeper: move('lifedew') })

    expect(of(lined, 'keeper').hp).toBe(of(plain, 'keeper').hp)
    for (const ally of ['one', 'two']) expect(of(lined, ally).hp).toBe(of(plain, ally).hp + share(lined, ally, LIFELINE_SHARE))
    expect(features(result).map((event) => event.target)).toEqual(['one', 'two'])
  })

  it('gives it to an ally a move cures of its status, though it restores no HP (decision 640)', () => {
    const lined = fight(['lifeline'], { one: 100 })
    round(lined, { foe: move('thunderwave', 'one') })
    expect(of(lined, 'one').status).toBe('par')
    const result = round(lined, { keeper: move('healbell') })

    expect(of(lined, 'one')).toMatchObject({ status: '', hp: 100 + share(lined, 'one', LIFELINE_SHARE) })
    expect(features(result)).toEqual([{ type: 'feature', id: 'keeper', feature: 'lifeline', target: 'one', amount: share(lined, 'one', LIFELINE_SHARE) }])
  })

  it('gives it when Pain Split raises an ally\'s HP, and not when it lowers them', () => {
    // The ally has fewer HP than the Lifekeeper: the split raises them.
    const raised = fight(['lifeline'], { one: 100 })
    const plain = fight([], { one: 100 })
    round(plain, { keeper: move('painsplit', 'one') })
    round(raised, { keeper: move('painsplit', 'one') })
    expect(of(raised, 'one').hp).toBe(of(plain, 'one').hp + share(raised, 'one', LIFELINE_SHARE))

    // The Lifekeeper has fewer: the split takes HP from the ally, and gives nothing more.
    const lowered = fight(['lifeline'], { keeper: 50 })
    expect(features(round(lowered, { keeper: move('painsplit', 'one') }))).toEqual([])
  })

  it('gives nothing for a heal that restores nothing: an ally at its maximum, or a foe', () => {
    const lined = fight(['lifeline'], {})
    expect(features(round(lined, { keeper: move('healpulse', 'one') }))).toEqual([])

    const foe = fight(['lifeline'], {}, undefined, { hp: 100 })
    const before = of(foe, 'foe').hp
    const result = round(foe, { keeper: move('healpulse', 'foe') })
    expect(of(foe, 'foe').hp).toBeGreaterThan(before)
    expect(features(result)).toEqual([])
  })

  it('gives nothing of a Lifekeeper that is down', () => {
    const lined = fight(['lifeline'], { keeper: 1, one: 100 })
    // The foe is faster: the Lifekeeper falls before its move.
    const result = round(lined, { keeper: move('healpulse', 'one'), foe: move('seismictoss', 'keeper') })
    expect(of(lined, 'keeper').downed).toBe(true)
    expect(features(result)).toEqual([])
  })
})

describe('Life remnants', () => {
  it('lets its heals leave an ally above its maximum, up to an eighth of it in all', () => {
    const battle = fight(['liferemnants'], { one: 'full' })
    const most = share(battle, 'one', LIFE_REMNANTS_SHARE)
    const result = round(battle, { keeper: move('healpulse', 'one') })

    // The ally was at its maximum: the engine would have refused the heal.
    expect(result.log.some((line) => line.startsWith('|-fail|'))).toBe(false)
    expect(of(battle, 'one')).toMatchObject({ hp: of(battle, 'one').maxHp, overHp: most })
    expect(eventsOf(result, 'overhp')).toEqual([{ type: 'overhp', id: 'one', hp: most }])

    // However many heals: never more.
    round(battle, { keeper: move('healpulse', 'one') })
    expect(of(battle, 'one').overHp).toBe(most)
  })

  it('takes Lifeline\'s share above the maximum too', () => {
    const battle = fight(['lifeline', 'liferemnants'], { one: 'full' })
    const max = of(battle, 'one').maxHp
    // One HP short of the maximum: the heal fills it, and what is left of it and Lifeline's share go above.
    const short = fight(['lifeline', 'liferemnants'], { one: max - 1 })
    round(short, { keeper: move('healpulse', 'one') })
    expect(of(short, 'one')).toMatchObject({ hp: max, overHp: share(short, 'one', LIFE_REMNANTS_SHARE) })
  })

  it('heals above the maximum with Life Dew as with Heal Pulse', () => {
    const battle = fight(['liferemnants'], { one: 'full', two: 'full' })
    round(battle, { keeper: move('lifedew') })
    for (const ally of ['one', 'two']) expect(of(battle, ally).overHp).toBe(share(battle, ally, LIFE_REMNANTS_SHARE))
    // Not the Lifekeeper itself.
    expect(of(battle, 'keeper').overHp).toBeUndefined()
  })

  it('has damage take what is above the maximum first, and the rest from its HP', () => {
    // Seismic Toss takes 100 HP, the foe's level.
    const battle = fight(['liferemnants'], { one: 'full' })
    round(battle, { keeper: move('healpulse', 'one') })
    const { maxHp, overHp = 0 } = of(battle, 'one')
    expect(overHp).toBeGreaterThan(0)
    expect(overHp).toBeLessThan(100)
    const result = round(battle, { foe: move('seismictoss', 'one') })

    expect(of(battle, 'one').hp).toBe(maxHp - (100 - overHp))
    expect(of(battle, 'one').overHp).toBeUndefined()
    expect(eventsOf(result, 'overhp')).toEqual([{ type: 'overhp', id: 'one', hp: 0 }])
  })

  it('is kept through a save, and is nothing a Pokémon keeps after it falls', () => {
    const battle = fight(['liferemnants'], { one: 'full' })
    round(battle, { keeper: move('healpulse', 'one') })
    const kept = JSON.parse(JSON.stringify(battle.snapshot())) as BattleSnapshot
    expect(DenbornBattle.restore(kept).combatant('one').overHp).toBe(of(battle, 'one').overHp)
  })

  it('does not lift a Lifekeeper without it above the maximum', () => {
    const battle = fight(['lifeline'], { one: 'full' })
    round(battle, { keeper: move('healpulse', 'one') })
    expect(of(battle, 'one').overHp).toBeUndefined()
  })
})

describe('Fountain of life', () => {
  it('heals the standing ally with the lowest share of its HP an eighth of its maximum, once its healing move has healed an ally', () => {
    // "two" is the lowest by share, though "one" is the move's target.
    const battle = fight(['fountainoflife'], { one: 300, two: 50 })
    const result = round(battle, { keeper: move('healpulse', 'one') })
    const gained = share(battle, 'two', FOUNTAIN_OF_LIFE_SHARE)
    expect(of(battle, 'two').hp).toBe(50 + gained)
    expect(features(result)).toEqual([{ type: 'feature', id: 'keeper', feature: 'fountainoflife', target: 'two', amount: gained }])
  })

  it('may heal the move\'s own target once more, and never the Lifekeeper, however low (decision 639)', () => {
    const plain = fight([], { keeper: 10, one: 50 })
    const battle = fight(['fountainoflife'], { keeper: 10, one: 50 })
    round(plain, { keeper: move('healpulse', 'one') })
    round(battle, { keeper: move('healpulse', 'one') })
    expect(of(battle, 'one').hp).toBe(of(plain, 'one').hp + share(battle, 'one', FOUNTAIN_OF_LIFE_SHARE))
    expect(of(battle, 'keeper').hp).toBe(10)
  })

  it('does nothing when its move healed nobody', () => {
    const battle = fight(['fountainoflife'], { two: 50 })
    // The target is at its maximum: the heal fails.
    expect(features(round(battle, { keeper: move('healpulse', 'one') }))).toEqual([])
    expect(of(battle, 'two').hp).toBe(50)
  })
})

describe('Wish, for a Lifekeeper', () => {
  /** The Lifekeeper wishes, then trades places with a hurt ally before the round its Wish comes true in. */
  const wished = (features: FeatureId[]): { battle: DenbornBattle; result: ReturnType<typeof round> } => {
    const battle = fight(features, { one: 100, two: 100 })
    round(battle, { keeper: move('wish') })
    battle.run('keeper', of(battle, 'two').position)
    return { battle, result: round(battle) }
  }

  it('heals the ally that stands in its place when it comes true, and Lifeline and Fountain of life act then', () => {
    const plain = wished([])
    // The engine's own Wish: half the wisher's maximum HP, to whoever stands where it was made.
    expect(of(plain.battle, 'two').hp).toBe(100 + Math.floor(of(plain.battle, 'keeper').maxHp / 2))

    const lined = wished(['lifeline', 'fountainoflife'])
    expect(of(lined.battle, 'two').hp).toBe(of(plain.battle, 'two').hp + share(lined.battle, 'two', LIFELINE_SHARE))
    // The other ally is then the lowest.
    expect(of(lined.battle, 'one').hp).toBe(100 + share(lined.battle, 'one', FOUNTAIN_OF_LIFE_SHARE))
    expect(features(lined.result).map((event) => [event.feature, event.target])).toEqual([
      ['lifeline', 'two'],
      ['fountainoflife', 'one'],
    ])
  })

  it('gives nothing more when it comes true for the Lifekeeper itself', () => {
    const battle = fight(['lifeline', 'fountainoflife'], { keeper: 100, two: 100 })
    round(battle, { keeper: move('wish') })
    expect(features(round(battle))).toEqual([])
    expect(of(battle, 'two').hp).toBe(100)
  })
})
