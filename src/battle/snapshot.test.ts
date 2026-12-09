import { Battle, toID } from '@pkmn/sim'
import { describe, expect, it } from 'vitest'
import { type BattleSnapshot, BattleRuleError, DenbornBattle } from './denborn-battle'
import { engineClassNames } from './engine/names'
import { newBattle, play } from './random-play'
import { bag, enemy, move, player, round, seedNumber, start, timeline } from './test-kit'
import { ADAPTER_VERSION } from './versions'

describe('saving and resuming a battle', () => {
  it('plays out exactly as if it had never been interrupted', () => {
    let rounds = 0
    let sawDowned = false
    for (let n = 1; n <= 24; n++) {
      const straight = play(seedNumber(n), n, false)
      const resumed = play(seedNumber(n), n, true)

      expect(resumed.log, `seed ${n}`).toEqual(straight.log)
      expect(resumed.final).toEqual(straight.final)
      expect(resumed.outcome).toBe(straight.outcome)
      rounds += straight.rounds
      sawDowned ||= straight.log.some((entry) => entry.startsWith('|denborn|downed|'))
    }
    // The sweep is only worth something if real fights happened.
    expect(rounds).toBeGreaterThan(24 * 5)
    expect(sawDowned).toBe(true)
  })

  it('keeps a Speed exchange made before the save', () => {
    const battle = start(
      [player('fast', 'Jolteon', ['tackle']), player('slow', 'Snorlax', ['tackle'])],
      [enemy('foe', 'Chansey', ['tackle'])],
    )
    battle.exchangeSpeed('fast', 'slow')
    const resumed = DenbornBattle.restore(battle.snapshot())

    const movers = timeline(resumed, round(resumed)).filter((step) => step.startsWith('move')).map((step) => step.split(' ')[1])
    expect(movers).toEqual(['slow', 'foe', 'fast'])
  })

  it('keeps what a downed Pokémon needs to be revived as it was', () => {
    const battle = start(
      [player('victim', 'Koffing', ['tackle'], { hp: 1 }), player('medic', 'Chansey', ['tackle'])],
      [enemy('brute', 'Jolteon', ['tackle', 'earthquake'])],
    )
    round(battle, { brute: move('tackle', 'victim') })

    const resumed = DenbornBattle.restore(JSON.parse(JSON.stringify(battle.snapshot())) as BattleSnapshot)
    expect(resumed.combatant('victim')).toMatchObject({ downed: true, stacks: 3 })

    round(resumed, { medic: bag('item', 'victim', { revive: 'full' }) })
    const quake = round(resumed, { brute: move('earthquake') })
    expect(quake.log.some((entry) => entry.startsWith('|-immune|') && entry.includes('Levitate'))).toBe(true)
  })

  it('only hands out the lines that came after the save', () => {
    const battle = newBattle('1,2,3,4')
    round(battle)
    const resumed = DenbornBattle.restore(battle.snapshot())
    expect(resumed.opening).toEqual({ log: [], events: [] })
  })

  it('refuses a save made by another engine or adapter version, or for another format', () => {
    const snapshot = newBattle('1,2,3,4').snapshot()
    const refused = (changed: Partial<BattleSnapshot>) => {
      try {
        DenbornBattle.restore({ ...snapshot, ...changed })
      } catch (error) {
        return error instanceof BattleRuleError ? error.code : String(error)
      }
      return 'accepted'
    }
    expect(refused({})).toBe('accepted')
    expect(refused({ engine: '0.0.1' })).toBe('snapshot-version')
    expect(refused({ adapter: ADAPTER_VERSION + 1 })).toBe('snapshot-version')
    expect(refused({ format: 'gen9doublescustomgame' })).toBe('snapshot-version')
  })

  it('refuses a save whose engine state names another format', () => {
    const snapshot = newBattle('1,2,3,4').snapshot()
    const state = { ...(snapshot.state as Record<string, unknown>), formatid: 'gen9doublescustomgame' }
    expect(() => DenbornBattle.restore({ ...snapshot, state })).toThrow(/instead of/)
  })
})

describe('a battle kept by a production build', () => {
  it('is read back as it was, though the build shortened the names of the engine\'s classes', () => {
    // What a build does to class names, done here by hand; the adapter gives them back when a battle is made.
    const probe = new Battle({ formatid: toID('gen9customgame') })
    for (const [constructor] of engineClassNames(probe)) Object.defineProperty(constructor, 'name', { value: 'e', configurable: true })

    const battle = start([player('one', 'Machamp', ['tackle'], { item: 'leftovers' })], [enemy('foe', 'Chansey', ['thunderwave'])])
    round(battle, { one: move('tackle', 'foe'), foe: move('thunderwave', 'one') })
    const kept = JSON.parse(JSON.stringify(battle.snapshot())) as BattleSnapshot
    const restored = DenbornBattle.restore(kept)
    expect(restored.combatants()).toEqual(battle.combatants())
    // And it plays on exactly like the one that was never kept.
    const actions = { one: move('tackle', 'foe'), foe: move('thunderwave', 'one') }
    expect(timeline(restored, round(restored, actions))).toEqual(timeline(battle, round(battle, actions)))
  })
})
