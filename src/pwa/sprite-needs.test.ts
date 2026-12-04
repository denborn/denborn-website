import { describe, expect, it } from 'vitest'
import type { DataPack, SpeciesData } from '../data/types'
import { formsPack } from '../domain/forms-pack'
import { progressPack } from '../domain/progress-pack'
import { type DeviceHoldings, spritesToKeep } from './sprite-needs'

// The made-up line of the progress tests, each with sprites; the rat with a female picture of its own, and a form a fight brings of the lord.
const drawn = Object.fromEntries(Object.entries(progressPack.species).map(([id, species]): [string, SpeciesData] => [id, { ...species, sprite: 'gen5ani', femaleSprite: id === 'sparkrat' }]))
const pack: DataPack = {
  ...progressPack,
  species: drawn,
  forms: { sparklordstorm: { kind: 'fight', id: 'sparklordstorm', of: 'sparklord', from: 'sparklord', num: 5, name: { en: 'Storm Sparklord', fr: 'Sparklord Orage' }, formName: { en: 'Storm', fr: 'Orage' }, iconCell: 5, types: ['Electric'], baseStats: { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1 }, sprite: 'gen5ani', femaleSprite: false, spriteFile: 'sparklord-storm' } },
}
const nothing: DeviceHoldings = { characters: [], enemies: [] }
const both = (file: string): string[] => [`/sprites/gen5ani/${file}.gif`, `/sprites/gen5ani-back/${file}.gif`]

describe('the sprites a device keeps for offline use (decision 385)', () => {
  it('are none for a device that keeps nothing', () => {
    expect(spritesToKeep(pack, nothing, false)).toEqual([])
  })

  it('are those of its characters and of all they may become, the forms a fight brings among them, from the front and from behind', () => {
    const kept = spritesToKeep(pack, { ...nothing, characters: [{ species: 'sparkrat', gender: 'M' }] }, false)
    // The rat, what it evolves into, and the form a fight brings of one of those: nothing of the mouse it came from.
    expect(kept).toEqual([...both('sparkrat'), ...both('sparklord'), ...both('sparklord-storm'), ...both('sparkking')])
  })

  it('are in its own gender\'s picture, where its species has two', () => {
    const kept = spritesToKeep(pack, { ...nothing, characters: [{ species: 'sparkrat', gender: 'F' }] }, false)
    expect(kept.slice(0, 2)).toEqual(both('sparkrat-f'))
    expect(kept).not.toContain('/sprites/gen5ani/sparkrat.gif')
  })

  it('are those of its encounters\' enemies as they are, not of what they could become', () => {
    expect(spritesToKeep(pack, { ...nothing, enemies: [{ species: 'sparkmouse', gender: 'N' }] }, false)).toEqual(both('sparkmouse'))
  })

  it('come its characters first, each once, and every other sprite after them when all are asked for', () => {
    const holdings: DeviceHoldings = { characters: [{ species: 'sparkking', gender: 'M' }], enemies: [{ species: 'sparkking', gender: 'M' }, { species: 'sparkmouse', gender: 'N' }] }
    const played = spritesToKeep(pack, holdings, false)
    expect(played).toEqual([...both('sparkking'), ...both('sparkmouse')])
    const all = spritesToKeep(pack, holdings, true)
    expect(all.slice(0, played.length)).toEqual(played)
    expect(new Set(all).size).toBe(all.length)
    // Every species from both sides, the female pictures, and the form.
    expect(all).toHaveLength(2 * (Object.keys(pack.species).length + 1 + 1))
    expect(spritesToKeep(pack, nothing, true)).toHaveLength(all.length)
  })
})

describe('the sprites a device keeps for a Pokémon in a form (decisions 385 and 389)', () => {
  it('are its form\'s, those of the forms it may take and evolve into, and of the forms a fight brings of its own', () => {
    const kept = spritesToKeep(formsPack, { ...nothing, characters: [{ species: 'sparkmouse', gender: 'M', form: 'sparkmousenorth' }] }, false)
    for (const file of ['sparkmouse-north', 'sparkmouse-wash', 'sparkmouse-sunny', 'sparkrat-north']) expect(kept).toEqual(expect.arrayContaining(both(file)))
    expect(kept).not.toEqual(expect.arrayContaining(both('sparkmouse-spotted')))
  })

  it('are, for one that may evolve by a Sweet, every look the Sweets give (decision 427)', () => {
    const kept = spritesToKeep(formsPack, { ...nothing, characters: [{ species: 'sparkmouse', gender: 'M' }] }, false)
    for (const file of ['sparkrat-cream', 'sparkrat-cream-lovesweet']) expect(kept).toEqual(expect.arrayContaining(both(file)))
  })
})
