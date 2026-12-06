import { describe, expect, it } from 'vitest'
import { DenbornBattle } from './denborn-battle'
import { enemy, move, player, round, start } from './test-kit'

describe('an encounter’s weather (decisions 521 and 524)', () => {
  it('holds from the start, with no end of its own, and is no room', () => {
    const battle = start([player('one', 'Machamp', ['splash'])], [enemy('foe', 'Chansey', ['splash'])], { weather: 'raindance' })
    expect(battle.field().weather).toEqual({ id: 'raindance' })
    for (let i = 0; i < 6; i++) round(battle)
    expect(battle.field().weather).toEqual({ id: 'raindance' })
    expect(battle.field().rooms).toEqual([])
  })

  it('gives way to a move’s weather, and comes back when that one ends', () => {
    const battle = start([player('one', 'Machamp', ['sunnyday'])], [enemy('foe', 'Chansey', ['splash'])], { weather: 'sandstorm' })
    round(battle, { one: move('sunnyday') })
    expect(battle.field().weather?.id).toBe('sunnyday')
    for (let i = 0; i < 4; i++) round(battle)
    expect(battle.field().weather).toEqual({ id: 'sandstorm' })
  })

  it('is kept by a kept fight', () => {
    const battle = start([player('one', 'Machamp', ['sunnyday'])], [enemy('foe', 'Chansey', ['splash'])], { weather: 'raindance' })
    round(battle, { one: move('sunnyday') })
    const resumed = DenbornBattle.restore(battle.snapshot())
    for (let i = 0; i < 4; i++) round(resumed)
    expect(resumed.field().weather).toEqual({ id: 'raindance' })
  })

  it('refuses a weather an encounter cannot start under', () => {
    expect(() => start([player('one', 'Machamp', ['splash'])], [enemy('foe', 'Chansey', ['splash'])], { weather: 'hail' })).toThrow()
  })
})
