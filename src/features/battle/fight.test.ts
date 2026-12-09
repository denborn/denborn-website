import { describe, expect, it } from 'vitest'
import { BattleRuleError, type CombatantSetup, type DenbornBattle } from '../../battle/denborn-battle'
import { enemy, player, start } from '../../battle/test-kit'
import type { BagEffect } from '../../game-rules/bag-effects'
import type { ItemStack } from '../../shared/schema/common'
import type { Enemy } from '../../shared/schema/encounter'
import { type Author, type Choice, type FightCommand, type FightContext, type FightEngine, type FightStep, fightStep, isReady, openFight, partyView, tableView } from './fight'

// Made up for the tests: real items get their effects from the data pack.
const EFFECTS: Record<string, BagEffect> = { medicine: { heal: 20 }, phoenix: { revive: 'half' }, flute: { heal: 20 } }

interface TableOptions {
  timerSeconds?: number
  bags?: Record<string, ItemStack[]>
  enemyBag?: ItemStack[]
  sheets?: Enemy[]
  /** Stands in for the engine, to see what the table does when the engine refuses. */
  wrap?: (engine: DenbornBattle) => FightEngine
}

/** A fight being played: the real engine, the table around it, and a clock the test moves. */
function table(players: CombatantSetup[], enemies: CombatantSetup[], options: TableOptions = {}) {
  const battle = start(players, enemies)
  const engine = options.wrap ? options.wrap(battle) : battle
  const absent = new Set<string>()
  let now = 0
  const context = (): FightContext => ({ engine, bagEffect: (item) => EFFECTS[item], isReusable: (item) => item === 'flute', absent, now })
  let fight = openFight(
    { encounter: { id: 'encounter-0001', name: 'Test' }, enemies: options.sheets ?? [], bags: options.bags ?? {}, enemyBag: options.enemyBag ?? [], timerSeconds: options.timerSeconds, opening: battle.opening },
    context(),
  )
  const say = (author: Author, command: FightCommand): FightStep => {
    const step = fightStep(fight, author, command, context())
    fight = step.fight
    return step
  }
  return {
    battle,
    absent,
    say,
    /** A player locks for their own Pokémon. */
    locks: (who: string, choice: Choice) => say({ player: who }, { do: 'lock', who, choice }),
    /** The game master locks for an enemy. */
    gmLocks: (who: string, choice: Choice) => say('gm', { do: 'lock', who, choice }),
    /** Moves the clock to `seconds` and lets the table see it. */
    at: (seconds: number) => {
      now = seconds * 1000
      return say('gm', { do: 'clock' })
    },
    fight: () => fight,
    ready: () => isReady(fight, context()),
    view: () => tableView(fight, context()),
    party: () => partyView(fight, context()),
    slot: (id: string) => battle.combatant(id).position,
  }
}

const tackle = (target: string): Choice => ({ do: 'move', move: 'tackle', target })
const splash: Choice = { do: 'move', move: 'splash' }
const wait: Choice = { do: 'wait' }

/** One player's Pokémon against one enemy. */
const duel = (options?: TableOptions) => table([player('ann', 'Machamp', ['tackle'])], [enemy('foe', 'Chansey', ['tackle'])], options)
/** Two players' Pokémon against one enemy. Speeds: ann > foe > bob. */
const pair = (options?: TableOptions) =>
  table([player('ann', 'Machamp', ['tackle']), player('bob', 'Snorlax', ['tackle'])], [enemy('foe', 'Chansey', ['tackle'])], options)

describe('locking a round', () => {
  it('plays the round when the last Pokémon locks, and not before', () => {
    const game = duel()
    const first = game.locks('ann', tackle('foe'))
    expect(first.played).toBeUndefined()
    expect(game.fight().round).toBe(1)
    expect(game.ready()).toBe(false)

    const last = game.gmLocks('foe', tackle('ann'))
    expect(last.played).toMatchObject({ round: 1 })
    expect(game.fight()).toMatchObject({ round: 2, locked: {}, last: { round: 1 } })
    expect(game.battle.combatant('foe').hp).toBeLessThan(game.battle.combatant('foe').maxHp)
  })

  it('keeps the weather each round began under, which the line that ends a weather does not name', () => {
    const game = table([player('ann', 'Machamp', ['raindance'])], [enemy('foe', 'Chansey', ['tackle'])])
    game.locks('ann', { do: 'move', move: 'raindance' })
    expect(game.gmLocks('foe', splash).played?.weather).toBeUndefined()
    game.locks('ann', splash)
    expect(game.gmLocks('foe', splash).played?.weather).toBe('raindance')
  })

  it('lets a locked action be taken back and changed until then', () => {
    const game = pair()
    game.locks('ann', tackle('foe'))
    expect(game.say({ player: 'ann' }, { do: 'unlock', who: 'ann' }).refused).toBeUndefined()
    expect(game.fight().locked).toEqual({})
    expect(game.say({ player: 'ann' }, { do: 'unlock', who: 'ann' }).refused).toBe('not-locked')

    game.locks('ann', tackle('foe'))
    game.locks('ann', wait)
    expect(game.fight().locked.ann).toMatchObject({ choice: wait, by: 'self' })
  })

  it('takes a command only from who may give it', () => {
    const game = pair()
    // A player speaks for their own Pokémon, never for a teammate's or an enemy's.
    expect(game.say({ player: 'ann' }, { do: 'lock', who: 'bob', choice: splash }).refused).toBe('not-yours')
    expect(game.say({ player: 'ann' }, { do: 'lock', who: 'foe', choice: splash }).refused).toBe('not-yours')
    // The game master speaks for the enemies, not for a player who is there.
    expect(game.say('gm', { do: 'lock', who: 'ann', choice: splash }).refused).toBe('not-yours')
    expect(game.say({ player: 'ann' }, { do: 'play' }).refused).toBe('not-yours')
    expect(game.say('gm', { do: 'lock', who: 'nobody', choice: splash }).refused).toBe('unknown-combatant')
    expect(game.fight().locked).toEqual({})
  })

  it('refuses a lock for the engine\'s own reason, and keeps what was locked before', () => {
    const game = duel()
    game.locks('ann', splash)
    expect(game.locks('ann', { do: 'move', move: 'tackle' }).refused).toBe('target-required')
    expect(game.locks('ann', { do: 'move', move: 'surf' }).refused).toBe('unknown-move')
    expect(game.fight().locked.ann?.choice).toEqual(splash)
  })

  it('does not wait for a Pokémon locked into a move: it has no choice', () => {
    const game = table([player('ann', 'Machamp', ['tackle'])], [enemy('foe', 'Snorlax', ['outrage'])])
    game.locks('ann', splash)
    game.gmLocks('foe', { do: 'move', move: 'outrage' })
    expect(game.view().requests.foe?.forced).toBe('outrage')
    expect(game.gmLocks('foe', wait).refused).toBe('locked')
    expect(game.locks('ann', splash).played).toMatchObject({ round: 2 })
  })

  it('waits for the game master to play a round in which nobody has a choice', () => {
    const game = table([player('ann', 'Machamp', ['outrage'])], [enemy('foe', 'Snorlax', ['outrage'])])
    game.locks('ann', { do: 'move', move: 'outrage' })
    expect(game.gmLocks('foe', { do: 'move', move: 'outrage' }).played).toMatchObject({ round: 1 })
    // Both are locked into Outrage: the round is ready, and is not played by itself.
    expect(game.ready()).toBe(true)
    expect(game.fight().round).toBe(2)
    expect(game.say('gm', { do: 'play' }).played).toMatchObject({ round: 2 })
  })

  it('does not play a round that is not ready', () => {
    const game = duel()
    expect(game.say('gm', { do: 'play' }).refused).toBe('not-ready')
  })

  it('lets a Pokémon wait (decision 137)', () => {
    const game = duel()
    game.locks('ann', wait)
    const round = game.gmLocks('foe', splash).played
    expect(round?.events).toContainEqual({ type: 'wait', id: 'ann' })
  })

  it('gives the round back to the Pokémon the engine names when it refuses the round', () => {
    const refusing = (engine: DenbornBattle): FightEngine => ({
      get round() { return engine.round },
      get ended() { return engine.ended },
      get outcome() { return engine.outcome },
      combatants: () => engine.combatants(),
      field: () => engine.field(),
      request: (id) => engine.request(id),
      checkAction: (id, action, extras) => { engine.checkAction(id, action, extras) },
      turnOrder: (locked) => engine.turnOrder(locked),
      run: (id, position) => { engine.run(id, position) },
      exchangeSpeed: (first, second) => { engine.exchangeSpeed(first, second) },
      whoIs: (identity) => engine.whoIs(identity),
      resolveRound: () => { throw new BattleRuleError('engine-refused', 'Refused for the test', 'ann') },
    })
    const game = duel({ wrap: refusing })
    game.locks('ann', splash)
    const step = game.gmLocks('foe', splash)
    expect(step).toMatchObject({ refused: 'engine-refused', fight: { takenBack: ['ann'] } })
    expect(step.played).toBeUndefined()
    expect(Object.keys(game.fight().locked)).toEqual(['foe'])
    expect(game.fight().round).toBe(1)
  })
})

describe('a player who is away (decision 16)', () => {
  it('may be given Struggle, or an action of the game master\'s choice', () => {
    const game = pair()
    // Struggle is nobody's to choose while the player is there.
    expect(game.locks('ann', { do: 'struggle' }).refused).toBe('not-yours')
    expect(game.say('gm', { do: 'lock', who: 'ann', choice: { do: 'struggle' } }).refused).toBe('not-yours')
    expect(game.gmLocks('foe', { do: 'struggle' }).refused).toBe('not-yours')

    game.absent.add('ann')
    expect(game.say('gm', { do: 'lock', who: 'ann', choice: { do: 'struggle' } }).refused).toBeUndefined()
    expect(game.fight().locked.ann).toMatchObject({ choice: { do: 'struggle' }, by: 'gm' })
    expect(game.say('gm', { do: 'lock', who: 'ann', choice: tackle('foe') }).refused).toBeUndefined()
    expect(game.fight().locked.ann).toMatchObject({ choice: tackle('foe'), by: 'gm' })

    // Back at the table, the player may change what was chosen for them.
    game.absent.delete('ann')
    expect(game.locks('ann', wait).refused).toBeUndefined()
    expect(game.fight().locked.ann).toMatchObject({ choice: wait, by: 'self' })
  })
})

describe('the Bag', () => {
  const hurt = () => [player('ann', 'Machamp', ['tackle'], { hp: 50 })]
  const medicine = (target: string): Choice => ({ do: 'bag', item: 'medicine', target })

  it('loses an item only when it was used', () => {
    const game = table(hurt(), [enemy('foe', 'Chansey', ['tackle'])], { bags: { ann: [{ item: 'medicine', quantity: 2 }] } })
    game.locks('ann', medicine('ann'))
    game.gmLocks('foe', splash)
    expect(game.battle.combatant('ann').hp).toBe(70)
    expect(game.fight().bags.ann).toEqual([{ item: 'medicine', quantity: 1 }])

    // On a Pokémon with nothing to heal the item cannot be used: the turn is taken, the item stays.
    game.locks('ann', medicine('foe'))
    expect(game.gmLocks('foe', splash).played?.events).toContainEqual({ type: 'bag', user: 'ann', item: 'medicine', target: 'foe', outcome: 'failed' })
    expect(game.fight().bags.ann).toEqual([{ item: 'medicine', quantity: 1 }])

    game.locks('ann', medicine('ann'))
    game.gmLocks('foe', splash)
    expect(game.fight().bags.ann).toEqual([])
    expect(game.locks('ann', medicine('ann')).refused).toBe('no-item')
  })

  it('keeps an item that using does not use up', () => {
    const game = table(hurt(), [enemy('foe', 'Chansey', ['tackle'])], { bags: { ann: [{ item: 'flute', quantity: 1 }] } })
    game.locks('ann', { do: 'bag', item: 'flute', target: 'ann' })
    game.gmLocks('foe', splash)
    expect(game.battle.combatant('ann').hp).toBe(70)
    expect(game.fight().bags.ann).toEqual([{ item: 'flute', quantity: 1 }])
  })

  it('refuses an item the Pokémon\'s side does not have, or that does nothing from a Bag', () => {
    const game = table(hurt(), [enemy('foe', 'Chansey', ['tackle'])], { bags: { ann: [{ item: 'rope', quantity: 1 }] }, enemyBag: [{ item: 'medicine', quantity: 1 }] })
    // The enemies' Bag is not the players'.
    expect(game.locks('ann', medicine('ann')).refused).toBe('no-item')
    expect(game.locks('ann', { do: 'bag', item: 'rope', target: 'ann' }).refused).toBe('no-item')
  })

  it('is shared by the enemies: an item one of them has locked is not there for the next', () => {
    const game = table(hurt(), [enemy('one', 'Chansey', ['tackle']), enemy('two', 'Snorlax', ['tackle'])], { enemyBag: [{ item: 'medicine', quantity: 1 }] })
    expect(game.gmLocks('one', medicine('one')).refused).toBeUndefined()
    expect(game.gmLocks('two', medicine('two')).refused).toBe('no-item')
    // The one who holds it may aim it elsewhere.
    expect(game.gmLocks('one', medicine('two')).refused).toBeUndefined()
  })

  describe('of a fallen teammate (decision 175)', () => {
    /** Bob carries the revival item and goes down on the first round. Speeds: cat > ann > foe > bob. */
    const carrierDown = () => {
      const game = table(
        [player('ann', 'Machamp', ['tackle']), player('bob', 'Snorlax', ['tackle'], { hp: 1 }), player('cat', 'Jolteon', ['tackle'])],
        [enemy('foe', 'Chansey', ['tackle'])],
        { bags: { ann: [{ item: 'medicine', quantity: 1 }], bob: [{ item: 'phoenix', quantity: 1 }, { item: 'medicine', quantity: 1 }] } },
      )
      const fromBob = (target: string): Choice => ({ do: 'bag', item: 'phoenix', target, from: 'bob' })
      return { game, fromBob }
    }
    const firstRound = (game: ReturnType<typeof carrierDown>['game']) => {
      game.locks('ann', splash)
      game.locks('bob', splash)
      game.locks('cat', splash)
      game.gmLocks('foe', tackle('bob'))
    }

    it('stays closed while its owner stands', () => {
      const { game, fromBob } = carrierDown()
      expect(game.locks('ann', fromBob('ann')).refused).toBe('bag-closed')
      // Nobody opens their own Bag as another's, and the enemies' Bag is no teammate's.
      expect(game.locks('ann', { do: 'bag', item: 'medicine', target: 'ann', from: 'ann' }).refused).toBe('bag-closed')
      expect(game.locks('ann', { do: 'bag', item: 'medicine', target: 'ann', from: 'foe' }).refused).toBe('bag-closed')
      expect(game.gmLocks('foe', { do: 'bag', item: 'medicine', target: 'foe', from: 'ann' }).refused).toBe('bag-closed')
    })

    it('opens once its owner is down: the item used leaves that Bag, and revives its owner', () => {
      const { game, fromBob } = carrierDown()
      firstRound(game)
      expect(game.battle.combatant('bob').downed).toBe(true)

      expect(game.locks('ann', fromBob('bob')).refused).toBeUndefined()
      game.locks('cat', splash)
      game.gmLocks('foe', splash)
      expect(game.battle.combatant('bob')).toMatchObject({ downed: false, hp: Math.floor(game.battle.combatant('bob').maxHp / 2) })
      expect(game.fight().bags.bob).toEqual([{ item: 'medicine', quantity: 1 }])
      expect(game.fight().bags.ann).toEqual([{ item: 'medicine', quantity: 1 }])
      // Back on its feet, its Bag is its own again.
      expect(game.locks('ann', { do: 'bag', item: 'medicine', target: 'ann', from: 'bob' }).refused).toBe('bag-closed')
    })

    it('has each item once: what one teammate has locked from it is not there for the next', () => {
      const { game, fromBob } = carrierDown()
      firstRound(game)
      expect(game.locks('ann', fromBob('bob')).refused).toBeUndefined()
      expect(game.locks('cat', fromBob('bob')).refused).toBe('no-item')
      // What is not in that Bag is not there either, whoever else has it.
      expect(game.locks('cat', { do: 'bag', item: 'rope', target: 'cat', from: 'bob' }).refused).toBe('no-item')
      // Ann's own medicine and the one in Bob's Bag are two Bags' items: each may be locked.
      expect(game.locks('ann', { do: 'bag', item: 'medicine', target: 'ann' }).refused).toBeUndefined()
      expect(game.locks('cat', { do: 'bag', item: 'medicine', target: 'cat', from: 'bob' }).refused).toBeUndefined()
      // It opens to the party, not to the enemies, and an enemy that is down has no Bag of its own to open.
      expect(game.gmLocks('foe', { do: 'bag', item: 'phoenix', target: 'foe', from: 'bob' }).refused).toBe('bag-closed')
    })

    it('is a teammate\'s: a fallen enemy has none to open', () => {
      const game = table([player('ann', 'Machamp', ['tackle'])], [enemy('mob', 'Rattata', ['tackle'], { hp: 1 }), enemy('foe', 'Chansey', ['tackle'])], { bags: { mob: [{ item: 'medicine', quantity: 1 }] } })
      game.locks('ann', tackle('mob'))
      game.gmLocks('mob', splash)
      game.gmLocks('foe', splash)
      expect(game.battle.combatant('mob').dead).toBe(true)
      expect(game.locks('ann', { do: 'bag', item: 'medicine', target: 'ann', from: 'mob' }).refused).toBe('bag-closed')
    })

    it('stays open when its owner is dead, and a revival item brings the dead back (decision 171)', () => {
      const { game, fromBob } = carrierDown()
      firstRound(game)
      // Left down, Bob loses a stack a round and dies.
      for (let turn = 0; turn < 3; turn++) {
        game.locks('ann', splash)
        game.locks('cat', splash)
        game.gmLocks('foe', splash)
      }
      expect(game.battle.combatant('bob').dead).toBe(true)
      expect(game.locks('ann', { do: 'bag', item: 'medicine', target: 'bob', from: 'bob' }).refused).toBe('bad-target')
      expect(game.locks('ann', fromBob('bob')).refused).toBeUndefined()
      game.locks('cat', splash)
      const revival = game.gmLocks('foe', splash)
      expect(revival.played?.events).toContainEqual({ type: 'bag', user: 'ann', item: 'phoenix', target: 'bob', outcome: 'used' })
      expect(game.battle.combatant('bob')).toMatchObject({ dead: false, downed: false })
      expect(game.fight().bags.bob).toEqual([{ item: 'medicine', quantity: 1 }])
    })
  })

  it('takes what an enemy used from the enemies\' Bag, and nothing from the players\'', () => {
    const game = table(hurt(), [enemy('foe', 'Chansey', ['tackle'], { hp: 50 })], { bags: { ann: [{ item: 'medicine', quantity: 1 }] }, enemyBag: [{ item: 'medicine', quantity: 2 }] })
    game.locks('ann', splash)
    game.gmLocks('foe', medicine('foe'))
    expect(game.fight().enemyBag).toEqual([{ item: 'medicine', quantity: 1 }])
    expect(game.fight().bags.ann).toEqual([{ item: 'medicine', quantity: 1 }])
  })
})

describe('Run: trading places', () => {
  it('asks a living ally first, and happens when that ally agrees', () => {
    const game = pair()
    expect(game.say({ player: 'ann' }, { do: 'run', who: 'ann', with: 'bob' }).refused).toBeUndefined()
    expect(game.fight().asks).toEqual([{ kind: 'run', from: 'ann', to: 'bob' }])
    expect([game.slot('ann'), game.slot('bob')]).toEqual([0, 1])

    // Only the one who was asked answers.
    expect(game.say({ player: 'ann' }, { do: 'answer', who: 'bob', kind: 'run', from: 'ann', accept: true }).refused).toBe('not-yours')
    expect(game.say({ player: 'bob' }, { do: 'answer', who: 'bob', kind: 'run', from: 'ann', accept: true }).refused).toBeUndefined()
    expect([game.slot('ann'), game.slot('bob')]).toEqual([1, 0])
    expect(game.fight().asks).toEqual([])
    expect(game.say({ player: 'bob' }, { do: 'answer', who: 'bob', kind: 'run', from: 'ann', accept: true }).refused).toBe('no-such-ask')
  })

  it('does not happen when the ally says no, or when the ask is taken back', () => {
    const game = pair()
    game.say({ player: 'ann' }, { do: 'run', who: 'ann', with: 'bob' })
    game.say({ player: 'bob' }, { do: 'answer', who: 'bob', kind: 'run', from: 'ann', accept: false })
    expect(game.fight().asks).toEqual([])

    game.say({ player: 'ann' }, { do: 'run', who: 'ann', with: 'bob' })
    game.say({ player: 'ann' }, { do: 'withdraw', who: 'ann', kind: 'run' })
    expect(game.fight().asks).toEqual([])
    expect([game.slot('ann'), game.slot('bob')]).toEqual([0, 1])
  })

  it('is for a Pokémon that has not locked, with an ally of its own line', () => {
    const game = pair()
    game.locks('ann', splash)
    expect(game.say({ player: 'ann' }, { do: 'run', who: 'ann', with: 'bob' }).refused).toBe('locked-first')
    expect(game.say({ player: 'ann' }, { do: 'switch', who: 'ann', with: 'bob' }).refused).toBe('locked-first')
    expect(game.say({ player: 'bob' }, { do: 'run', who: 'bob', with: 'foe' }).refused).toBe('not-allies')
  })

  it('takes back a locked action whose target the swap put out of reach', () => {
    // Four against one: only the two in the middle reach the lone enemy.
    const game = table(
      [player('ann', 'Machamp', ['tackle']), player('bob', 'Snorlax', ['tackle']), player('cat', 'Jolteon', ['tackle']), player('dan', 'Pikachu', ['tackle'])],
      [enemy('foe', 'Chansey', ['tackle'])],
    )
    expect(game.locks('ann', tackle('foe')).refused).toBe('bad-target')
    game.locks('bob', tackle('foe'))
    game.locks('cat', tackle('foe'))

    game.say({ player: 'ann' }, { do: 'run', who: 'ann', with: 'bob' })
    // The ask is Bob's to answer, not a third player's.
    expect(game.say({ player: 'cat' }, { do: 'answer', who: 'cat', kind: 'run', from: 'ann', accept: true }).refused).toBe('no-such-ask')
    const step = game.say({ player: 'bob' }, { do: 'answer', who: 'bob', kind: 'run', from: 'ann', accept: true })
    // Bob now stands at the end of the line; Cat did not move.
    expect(step.fight.takenBack).toEqual(['bob'])
    expect(Object.keys(game.fight().locked)).toEqual(['cat'])
    expect(game.locks('ann', tackle('foe')).refused).toBeUndefined()
    // Told until Bob locks again, or the round is played.
    expect(game.party().takenBack).toEqual(['bob'])
    game.locks('bob', splash)
    expect(game.fight().takenBack).toEqual([])
  })

  it('is refused to Tatsugiri inside a Dondozo, to that Dondozo, and to whoever would move either (decision 415)', () => {
    const game = table(
      [player('zo', 'Dondozo', ['tackle'], { ability: 'Unaware' }), player('tat', 'Tatsugiri', ['tackle'], { ability: 'Commander' }), player('bob', 'Snorlax', ['tackle'])],
      [enemy('foe', 'Jolteon', ['tackle'])],
    )
    expect(game.say({ player: 'tat' }, { do: 'run', who: 'tat', with: 'bob' }).refused).toBe('commanding')
    expect(game.say({ player: 'zo' }, { do: 'run', who: 'zo', with: 'bob' }).refused).toBe('commanding')
    expect(game.say({ player: 'bob' }, { do: 'run', who: 'bob', with: 'tat' }).refused).toBe('commanding')
  })

  it('needs nobody\'s leave for a dead ally\'s slot, is refused with a downed ally, and is not for a downed Pokémon', () => {
    // Ann goes down in round 1 and loses her last Agony stack in round 3.
    const game = table(
      [player('ann', 'Machamp', ['tackle'], { hp: 1 }), player('bob', 'Snorlax', ['tackle'])],
      [enemy('foe', 'Jolteon', ['tackle'])],
    )
    game.locks('ann', splash)
    game.locks('bob', splash)
    game.gmLocks('foe', tackle('ann'))
    expect(game.battle.combatant('ann').downed).toBe(true)
    expect(game.say({ player: 'bob' }, { do: 'run', who: 'bob', with: 'ann' }).refused).toBe('downed-ally')
    expect(game.say({ player: 'ann' }, { do: 'run', who: 'ann', with: 'bob' }).refused).toBe('cannot-run')
    expect(game.say({ player: 'bob' }, { do: 'switch', who: 'bob', with: 'ann' }).refused).toBe('cannot-switch')

    for (let round = 2; round <= 3 && !game.battle.combatant('ann').dead; round++) {
      game.locks('bob', splash)
      game.gmLocks('foe', tackle('ann'))
    }
    expect(game.battle.combatant('ann').dead).toBe(true)
    expect(game.say({ player: 'bob' }, { do: 'run', who: 'bob', with: 'ann' }).refused).toBeUndefined()
    expect(game.fight().asks).toEqual([])
    expect([game.slot('ann'), game.slot('bob')]).toEqual([1, 0])
  })

  it('is the game master\'s alone for the enemies: no ask, for places as for Speed (decision 138)', () => {
    // Speeds: quick > slow.
    const game = table([player('ann', 'Machamp', ['tackle'])], [enemy('quick', 'Jolteon', ['tackle']), enemy('slow', 'Snorlax', ['tackle'])])
    expect(game.say('gm', { do: 'run', who: 'quick', with: 'slow' }).refused).toBeUndefined()
    expect([game.slot('quick'), game.slot('slow')]).toEqual([1, 0])
    expect(game.view().order).toEqual(['quick', 'ann', 'slow'])
    expect(game.say('gm', { do: 'switch', who: 'quick', with: 'slow' }).refused).toBeUndefined()
    expect(game.view().order).toEqual(['slow', 'ann', 'quick'])
    expect(game.fight().asks).toEqual([])
  })
})

describe('Switch: exchanging Speed for the round', () => {
  it('happens once the ally agrees, and shows in the order', () => {
    const game = pair()
    expect(game.party().order).toEqual(['ann', 'bob'])
    game.say({ player: 'bob' }, { do: 'switch', who: 'bob', with: 'ann' })
    expect(game.party().order).toEqual(['ann', 'bob'])
    game.say({ player: 'ann' }, { do: 'answer', who: 'ann', kind: 'switch', from: 'bob', accept: true })
    expect(game.party().order).toEqual(['bob', 'ann'])

    // For this round only.
    game.locks('ann', splash)
    game.locks('bob', splash)
    game.gmLocks('foe', splash)
    expect(game.party().order).toEqual(['ann', 'bob'])
  })
})

describe('the timer (decisions 14 and 15)', () => {
  it('gives Struggle to a player\'s Pokémon that has not chosen, closes the players\' choices, and waits for the enemies', () => {
    const game = pair({ timerSeconds: 60 })
    game.locks('ann', splash)
    game.say({ player: 'bob' }, { do: 'run', who: 'bob', with: 'ann' })
    expect(game.at(59).fight.locked.bob).toBeUndefined()

    const step = game.at(60)
    expect(step.played).toBeUndefined()
    expect(game.fight().locked.bob).toEqual({ choice: { do: 'struggle' }, extra: [], by: 'timer' })
    expect(game.fight().locked.ann).toMatchObject({ choice: splash })
    expect(game.fight().asks).toEqual([])
    // Players choose no more this round.
    expect(game.say({ player: 'ann' }, { do: 'unlock', who: 'ann' }).refused).toBe('closed')
    expect(game.locks('bob', splash).refused).toBe('closed')

    // The round is played once the game master has locked every enemy.
    expect(game.gmLocks('foe', splash).played).toMatchObject({ round: 1 })
    expect(game.battle.combatant('foe').hp).toBeLessThan(game.battle.combatant('foe').maxHp)
  })

  it('leaves a player with Struggle when their target goes out of reach after time is up', () => {
    // One against four: only the two enemies in the middle are in reach.
    const game = table(
      [player('ann', 'Machamp', ['tackle'])],
      [enemy('edge', 'Chansey', ['tackle']), enemy('near', 'Snorlax', ['tackle']), enemy('mid', 'Jolteon', ['tackle']), enemy('far', 'Pikachu', ['tackle'])],
      { timerSeconds: 60 },
    )
    game.locks('ann', tackle('near'))
    game.at(60)
    // The game master moves the target to the end of its line: the player cannot choose again.
    const step = game.say('gm', { do: 'run', who: 'near', with: 'edge' })
    expect(step.fight.takenBack).toEqual(['ann'])
    expect(game.fight().locked.ann).toEqual({ choice: { do: 'struggle' }, extra: [], by: 'timer' })
  })

  it('plays the round at once when it runs out with every enemy locked', () => {
    const game = pair({ timerSeconds: 60 })
    game.gmLocks('foe', splash)
    expect(game.at(60).played).toMatchObject({ round: 1 })
  })

  it('counts anew each round', () => {
    const game = duel({ timerSeconds: 60 })
    game.at(50)
    game.locks('ann', splash)
    game.gmLocks('foe', splash)
    expect(game.view().timer).toMatchObject({ running: true, left: 60_000, expired: false })
    expect(game.at(109).fight.timer.expired).toBe(false)
    expect(game.at(110).fight.timer.expired).toBe(true)
  })

  it('stops while the game master holds it, and picks up with what was left', () => {
    const game = duel({ timerSeconds: 60 })
    game.at(10)
    game.say('gm', { do: 'pause' })
    expect(game.at(500).fight.timer).toMatchObject({ expired: false, paused: true })
    expect(game.view().timer).toMatchObject({ running: false, left: 50_000 })

    game.say('gm', { do: 'resume' })
    expect(game.at(549).fight.timer.expired).toBe(false)
    expect(game.at(550).fight.timer.expired).toBe(true)
  })

  it('is held while a player who still has to choose is away, until they are back or chosen for', () => {
    const game = pair({ timerSeconds: 60 })
    game.at(10)
    game.absent.add('bob')
    game.at(10)
    expect(game.at(300).fight.timer.expired).toBe(false)

    // The game master chooses for the absent player: nobody away is waited for any more.
    game.say('gm', { do: 'lock', who: 'bob', choice: { do: 'struggle' } })
    expect(game.at(349).fight.timer.expired).toBe(false)
    const step = game.at(350)
    expect(step.fight.timer.expired).toBe(true)
    expect(step.fight.locked.ann).toMatchObject({ by: 'timer' })
  })

  it('runs for the length the game master sets, from then on, or not at all', () => {
    const game = duel()
    expect(game.at(100_000).fight.timer.expired).toBe(false)
    game.say('gm', { do: 'timer', seconds: 30 })
    expect(game.view().timer).toMatchObject({ seconds: 30, running: true, left: 30_000 })
    game.say('gm', { do: 'timer', seconds: undefined })
    expect(game.at(200_000).fight.timer.expired).toBe(false)
    expect(game.say({ player: 'ann' }, { do: 'timer', seconds: 5 }).refused).toBe('not-yours')
  })
})

describe('what each side is shown', () => {
  it('shows players both lines in full, and of the choices only their own party\'s', () => {
    const game = table(
      [player('ann', 'Machamp', ['tackle']), player('bob', 'Snorlax', ['tackle'])],
      [enemy('foe', 'Chansey', ['tackle'])],
      { bags: { ann: [{ item: 'medicine', quantity: 1 }], bob: [] }, enemyBag: [{ item: 'medicine', quantity: 3 }], sheets: [{ id: 'foe', species: 'chansey', rank: 'boss' } as Enemy] },
    )
    game.locks('ann', tackle('foe'))
    game.gmLocks('foe', tackle('ann'))
    game.say({ player: 'bob' }, { do: 'switch', who: 'bob', with: 'ann' })

    const seen = game.party()
    expect(seen.combatants.map((combatant) => combatant.id)).toEqual(['ann', 'bob', 'foe'])
    expect(Object.keys(seen.locked)).toEqual(['ann'])
    expect(Object.keys(seen.requests)).toEqual(['ann', 'bob'])
    expect(seen.order).toEqual(['ann', 'bob'])
    expect(seen.asks).toEqual([{ kind: 'switch', from: 'bob', to: 'ann' }])
    expect(seen).not.toHaveProperty('enemyBag')
    expect(seen).not.toHaveProperty('classes')
    // Their sheets, without the game master's label (decision 133).
    expect(seen.enemies).toEqual([{ id: 'foe', species: 'chansey' }])
    expect(JSON.stringify(seen)).not.toContain('"foe":{"choice"')

    // The game master is shown everything.
    const all = game.view()
    expect(Object.keys(all.locked)).toEqual(['ann', 'foe'])
    expect(all.order).toEqual(['ann', 'foe', 'bob'])
    expect(all.enemyBag).toEqual([{ item: 'medicine', quantity: 3 }])
    expect(all.ranks).toEqual({ foe: 'boss' })
    expect(all.ready).toBe(false)
  })
})

describe('the end of a fight', () => {
  it('is said as soon as the engine says it, and nothing more is taken', () => {
    const game = table([player('ann', 'Machamp', ['tackle'])], [enemy('foe', 'Chansey', ['tackle'], { hp: 1 })])
    game.locks('ann', tackle('foe'))
    const step = game.gmLocks('foe', splash)
    expect(step.fight.outcome).toBe('players')
    expect(game.locks('ann', splash).refused).toBe('over')
    expect(game.ready()).toBe(false)
    expect(game.view().timer.running).toBe(false)
  })
})

describe("a Lifekeeper's question in the middle of a round (decisions 632 and 663)", () => {
  /** A Lifekeeper beside an ally at 1 HP, against a fast foe whose Seismic Toss takes 100 HP: the ally falls before anyone of its side has acted. */
  const asked = (options: TableOptions = {}) => {
    const at = table(
      [player('keeper', 'Chansey', ['splash'], { features: ['sacrifice'], level: 100 }), player('ally', 'Snorlax', ['tackle'], { level: 100, hp: 1 })],
      [enemy('foe', 'Jolteon', ['seismictoss'], { level: 100 })],
      options,
    )
    at.locks('keeper', splash)
    at.locks('ally', tackle('foe'))
    const stopped = at.gmLocks('foe', { do: 'move', move: 'seismictoss', target: 'ally' })
    return { ...at, stopped }
  }
  const standing = (view: { combatants: { id: string; hp: number; downed: boolean }[] }, id: string) => view.combatants.find((combatant) => combatant.id === id)

  it('stops the round there: what led to it is told, everyone is shown as they stood, and the fight waits', () => {
    const at = asked({ timerSeconds: 60 })
    const cost = Math.floor(at.battle.combatant('keeper').maxHp / 2)

    expect(at.stopped.played).toMatchObject({ round: 1, part: 0 })
    expect(at.party().asking).toMatchObject({ holder: 'keeper', ally: 'ally', cause: 'downed', cost })
    // The ally is shown down, though the engine's fight stands as before the round until the answer.
    expect(standing(at.party(), 'ally')).toMatchObject({ hp: 0, downed: true })
    expect(at.battle.combatant('ally')).toMatchObject({ hp: 1, downed: false })
    // Nothing is chosen meanwhile, and no timer runs.
    expect(at.party().requests).toEqual({})
    expect(at.view().timer.running).toBe(false)
    expect(at.fight().round).toBe(1)
  })

  it('refuses everything but the answer while it waits', () => {
    const at = asked()
    expect(at.locks('keeper', wait).refused).toBe('asking')
    expect(at.say({ player: 'keeper' }, { do: 'unlock', who: 'keeper' }).refused).toBe('asking')
    expect(at.say('gm', { do: 'play' }).refused).toBe('asking')
    expect(at.say('gm', { do: 'pause' }).refused).toBe('asking')
  })

  it("is the Lifekeeper's player's to answer, or the game master's when that player is away", () => {
    const other = asked()
    expect(other.say({ player: 'ally' }, { do: 'sacrifice', who: 'keeper', accept: true }).refused).toBe('not-yours')
    expect(other.say('gm', { do: 'sacrifice', who: 'keeper', accept: true }).refused).toBe('not-yours')
    expect(other.say({ player: 'keeper' }, { do: 'sacrifice', who: 'ally', accept: true }).refused).toBe('no-such-ask')

    const away = asked()
    away.absent.add('keeper')
    expect(away.say('gm', { do: 'sacrifice', who: 'keeper', accept: true }).refused).toBeUndefined()
    expect(away.party().asking).toBeUndefined()
  })

  it('plays the round on once answered: its second part is told from the question, and the next round is chosen', () => {
    const at = asked()
    const cost = Math.floor(at.battle.combatant('keeper').maxHp / 2)
    const step = at.say({ player: 'keeper' }, { do: 'sacrifice', who: 'keeper', accept: true })

    expect(step.refused).toBeUndefined()
    expect(step.played).toMatchObject({ round: 1, part: 1 })
    // The second part starts where the first ended: the ally down.
    expect(step.played?.before.find((combatant) => combatant.id === 'ally')).toMatchObject({ hp: 0, downed: true })
    expect(step.played?.log.some((line) => line.includes('Seismic Toss'))).toBe(false)
    expect(at.party().asking).toBeUndefined()
    expect(at.fight().round).toBe(2)
    expect(at.fight().locked).toEqual({})
    expect(at.battle.combatant('ally')).toMatchObject({ downed: false, hp: Math.min(cost, at.battle.combatant('ally').maxHp) })
    expect(at.party().requests).toHaveProperty('keeper')
  })

  it('on NO, plays the round on with the ally down', () => {
    const at = asked()
    at.say({ player: 'keeper' }, { do: 'sacrifice', who: 'keeper', accept: false })
    expect(at.battle.combatant('ally')).toMatchObject({ downed: true, stacks: 3 })
    expect(at.fight().round).toBe(2)
  })

  it('refuses an answer when no question is asked', () => {
    const at = table([player('keeper', 'Chansey', ['splash'], { features: ['sacrifice'] })], [enemy('foe', 'Jolteon', ['splash'])])
    expect(at.say({ player: 'keeper' }, { do: 'sacrifice', who: 'keeper', accept: true }).refused).toBe('no-such-ask')
  })
})
