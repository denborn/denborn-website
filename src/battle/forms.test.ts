/**
 * Forms in a fight, on the real engine in Denborn's mod (decisions 389, 393,
 * 428 and 430): a form played by its name, a form a fight brings of a form,
 * a form lost for good, and what the evolutions of forms count.
 */
import { describe, expect, it } from 'vitest'
import { DenbornBattle } from './denborn-battle'
import { enemy, move, player, round, start } from './test-kit'

describe('what the evolutions of forms count (decisions 428 and 430)', () => {
  it('counts a player\'s own critical hits, hit by hit, and none of an enemy\'s', () => {
    // Storm Throw always lands a critical hit.
    const battle = start([player('farf', 'Farfetch’d-Galar', ['stormthrow'])], [enemy('foe', 'Snorlax', ['stormthrow'])])
    round(battle, { farf: move('stormthrow', 'foe'), foe: move('stormthrow', 'farf') })
    round(battle, { farf: move('stormthrow', 'foe'), foe: move('stormthrow', 'farf') })
    expect(battle.combatant('farf').crits).toBe(2)
    expect(battle.combatant('foe').crits).toBeUndefined()
  })

  it('keeps the count of a battle taken up again', () => {
    const battle = start([player('farf', 'Farfetch’d-Galar', ['stormthrow'])], [enemy('foe', 'Snorlax', ['splash'])])
    round(battle, { farf: move('stormthrow', 'foe'), foe: move('splash') })
    const again = DenbornBattle.restore(battle.snapshot())
    round(again, { farf: move('stormthrow', 'foe'), foe: move('splash') })
    expect(again.combatant('farf').crits).toBe(2)
  })

  it('counts the HP of recoil a player\'s Pokémon takes and stands through', () => {
    const battle = start([player('fish', 'Basculin-White-Striped', ['doubleedge'])], [enemy('foe', 'Snorlax', ['splash'])])
    round(battle, { fish: move('doubleedge', 'foe'), foe: move('splash') })
    const fish = battle.combatant('fish')
    expect(fish.recoil).toBeGreaterThan(0)
    expect(fish.recoil).toBe(fish.maxHp - fish.hp)
  })

  it('does not count the recoil that makes it fall', () => {
    const battle = start([player('fish', 'Basculin-White-Striped', ['doubleedge'], { hp: 1 })], [enemy('foe', 'Snorlax', ['splash'])])
    round(battle, { fish: move('doubleedge', 'foe'), foe: move('splash') })
    expect(battle.combatant('fish').downed).toBe(true)
    expect(battle.combatant('fish').recoil).toBeUndefined()
  })
})

describe('forms played by their names (decision 389)', () => {
  it('plays a form for life, and a form an item gives, by the name it is handed', () => {
    const battle = start([player('fox', 'Vulpix-Alola', ['powdersnow']), player('god', 'Arceus-Fire', ['judgment'], { item: 'flameplate' })], [enemy('foe', 'Snorlax', ['splash'])])
    expect(battle.combatant('fox').species).toBe('vulpixalola')
    expect(battle.combatant('god').species).toBe('arceusfire')
  })

  it('brings a form a fight brings of a form: Galarian Darmanitan into its Zen Mode, under half its HP', () => {
    const setup = player('daruma', 'Darmanitan-Galar', ['splash'], { ability: 'Zen Mode', hp: 40 })
    const battle = start([setup], [enemy('foe', 'Snorlax', ['splash'])])
    round(battle, { daruma: move('splash'), foe: move('splash') })
    expect(battle.combatant('daruma').species).toBe('darmanitangalarzen')
  })

  it('takes Sky Shaymin back to Land Forme for good when it is frozen (decision 393)', () => {
    const battle = start([player('hedgehog', 'Shaymin-Sky', ['splash'], { status: 'frz' })], [enemy('foe', 'Snorlax', ['splash'])])
    round(battle, { hedgehog: move('splash'), foe: move('splash') })
    expect(battle.combatant('hedgehog').species).toBe('shaymin')
  })
})
