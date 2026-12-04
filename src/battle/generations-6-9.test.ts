/**
 * What the Pokémon of Generations 6 to 9 bring to a fight, on the real engine
 * in Denborn's mod: the uses of a move an evolution counts (decisions 397 and
 * 398), and the mechanics a rule of Denborn's meets.
 */
import { describe, expect, it } from 'vitest'
import { BattleRuleError, DenbornBattle } from './denborn-battle'
import { bag, enemy, move, player, round, start } from './test-kit'

describe('the uses of a move, counted (decisions 397 and 398)', () => {
  const ape = () => start([player('ape', 'Primeape', ['ragefist', 'tackle'])], [enemy('foe', 'Snorlax', ['tackle', 'protect'])])

  it('counts each use a player\'s Pokémon makes itself, and none of an enemy\'s', () => {
    const battle = ape()
    round(battle, { ape: move('ragefist', 'foe'), foe: move('tackle', 'ape') })
    round(battle, { ape: move('ragefist', 'foe'), foe: move('tackle', 'ape') })
    round(battle, { ape: move('tackle', 'foe'), foe: move('tackle', 'ape') })
    expect(battle.combatant('ape').moveUses).toEqual({ ragefist: 2, tackle: 1 })
    expect(battle.combatant('foe').moveUses).toBeUndefined()
  })

  it('counts a use that does not land', () => {
    const battle = ape()
    // Protect goes first and blocks it: Rage Fist was still used.
    const result = round(battle, { ape: move('ragefist', 'foe'), foe: move('protect') })
    expect(result.log.some((line) => line.startsWith('|-activate|') && line.includes('Protect'))).toBe(true)
    expect(battle.combatant('ape').moveUses).toEqual({ ragefist: 1 })
  })

  it('counts nothing of a move another one calls', () => {
    // Asleep (Vital Spirit, its first Ability, would wake it), with nothing else Sleep Talk may call: Focus Punch and Uproar are
    // never called, Solar Beam and Sky Attack charge.
    const moves = ['sleeptalk', 'ragefist', 'focuspunch', 'uproar', 'solarbeam', 'skyattack']
    const battle = start([player('ape', 'Primeape', moves, { status: 'slp', ability: 'Anger Point' })], [enemy('foe', 'Snorlax', ['tackle'])])
    const result = round(battle, { ape: move('sleeptalk'), foe: move('tackle', 'ape') })
    // It calls Rage Fist through Sleep Talk: only Sleep Talk was its own use.
    expect(result.log.some((line) => line.startsWith('|move|') && line.includes('Rage Fist'))).toBe(true)
    expect(battle.combatant('ape').moveUses).toEqual({ sleeptalk: 1 })
  })

  it('is kept by a battle taken up again', () => {
    const battle = ape()
    round(battle, { ape: move('ragefist', 'foe') })
    const again = DenbornBattle.restore(battle.snapshot())
    round(again, { ape: move('ragefist', 'foe') })
    expect(again.combatant('ape').moveUses).toEqual({ ragefist: 2 })
  })
})

describe('Zero to Hero: Palafin turns Hero on its own Run (decision 414)', () => {
  const pool = () => start([player('fin', 'Palafin', ['wavecrash'], { ability: 'Zero to Hero' }), player('mate', 'Snorlax', ['tackle'])], [enemy('foe', 'Snorlax', ['tackle'])])

  it('turns Hero the first time it repositions itself, with the games\' line, and stays so', () => {
    const battle = pool()
    expect(battle.combatant('fin').species).toBe('palafin')
    battle.run('fin', 1)
    expect(battle.combatant('fin').species).toBe('palafinhero')
    const result = round(battle)
    expect(result.log.filter((line) => line.includes('ability: Zero to Hero'))).toHaveLength(1)
    // A second Run changes nothing and says nothing again.
    battle.run('fin', 0)
    expect(round(battle).log.some((line) => line.includes('ability: Zero to Hero'))).toBe(false)
    expect(battle.combatant('fin').species).toBe('palafinhero')
  })

  it('does not turn Hero when an ally\'s Run moves it', () => {
    const battle = pool()
    battle.run('mate', 0)
    expect(battle.combatant('fin')).toMatchObject({ species: 'palafin', position: 1 })
  })

  it('is kept by a battle taken up again', () => {
    const battle = pool()
    battle.run('fin', 1)
    round(battle)
    expect(DenbornBattle.restore(battle.snapshot()).combatant('fin').species).toBe('palafinhero')
  })
})

describe('Commander: Tatsugiri goes into a Dondozo beside it (decision 415)', () => {
  const fish = (id: string) => player(id, 'Dondozo', ['tackle'], { ability: 'Unaware' })
  const gourmet = player('tat', 'Tatsugiri', ['tackle'], { ability: 'Commander' })
  const foes = [enemy('foe', 'Snorlax', ['tackle'])]

  it('goes into the one beside it, which takes +2 to every stat, and does nothing more itself', () => {
    const battle = start([fish('fish'), gourmet], foes)
    expect(battle.combatant('tat').volatiles).toContain('commanding')
    expect(battle.combatant('fish').volatiles).toContain('commanded')
    expect(battle.combatant('fish').boosts).toEqual({ atk: 2, def: 2, spa: 2, spd: 2, spe: 2 })
    expect(battle.request('tat').canAct).toBe(false)
    // The rounds go on without it: the engine cancels the turn it would have had, and it is no turn of the order.
    expect(battle.turnOrder({})).not.toContain('tat')
    const result = round(battle, { fish: move('tackle', 'foe') })
    expect(result.log.some((line) => line.startsWith('|move|') && battle.whoIs(line.split('|')[2] ?? '') === 'tat')).toBe(false)
    expect(() => battle.resolveRound({ actions: { fish: move('tackle', 'foe'), tat: move('tackle', 'foe'), foe: move('tackle', 'fish') } })).toThrow(BattleRuleError)
  })

  it('does not go into one two places away, and takes the left one of two beside it', () => {
    const far = start([fish('fish'), player('mid', 'Snorlax', ['tackle']), gourmet], foes)
    expect(far.combatant('tat').volatiles).not.toContain('commanding')
    const both = start([fish('left'), gourmet, fish('right')], foes)
    expect(both.combatant('left').volatiles).toContain('commanded')
    expect(both.combatant('right').volatiles).not.toContain('commanded')
  })

  it('keeps both where they are: neither may Run, nor be moved by another\'s Run', () => {
    const battle = start([fish('fish'), gourmet, player('mate', 'Snorlax', ['tackle'])], foes)
    expect(() => battle.run('tat', 2)).toThrow(BattleRuleError)
    expect(() => battle.run('fish', 2)).toThrow(BattleRuleError)
    expect(() => battle.run('mate', 1)).toThrow(BattleRuleError)
  })
})

describe('Supreme Overlord counts its line\'s fallen at each of its moves (decision 416)', () => {
  it('grows stronger by a tenth for each ally down, and says so the first time only', () => {
    const battle = start(
      [player('weak1', 'Pichu', ['splash'], { hp: 1 }), player('king', 'Kingambit', ['ironhead'], { ability: 'Supreme Overlord' }), player('weak2', 'Pichu', ['splash'], { hp: 1 })],
      [enemy('fast1', 'Jolteon', ['tackle']), enemy('fast2', 'Jolteon', ['tackle'])],
      { debug: true },
    )
    // The two foes, faster, put both allies down before Kingambit moves.
    const first = round(battle, { fast1: move('tackle', 'weak1'), fast2: move('tackle', 'weak2'), king: move('ironhead', 'fast1') })
    expect([battle.combatant('weak1').downed, battle.combatant('weak2').downed]).toEqual([true, true])
    expect(first.log.filter((line) => line.includes('ability: Supreme Overlord'))).toHaveLength(1)
    expect(first.log.some((line) => line.includes('Supreme Overlord boost: 4915/4096'))).toBe(true)
    const second = round(battle, { king: move('ironhead', 'fast1') })
    expect(second.log.some((line) => line.includes('ability: Supreme Overlord'))).toBe(false)
    expect(second.log.some((line) => line.includes('Supreme Overlord boost: 4915/4096'))).toBe(true)
  })

  it('does nothing while its whole line stands', () => {
    const battle = start([player('king', 'Kingambit', ['ironhead'], { ability: 'Supreme Overlord' }), player('mate', 'Snorlax', ['tackle'])], [enemy('foe', 'Snorlax', ['tackle'])], { debug: true })
    const result = round(battle, { king: move('ironhead', 'foe') })
    expect(result.log.some((line) => line.includes('Supreme Overlord'))).toBe(false)
  })
})

describe('Dragon Darts\' second dart stays within reach (decision 418)', () => {
  const darts = (line: number) =>
    start(
      [player('dra', 'Dragapult', ['dragondarts']), ...Array.from({ length: line - 1 }, (_, index) => player(`m${index}`, 'Snorlax', ['splash']))],
      [enemy('f1', 'Snorlax', ['splash']), enemy('f2', 'Snorlax', ['splash']), enemy('f3', 'Snorlax', ['splash'])],
    )
  const hit = (battle: DenbornBattle) => ['f1', 'f2', 'f3'].filter((id) => battle.combatant(id).hp < battle.combatant(id).maxHp)

  it('goes to a neighbour of the target the user can reach', () => {
    // A line of two against three: the user, first, reaches the first two foes.
    const battle = darts(2)
    round(battle, { dra: move('dragondarts', 'f1') })
    expect(hit(battle)).toEqual(['f1', 'f2'])
  })

  it('hits the target twice when its neighbour is beyond the user\'s reach', () => {
    // The first of a line of four reaches only the first foe of three.
    const battle = darts(4)
    const result = round(battle, { dra: move('dragondarts', 'f1') })
    expect(hit(battle)).toEqual(['f1'])
    expect(result.log.filter((line) => line.startsWith('|-damage|') && battle.whoIs(line.split('|')[2] ?? '') === 'f1')).toHaveLength(2)
  })
})

describe('the crowned Zacian\'s Behemoth Blade spends Iron Head\'s PP (decisions 412 and 419)', () => {
  const crowned = (pp: number) => start([player('zac', 'Zacian', ['ironhead', 'tackle'], { item: 'rustedsword', pp: { ironhead: pp } })], [enemy('foe', 'Snorlax', ['splash'])])
  const offered = (battle: DenbornBattle, id: string) => battle.request('zac').moves.find((option) => option.id === id)

  it('starts with the PP Iron Head had, at most its own, and gives back what it spent', () => {
    const battle = crowned(4)
    expect(battle.combatant('zac').species).toBe('zaciancrowned')
    expect(offered(battle, 'behemothblade')).toMatchObject({ pp: 4 })
    round(battle, { zac: move('behemothblade', 'foe') })
    expect(battle.combatant('zac').moves[0]).toEqual({ id: 'ironhead', pp: 3, maxPp: 15 })

    const fresh = crowned(12)
    expect(offered(fresh, 'behemothblade')).toMatchObject({ pp: 5 })
    round(fresh, { zac: move('behemothblade', 'foe') })
    expect(fresh.combatant('zac').moves[0]).toEqual({ id: 'ironhead', pp: 11, maxPp: 15 })
  })

  it('is plain Iron Head without the Rusted Sword', () => {
    const battle = start([player('zac', 'Zacian', ['ironhead'], { pp: { ironhead: 4 } })], [enemy('foe', 'Snorlax', ['splash'])])
    expect(battle.combatant('zac')).toMatchObject({ species: 'zacian', moves: [{ id: 'ironhead', pp: 4, maxPp: 15 }, { id: 'splash' }] })
  })
})

describe('what needs a Pokémon in reserve, which Denborn never has', () => {
  it('does nothing, or fails before it costs anything: Emergency Exit, Shed Tail', () => {
    const exit = start([player('gol', 'Golisopod', ['splash'], { ability: 'Emergency Exit' }), player('m', 'Snorlax', ['splash'])], [enemy('foe', 'Machamp', ['closecombat'], { level: 100 })])
    round(exit, { foe: move('closecombat', 'gol') })
    expect(exit.combatant('gol')).toMatchObject({ position: 0, downed: false })
    expect(exit.combatant('gol').hp).toBeLessThan(exit.combatant('gol').maxHp / 2)

    const tail = start([player('cyc', 'Cyclizar', ['shedtail']), player('m', 'Snorlax', ['splash'])], [enemy('foe', 'Snorlax', ['splash'])])
    const result = round(tail, { cyc: move('shedtail') })
    expect(result.log.some((line) => line.startsWith('|-fail|'))).toBe(true)
    expect(tail.combatant('cyc').hp).toBe(tail.combatant('cyc').maxHp)
  })
})

describe('a foe going down into its Agony counts as falling, as Moxie does', () => {
  it('sets off Beast Boost while the fight goes on', () => {
    const battle = start([player('nih', 'Nihilego', ['sludgebomb'], { ability: 'Beast Boost' })], [enemy('foe', 'Pichu', ['splash'], { hp: 1, agony: true }), enemy('foe2', 'Snorlax', ['splash'])])
    round(battle, { nih: move('sludgebomb', 'foe') })
    expect(battle.combatant('foe').downed).toBe(true)
    expect(battle.combatant('nih').boosts).toEqual({ spd: 1 })
  })
})

describe('forms a fight brings, through a fall and a revival', () => {
  const fall = (species: string, ability: string, setUp: (battle: DenbornBattle) => void, finisher: string) => {
    const battle = start([player('it', species, ['ironhead', 'splash'], { ability, hp: 60 }), player('m', 'Snorlax', ['splash'])], [enemy('foe', 'Jolteon', ['thunderbolt', 'tackle', 'closecombat'], { level: 100 })])
    setUp(battle)
    const formed = battle.combatant('it').species
    for (let n = 0; n < 6 && !battle.combatant('it').downed; n++) round(battle, { foe: move(finisher, 'it') })
    const down = battle.combatant('it').species
    battle.resolveRound({ actions: { m: bag('revive', 'it', { revive: 'half' }), foe: move('tackle', 'm') } })
    return [formed, down, battle.combatant('it').species]
  }

  it('lose a form the engine takes back on a fall, and keep one that lasts the fight', () => {
    expect(fall('Aegislash', 'Stance Change', (battle) => round(battle, { it: move('ironhead', 'foe') }), 'thunderbolt')).toEqual(['aegislashblade', 'aegislash', 'aegislash'])
    expect(fall('Palafin', 'Zero to Hero', (battle) => battle.run('it', 1), 'thunderbolt')).toEqual(['palafinhero', 'palafinhero', 'palafinhero'])
    expect(fall('Eiscue', 'Ice Face', (battle) => round(battle, { foe: move('tackle', 'it') }), 'closecombat')).toEqual(['eiscuenoice', 'eiscuenoice', 'eiscuenoice'])
  })

  it('take a form with more HP keeping the damage taken: Power Construct', () => {
    const battle = start([player('zyg', 'Zygarde', ['splash'], { ability: 'Power Construct', hp: 100 })], [enemy('foe', 'Snorlax', ['tackle'])])
    const before = battle.combatant('zyg')
    round(battle, { foe: move('tackle', 'zyg') })
    const after = battle.combatant('zyg')
    expect(after.species).toBe('zygardecomplete')
    expect(after.maxHp).toBeGreaterThan(before.maxHp)
    expect(after.maxHp - after.hp).toBeGreaterThan(before.maxHp - 100)
  })

  it('come by themselves at the fight\'s start: Tera Shift', () => {
    expect(start([player('ter', 'Terapagos', ['splash'], { ability: 'Tera Shift' })], [enemy('foe', 'Snorlax', ['splash'])]).combatant('ter')).toMatchObject({ species: 'terapagosterastal', ability: 'terashell' })
  })
})

describe('along a line of any length, as the engine does', () => {
  it('Hospitality heals the Pokémon beside it as the fight starts, and no other', () => {
    const battle = start(
      [player('a', 'Snorlax', ['splash'], { hp: 100 }), player('sin', 'Sinistcha', ['splash'], { ability: 'Hospitality' }), player('c', 'Snorlax', ['splash'], { hp: 100 }), player('d', 'Snorlax', ['splash'], { hp: 100 })],
      [enemy('foe', 'Snorlax', ['splash'])],
    )
    expect(['a', 'c', 'd'].map((id) => battle.combatant(id).hp > 100)).toEqual([true, true, false])
  })

  it('Doodle gives the Ability it copies to the user and its whole line', () => {
    const battle = start([player('gra', 'Grafaiai', ['doodle']), player('m1', 'Snorlax', ['splash']), player('m2', 'Snorlax', ['splash'])], [enemy('foe', 'Jolteon', ['splash'], { ability: 'Volt Absorb' })])
    round(battle, { gra: move('doodle', 'foe') })
    expect(['gra', 'm1', 'm2'].map((id) => battle.combatant(id).ability)).toEqual(['voltabsorb', 'voltabsorb', 'voltabsorb'])
  })

  it('Expanding Force on Psychic Terrain hits the foes within reach only', () => {
    const battle = start(
      [player('ind', 'Indeedee', ['expandingforce'], { ability: 'Psychic Surge' }), player('m', 'Snorlax', ['splash'])],
      [enemy('f1', 'Snorlax', ['splash']), enemy('f2', 'Snorlax', ['splash']), enemy('f3', 'Snorlax', ['splash'])],
    )
    round(battle, { ind: move('expandingforce', 'f1') })
    expect(['f1', 'f2', 'f3'].map((id) => battle.combatant(id).hp < battle.combatant(id).maxHp)).toEqual([true, true, false])
  })

  it('Costar copies nothing: everyone enters at the start, with no stat changes (decision 420)', () => {
    const battle = start([player('a', 'Snorlax', ['swordsdance']), player('fla', 'Flamigo', ['splash'], { ability: 'Costar' })], [enemy('foe', 'Snorlax', ['splash'])])
    round(battle, { a: move('swordsdance') })
    expect(battle.combatant('fla').boosts).toEqual({})
  })
})

describe('an item a new Pokémon uses up', () => {
  it('Booster Energy is spent, and leaves the sheet as anything used up does (decision 136)', () => {
    const battle = start([player('tusk', 'Great Tusk', ['splash'], { ability: 'Protosynthesis', item: 'boosterenergy' })], [enemy('foe', 'Snorlax', ['splash'])])
    expect(battle.combatant('tusk')).toMatchObject({ item: '', itemSpent: true })
    expect(battle.combatant('tusk').volatiles).toContain('protosynthesis')
  })
})

describe('Commander once its Dondozo is down (decision 415)', () => {
  it('lets Tatsugiri out and act again', () => {
    const battle = start(
      [player('fish', 'Dondozo', ['tackle'], { ability: 'Unaware', hp: 1 }), player('tat', 'Tatsugiri', ['tackle'], { ability: 'Commander' })],
      [enemy('foe', 'Jolteon', ['thunderbolt'], { level: 100 })],
    )
    expect(battle.combatant('tat').volatiles).toContain('commanding')
    round(battle, { fish: move('tackle', 'foe'), foe: move('thunderbolt', 'fish') })
    expect(battle.combatant('fish').downed).toBe(true)
    expect(battle.combatant('tat').volatiles).not.toContain('commanding')
    expect(battle.request('tat').canAct).toBe(true)
  })
})

describe('a female of a species split by gender, as the adapter is given it (decision 409)', () => {
  it('plays as the female form, with its own Ability and stats', () => {
    const battle = start([player('cat', 'Meowstic-F', ['splash'], { gender: 'F', ability: 'Competitive' })], [enemy('foe', 'Meowstic', ['splash'], { gender: 'M', ability: 'Prankster' })])
    expect(battle.combatant('cat')).toMatchObject({ species: 'meowsticf', ability: 'competitive' })
    expect(battle.combatant('foe')).toMatchObject({ species: 'meowstic', ability: 'prankster' })
  })
})
