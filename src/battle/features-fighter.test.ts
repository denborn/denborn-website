/**
 * The Fighter's features, against the real engine (decisions 617, 656 and 657).
 */
import { describe, expect, it } from 'vitest'
import { type FeatureId, LIMITLESS_STRUGGLE_SHARE, SECOND_WIND_PLUS_SHARE, SECOND_WIND_SHARE } from '../game-rules/class-features'
import { BattleRuleError, type BattleSnapshot, DenbornBattle } from './denborn-battle'
import { enemy, eventsOf, move, player, round, start } from './test-kit'

/** A Snorlax of level 50 has this many HP at most, as the kit builds it. */
const maxHpOf = (battle: DenbornBattle, id: string): number => battle.combatant(id).maxHp

describe('Second Wind', () => {
  it('heals a Fighter a sixteenth of its maximum HP as the fight starts, and says so', () => {
    const battle = start([player('fighter', 'Snorlax', ['tackle'], { hp: 20, features: ['secondwind'] })], [enemy('foe', 'Chansey', ['tackle'])])
    const gained = Math.floor(maxHpOf(battle, 'fighter') / SECOND_WIND_SHARE)

    expect(battle.combatant('fighter').hp).toBe(20 + gained)
    expect(eventsOf(battle.opening, 'feature')).toEqual([{ type: 'feature', id: 'fighter', feature: 'secondwind', target: 'fighter', amount: gained }])
    // The engine's own line moves the HP and says nothing: the feature's sentence does.
    expect(battle.opening.log.filter((line) => line.startsWith('|-heal|'))).toEqual([expect.stringMatching(/\|\[silent\]$/)])
  })

  it('heals an eighth with Second Wind+, which takes its place', () => {
    const battle = start([player('fighter', 'Snorlax', ['tackle'], { hp: 20, features: ['secondwindplus'] })], [enemy('foe', 'Chansey', ['tackle'])])
    const gained = Math.floor(maxHpOf(battle, 'fighter') / SECOND_WIND_PLUS_SHARE)

    expect(battle.combatant('fighter').hp).toBe(20 + gained)
    expect(eventsOf(battle.opening, 'feature')).toEqual([{ type: 'feature', id: 'fighter', feature: 'secondwindplus', target: 'fighter', amount: gained }])
  })

  it('never heals above the maximum, and says nothing of a Fighter that starts at full HP', () => {
    const full = start([player('fighter', 'Snorlax', ['tackle'], { features: ['secondwind'] })], [enemy('foe', 'Chansey', ['tackle'])])
    expect(full.combatant('fighter').hp).toBe(maxHpOf(full, 'fighter'))
    expect(eventsOf(full.opening, 'feature')).toEqual([])

    const near = start([player('fighter', 'Snorlax', ['tackle'], { features: ['secondwind'] })], [enemy('foe', 'Chansey', ['tackle'])])
    const max = maxHpOf(near, 'fighter')
    const almost = start([player('fighter', 'Snorlax', ['tackle'], { hp: max - 3, features: ['secondwind'] })], [enemy('foe', 'Chansey', ['tackle'])])
    expect(almost.combatant('fighter').hp).toBe(max)
    expect(eventsOf(almost.opening, 'feature')).toEqual([{ type: 'feature', id: 'fighter', feature: 'secondwind', target: 'fighter', amount: 3 }])
  })

  it('heals each Fighter of the line, in the line\'s order, and nobody else', () => {
    const battle = start(
      [
        player('plain', 'Snorlax', ['tackle'], { hp: 20 }),
        player('first', 'Snorlax', ['tackle'], { hp: 20, features: ['secondwind'] }),
        player('second', 'Snorlax', ['tackle'], { hp: 20, features: ['secondwindplus'] }),
      ],
      [enemy('foe', 'Chansey', ['tackle'], { hp: 20 })],
    )
    expect(eventsOf(battle.opening, 'feature').map((event) => event.id)).toEqual(['first', 'second'])
    expect(battle.combatant('plain').hp).toBe(20)
    expect(battle.combatant('foe').hp).toBe(20)
  })

  it('is at the fight\'s start only: nothing more is healed in the rounds that follow', () => {
    const battle = start([player('fighter', 'Snorlax', ['tackle'], { hp: 20, features: ['secondwind'] })], [enemy('foe', 'Chansey', ['splash'])])
    const after = battle.combatant('fighter').hp
    expect(eventsOf(round(battle), 'feature')).toEqual([])
    expect(battle.combatant('fighter').hp).toBe(after)
  })
})

describe("a Pokémon's features", () => {
  it('are refused when one is no feature of a class', () => {
    const unknown = (): DenbornBattle => start([player('fighter', 'Snorlax', ['tackle'], { features: ['flying' as never] })], [enemy('foe', 'Chansey', ['tackle'])])
    expect(unknown).toThrow(BattleRuleError)
    expect(unknown).toThrow(/"flying" is no feature of a class/)
  })

  it('are kept through a save, and none is added to a Pokémon that has none', () => {
    const battle = start([player('fighter', 'Snorlax', ['tackle'], { features: ['secondwind'] }), player('plain', 'Snorlax', ['tackle'])], [enemy('foe', 'Chansey', ['tackle'])])
    const kept = JSON.parse(JSON.stringify(battle.snapshot())) as BattleSnapshot
    const state = JSON.stringify(kept.state)

    // Plain data on the Pokémon's own state, which the engine's snapshot carries.
    expect(state.match(/"features":\{"has":\["secondwind"\]\}/g)).toHaveLength(1)
    expect(state.match(/"features":\{/g)).toHaveLength(1)
    expect(DenbornBattle.restore(kept).combatants()).toEqual(battle.combatants())
  })
})

describe('Présence of Mind', () => {
  const featureEvents = (result: ReturnType<typeof round>) => eventsOf(result, 'feature')
  /** A Fighter against a foe whose status moves never miss it: a Machamp, by its No Guard. */
  const fight = (features: FeatureId[], moves: string[] = ['splash'], hp?: number): DenbornBattle =>
    start([player('fighter', 'Snorlax', moves, { features, ...(hp === undefined ? {} : { hp }) })], [enemy('foe', 'Machamp', ['thunderwave', 'growl', 'tickle', 'willowisp'], { ability: 'No Guard' })])
  const boosts = (battle: DenbornBattle) => {
    const { atk = 0, def = 0, spd = 0 } = battle.combatant('fighter').boosts
    return { atk, def, spd }
  }

  it('ignores the first status it should be given, says so, and is then spent', () => {
    const battle = fight(['presenceofmind'])
    const first = round(battle, { foe: move('thunderwave', 'fighter') })
    expect(battle.combatant('fighter').status).toBe('')
    expect(featureEvents(first)).toEqual([{ type: 'feature', id: 'fighter', feature: 'presenceofmind' }])
    // Nothing more is said of the move: no "But it failed!".
    expect(first.log.some((line) => line.startsWith('|-fail|'))).toBe(false)

    const second = round(battle, { foe: move('thunderwave', 'fighter') })
    expect(battle.combatant('fighter').status).toBe('par')
    expect(featureEvents(second)).toEqual([])
  })

  it('ignores the first time its stats should be lowered, every stat one source lowers at once', () => {
    // Tickle lowers Attack and Defense together.
    const battle = fight(['presenceofmind'])
    round(battle, { foe: move('tickle', 'fighter') })
    expect(boosts(battle)).toEqual({ atk: 0, def: 0, spd: 0 })
    round(battle, { foe: move('tickle', 'fighter') })
    expect(boosts(battle)).toEqual({ atk: -1, def: -1, spd: 0 })
  })

  it('is once a fight for the two together: a drop ignored, the status that follows is given', () => {
    const battle = fight(['presenceofmind'])
    round(battle, { foe: move('growl') })
    expect(boosts(battle).atk).toBe(0)
    round(battle, { foe: move('willowisp', 'fighter') })
    expect(battle.combatant('fighter').status).toBe('brn')
  })

  it('ignores what it does to itself too: the drops of its own Close Combat, the sleep of its own Rest (decisions 657 and 663)', () => {
    const striking = fight(['presenceofmind'], ['closecombat'])
    round(striking, { fighter: move('closecombat', 'foe') })
    expect(boosts(striking)).toEqual({ atk: 0, def: 0, spd: 0 })
    round(striking, { fighter: move('closecombat', 'foe') })
    expect(boosts(striking)).toEqual({ atk: 0, def: -1, spd: -1 })

    // Its first Rest gives it no sleep, and so restores nothing.
    const resting = fight(['presenceofmind'], ['rest'], 40)
    round(resting, { fighter: move('rest') })
    expect(resting.combatant('fighter')).toMatchObject({ status: '', hp: 40 })
    round(resting, { fighter: move('rest') })
    expect(resting.combatant('fighter').status).toBe('slp')
  })

  it('is not spent by what would not have affected it: a status it is immune to', () => {
    // An Electric type cannot be paralysed: Thunder Wave on it spends nothing.
    const battle = start([player('fighter', 'Jolteon', ['splash'], { features: ['presenceofmind'], ability: 'Static' })], [enemy('foe', 'Machamp', ['thunderwave', 'willowisp'], { ability: 'No Guard' })])
    expect(featureEvents(round(battle, { foe: move('thunderwave', 'fighter') }))).toEqual([])
    expect(featureEvents(round(battle, { foe: move('willowisp', 'fighter') }))).toHaveLength(1)
    expect(battle.combatant('fighter').status).toBe('')
  })
})

describe('Limitless struggle', () => {
  const featureEvents = (result: ReturnType<typeof round>) => eventsOf(result, 'feature')
  /** A Fighter whose Tackle has no PP left, against a foe of many HP. */
  const fight = (features: FeatureId[], more: Parameters<typeof player>[3] = {}): DenbornBattle =>
    start([player('fighter', 'Snorlax', ['tackle', 'thunderwave'], { features, pp: { tackle: 0, thunderwave: 0, splash: 5 }, ...more })], [enemy('foe', 'Sandslash', ['splash'], { level: 100 })])
  const tackle = (battle: DenbornBattle) => battle.request('fighter').moves.find((option) => option.id === 'tackle')

  it('lets it use a move with no PP, for an eighth of its maximum HP, and says so', () => {
    expect(tackle(fight([]))?.disabled).toBe(true)

    const battle = fight(['limitlessstruggle'])
    expect(tackle(battle)).toMatchObject({ disabled: false, pp: 0 })
    const { maxHp } = battle.combatant('fighter')
    const foeBefore = battle.combatant('foe').hp
    const result = round(battle, { fighter: move('tackle', 'foe') })

    const cost = Math.floor(maxHp / LIMITLESS_STRUGGLE_SHARE)
    expect(battle.combatant('foe').hp).toBeLessThan(foeBefore)
    expect(battle.combatant('fighter').hp).toBe(maxHp - cost)
    expect(featureEvents(result)).toEqual([{ type: 'feature', id: 'fighter', feature: 'limitlessstruggle', amount: cost }])
    expect(result.log.some((line) => line.startsWith('|cant|'))).toBe(false)
    // Its PP stay at none.
    expect(tackle(battle)?.pp).toBe(0)
  })

  it('costs the same whether the move hits or does nothing (decision 657)', () => {
    // Thunder Wave does nothing to a Ground type.
    const battle = fight(['limitlessstruggle'])
    const { maxHp } = battle.combatant('fighter')
    round(battle, { fighter: move('thunderwave', 'foe') })
    expect(battle.combatant('fighter').hp).toBe(maxHp - Math.floor(maxHp / LIMITLESS_STRUGGLE_SHARE))
  })

  it('costs nothing for a move that has PP left', () => {
    const battle = fight(['limitlessstruggle'])
    const { maxHp } = battle.combatant('fighter')
    expect(featureEvents(round(battle, { fighter: move('splash') }))).toEqual([])
    expect(battle.combatant('fighter').hp).toBe(maxHp)
  })

  it('still uses the move when it has fewer HP than the cost, and falls to 0 HP', () => {
    const battle = fight(['limitlessstruggle'], { hp: 5 })
    const foeBefore = battle.combatant('foe').hp
    const result = round(battle, { fighter: move('tackle', 'foe') })
    expect(battle.combatant('foe').hp).toBeLessThan(foeBefore)
    expect(battle.combatant('fighter')).toMatchObject({ hp: 0, downed: true })
    expect(featureEvents(result)).toEqual([{ type: 'feature', id: 'fighter', feature: 'limitlessstruggle', amount: 5 }])
  })

  it('leaves it its moves when none has PP left, where another Pokémon has only Struggle', () => {
    const none = { tackle: 0, thunderwave: 0, splash: 0 }
    expect(fight([], { pp: none }).request('fighter').moves.map((option) => option.id)).toEqual(['struggle'])
    const options = fight(['limitlessstruggle'], { pp: none }).request('fighter').moves
    expect(options.map((option) => [option.id, option.disabled])).toEqual([
      ['tackle', false],
      ['thunderwave', false],
      ['splash', false],
    ])
  })

  it('does not lift what else holds a move back: a status move with no PP stays held back under Taunt', () => {
    const battle = start(
      [player('fighter', 'Snorlax', ['tackle', 'growl'], { features: ['limitlessstruggle'], pp: { tackle: 0, growl: 0 } })],
      [enemy('foe', 'Machamp', ['taunt'], { ability: 'No Guard', level: 100 })],
    )
    round(battle, { foe: move('taunt', 'fighter') })
    const options = battle.request('fighter').moves
    expect(options.find((option) => option.id === 'growl')?.disabled).toBe(true)
    expect(options.find((option) => option.id === 'tackle')?.disabled).toBe(false)
  })
})
