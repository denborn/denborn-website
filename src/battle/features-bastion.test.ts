/**
 * The Bastion's features, against the real engine (decisions 614 and 641 to 646).
 */
import { describe, expect, it } from 'vitest'
import { type FeatureId, LOOK_AT_ME_PLUS_SHARE, LOOK_AT_ME_SHARE, NATURAL_ADAPTATION_DIVISOR, PRIDE_AND_PENANCE_STAGES } from '../game-rules/class-features'
import type { DenbornBattle } from './denborn-battle'
import { enemy, eventsOf, hitsOn, move, player, round, seedNumber, start } from './test-kit'

const hpOf = (battle: DenbornBattle, id: string): number => battle.combatant(id).hp
const featureEvents = (result: ReturnType<typeof round>) => eventsOf(result, 'feature')

describe('Natural Adaptation', () => {
  /** A Normal-type Bastion of many HP against a foe with Fighting moves, which it is weak to; the same fight is played with and without the feature. */
  const fight = (features: FeatureId[]): DenbornBattle =>
    start([player('bastion', 'Blissey', ['splash'], { features, level: 100 })], [enemy('foe', 'Machop', ['brickbreak', 'doublekick', 'tackle', 'rockslide'], { level: 20 })])
  /** What the foe's move takes from the Bastion in a round. */
  const taken = (battle: DenbornBattle, used: string): number => {
    const before = hpOf(battle, 'bastion')
    round(battle, { foe: move(used, 'bastion') })
    return before - hpOf(battle, 'bastion')
  }

  it('halves the damage of a type once it has taken three super-effective hits of it in a row, and says which type', () => {
    const adapting = fight(['naturaladaptation'])
    const plain = fight([])
    for (const battle of [adapting, plain]) {
      round(battle, { foe: move('brickbreak', 'bastion') })
      round(battle, { foe: move('brickbreak', 'bastion') })
    }
    // The third hit is taken whole, and adapts it.
    const before = hpOf(adapting, 'bastion')
    const third = round(adapting, { foe: move('brickbreak', 'bastion') })
    expect(before - hpOf(adapting, 'bastion')).toBe(taken(plain, 'brickbreak'))
    expect(featureEvents(third)).toEqual([{ type: 'feature', id: 'bastion', feature: 'naturaladaptation', moveType: 'fighting' }])

    // From then on a Fighting move deals it half, rounded down; a move of another type deals what it deals.
    expect(taken(adapting, 'brickbreak')).toBe(Math.floor(taken(plain, 'brickbreak') / NATURAL_ADAPTATION_DIVISOR))
    expect(taken(adapting, 'tackle')).toBe(taken(plain, 'tackle'))
  })

  it('counts hits in a row: any other damaging hit between them starts the count again (decision 642)', () => {
    const battle = fight(['naturaladaptation'])
    const said: unknown[] = []
    for (const used of ['brickbreak', 'brickbreak', 'tackle', 'brickbreak', 'brickbreak']) said.push(...featureEvents(round(battle, { foe: move(used, 'bastion') })))
    expect(said).toEqual([])
    // The third in a row since the Tackle.
    expect(featureEvents(round(battle, { foe: move('brickbreak', 'bastion') }))).toHaveLength(1)
  })

  it('counts a move that hits several times once (decision 643)', () => {
    const battle = fight(['naturaladaptation'])
    // Double Kick hits twice: two uses are two hits of the row, not four.
    expect(featureEvents(round(battle, { foe: move('doublekick', 'bastion') }))).toEqual([])
    expect(featureEvents(round(battle, { foe: move('doublekick', 'bastion') }))).toEqual([])
    expect(featureEvents(round(battle, { foe: move('doublekick', 'bastion') }))).toHaveLength(1)
  })
})

describe('Pride and penance', () => {
  /** A Bastion that a foe's Seismic Toss takes 50 HP from, each time. */
  const fight = (features: FeatureId[], hp: number): DenbornBattle =>
    start([player('bastion', 'Snorlax', ['softboiled'], { features, hp })], [enemy('foe', 'Chansey', ['seismictoss'])])
  const stages = (battle: DenbornBattle) => {
    const { atk = 0, spa = 0, def = 0, spd = 0 } = battle.combatant('bastion').boosts
    return { atk, spa, def, spd }
  }
  const risen = { atk: PRIDE_AND_PENANCE_STAGES, spa: PRIDE_AND_PENANCE_STAGES, def: PRIDE_AND_PENANCE_STAGES, spd: PRIDE_AND_PENANCE_STAGES }
  const none = { atk: 0, spa: 0, def: 0, spd: 0 }

  it('raises its Attack, Sp. Atk, Defense and Sp. Def when its HP go from half or more to under half, and names itself', () => {
    const probe = fight([], 1)
    const half = Math.ceil(probe.combatant('bastion').maxHp / 2)
    const battle = fight(['prideandpenance'], half + 10)
    const result = round(battle, { foe: move('seismictoss', 'bastion') })

    expect(hpOf(battle, 'bastion')).toBeLessThan(half)
    expect(stages(battle)).toEqual(risen)
    expect(featureEvents(result)).toEqual([{ type: 'feature', id: 'bastion', feature: 'prideandpenance', named: true }])
  })

  it('does nothing while its HP stay at half or more', () => {
    const battle = fight(['prideandpenance'], 9999)
    round(battle, { foe: move('seismictoss', 'bastion') })
    expect(stages(battle)).toEqual(none)
  })

  it('does nothing for a Bastion that starts the fight under half (decision 643), until it has been back above it', () => {
    const probe = fight([], 1)
    const max = probe.combatant('bastion').maxHp
    const battle = fight(['prideandpenance'], Math.floor(max / 2) - 20)
    round(battle, { foe: move('seismictoss', 'bastion') })
    expect(stages(battle)).toEqual(none)

    // Healed above half, then brought under it: it has now crossed the half.
    round(battle, { bastion: move('softboiled') })
    expect(hpOf(battle, 'bastion') * 2).toBeGreaterThanOrEqual(max)
    while (hpOf(battle, 'bastion') * 2 >= max) round(battle, { foe: move('seismictoss', 'bastion') })
    expect(stages(battle)).toEqual(risen)
  })

  it('is once a fight', () => {
    const probe = fight([], 1)
    const max = probe.combatant('bastion').maxHp
    const battle = fight(['prideandpenance'], Math.ceil(max / 2) + 10)
    round(battle, { foe: move('seismictoss', 'bastion') })
    round(battle, { bastion: move('softboiled') })
    let said = 0
    while (hpOf(battle, 'bastion') * 2 >= max) said += featureEvents(round(battle, { foe: move('seismictoss', 'bastion') })).length
    expect(said).toBe(0)
    expect(stages(battle)).toEqual(risen)
  })
})

describe('Wall of tranquility', () => {
  const FIGHTS = 120

  /** Over these fights, how many times the foe's move, used once, leaves its mark on the Bastion, and how many times the Wall said it held. */
  const affected = (features: FeatureId[], used: string, marked: (battle: DenbornBattle) => boolean, bastionMove = 'splash'): { times: number; held: number } => {
    let times = 0
    let held = 0
    for (let n = 1; n <= FIGHTS; n++) {
      const battle = start([player('bastion', 'Snorlax', [bastionMove, 'splash'], { features })], [enemy('foe', 'Jolteon', [used])], { seed: seedNumber(n) })
      const result = round(battle, { foe: used === 'growl' ? move(used) : move(used, 'bastion'), bastion: move(bastionMove) })
      if (marked(battle)) times += 1
      held += featureEvents(result).filter((event) => event.feature === 'walloftranquility').length
    }
    return { times, held }
  }
  const paralysed = (battle: DenbornBattle): boolean => battle.combatant('bastion').status === 'par'
  const lowered = (battle: DenbornBattle): boolean => (battle.combatant('bastion').boosts.atk ?? 0) < 0
  const confused = (battle: DenbornBattle): boolean => battle.combatant('bastion').volatiles.includes('confusion')

  it('halves the chance of a status another Pokémon gives it (decision 644)', () => {
    // Thunder Wave hits 90 times in 100: without the Wall it paralyses about that often, with it about half as often.
    const without = affected([], 'thunderwave', paralysed)
    const withWall = affected(['walloftranquility'], 'thunderwave', paralysed)
    expect(without.held).toBe(0)
    expect(withWall.times).toBeGreaterThan(without.times * 0.3)
    expect(withWall.times).toBeLessThan(without.times * 0.7)
    // Each time it held, it said so, and each time it did not, the status was given.
    expect(withWall.times + withWall.held).toBe(without.times)
  })

  it('halves the chance of a lowered stat and of confusion alike (decision 645)', () => {
    const growl = affected(['walloftranquility'], 'growl', lowered)
    expect(growl.times).toBeGreaterThan(FIGHTS * 0.3)
    expect(growl.times).toBeLessThan(FIGHTS * 0.7)
    expect(growl.times + growl.held).toBe(FIGHTS)

    const ray = affected(['walloftranquility'], 'confuseray', confused)
    expect(ray.times).toBeGreaterThan(FIGHTS * 0.3)
    expect(ray.times).toBeLessThan(FIGHTS * 0.7)
  })

  it('does not concern what the Bastion does to itself: its own Rest always puts it to sleep', () => {
    let asleep = 0
    for (let n = 1; n <= 20; n++) {
      const battle = start([player('bastion', 'Snorlax', ['rest'], { features: ['walloftranquility'], hp: 50 })], [enemy('foe', 'Chansey', ['splash'])], { seed: seedNumber(n) })
      round(battle, { bastion: move('rest') })
      if (battle.combatant('bastion').status === 'slp') asleep += 1
    }
    expect(asleep).toBe(20)
  })
})

describe('Look at me', () => {
  /**
   * A Bastion with Follow Me beside an ally, against two foes of different Speeds that each hit the ally: the same
   * fight is played with and without the feature, and what each hit takes from the Bastion compared.
   */
  const fight = (features: FeatureId[], bastion: { species?: string; ability?: string; hp?: number } = {}): DenbornBattle =>
    start(
      [
        player('bastion', bastion.species ?? 'Blissey', ['followme'], { features, level: 100, ...(bastion.ability ? { ability: bastion.ability } : {}), ...(bastion.hp ? { hp: bastion.hp } : {}) }),
        player('ally', 'Snorlax', ['splash'], { level: 100 }),
      ],
      [enemy('fast', 'Jolteon', ['tackle', 'thunderbolt', 'thunderwave'], { level: 40 }), enemy('slow', 'Machop', ['tackle', 'thunderbolt'], { level: 30 })],
    )
  /** What each hit of a round takes from the Bastion. */
  const taken = (battle: DenbornBattle, actions: Parameters<typeof round>[1]): { hits: number[]; result: ReturnType<typeof round> } => {
    const before = hpOf(battle, 'bastion')
    const result = round(battle, actions)
    return { hits: hitsOn(battle, result, 'bastion', before), result }
  }
  const half = (damage: number | undefined): number => Math.max(1, Math.floor((damage ?? 0) / 2))
  const drawn = { bastion: move('followme'), fast: move('tackle', 'ally'), slow: move('tackle', 'ally') }

  it('halves the first attack of a round that it draws from an ally to itself, and says so', () => {
    const plain = taken(fight([]), drawn)
    const looked = taken(fight(['lookatme']), drawn)
    expect(plain.hits).toHaveLength(2)
    expect(looked.hits).toEqual([half(plain.hits[0]), plain.hits[1]])
    expect(featureEvents(looked.result)).toEqual([{ type: 'feature', id: 'bastion', feature: 'lookatme' }])
  })

  it('halves the first two with Look at me+', () => {
    const plain = taken(fight([]), drawn)
    const looked = taken(fight(['lookatmeplus']), drawn)
    expect(looked.hits).toEqual([half(plain.hits[0]), half(plain.hits[1])])
  })

  it('starts again each round', () => {
    const plain = fight([])
    const looked = fight(['lookatme'])
    for (const battle of [plain, looked]) round(battle, drawn)
    const again = taken(looked, drawn)
    expect(again.hits[0]).toBe(half(taken(plain, drawn).hits[0]))
  })

  it('does not count an attack aimed at the Bastion itself', () => {
    const aimed = { bastion: move('followme'), fast: move('tackle', 'bastion'), slow: move('tackle', 'ally') }
    const plain = taken(fight([]), aimed)
    const looked = taken(fight(['lookatme']), aimed)
    // The first hit was aimed at it; the second it drew, and that one is the round's first drawn.
    expect(looked.hits).toEqual([plain.hits[0], half(plain.hits[1])])
  })

  it('does not count a status move it draws: the first damaging attack drawn is still the one halved (decision 646)', () => {
    const status = { bastion: move('followme'), fast: move('thunderwave', 'ally'), slow: move('tackle', 'ally') }
    const plain = taken(fight([]), status)
    const looked = taken(fight(['lookatme']), status)
    expect(plain.hits).toHaveLength(1)
    expect(looked.hits).toEqual([half(plain.hits[0])])
  })

  it('gives it a sixteenth of its HP instead when the attack it drew deals it nothing: its Ability takes it', () => {
    // A Lightning Rod draws the Thunderbolt aimed at its ally, and takes it.
    const looked = fight(['lookatme'], { species: 'Raichu', ability: 'Lightning Rod', hp: 50 })
    const max = looked.combatant('bastion').maxHp
    const result = round(looked, { fast: move('thunderbolt', 'ally') })
    const gained = Math.floor(max / LOOK_AT_ME_SHARE)
    expect(hpOf(looked, 'bastion')).toBe(50 + gained)
    expect(featureEvents(result)).toEqual([{ type: 'feature', id: 'bastion', feature: 'lookatme', target: 'bastion', amount: gained }])
  })

  it('gives it HP too when it is immune to the attack it drew, an eighth with Look at me+', () => {
    // A Ghost type draws a Tackle with Follow Me: it does nothing to it.
    const looked = fight(['lookatmeplus'], { species: 'Gengar', hp: 50 })
    const max = looked.combatant('bastion').maxHp
    round(looked, { bastion: move('followme'), fast: move('tackle', 'ally') })
    expect(hpOf(looked, 'bastion')).toBe(50 + Math.floor(max / LOOK_AT_ME_PLUS_SHARE))
  })

  it('gives nothing for an attack its Ability takes that was aimed at it', () => {
    const looked = fight(['lookatme'], { species: 'Raichu', ability: 'Lightning Rod', hp: 50 })
    const result = round(looked, { fast: move('thunderbolt', 'bastion') })
    expect(hpOf(looked, 'bastion')).toBe(50)
    expect(featureEvents(result)).toEqual([])
  })
})
