import { describe, expect, it } from 'vitest'
import { NO_ICON, iconKey, iconShown, iconsOffered } from './campaign-look'
import { testPack } from './test-pack'

describe('a campaign’s icon (decision 573)', () => {
  it('is an item’s, a Pokémon’s, or a Pokémon’s sprite', () => {
    expect(iconShown({ kind: 'item', item: 'potion' }, testPack)).toMatchObject({ kind: 'item', item: { id: 'potion' } })
    expect(iconShown({ kind: 'pokemon', species: 'sparkmouse' }, testPack)).toMatchObject({ kind: 'pokemon', pokemon: { id: 'sparkmouse' } })
    expect(iconShown({ kind: 'sprite', species: 'stonegolem' }, testPack)).toMatchObject({ kind: 'sprite', pokemon: { id: 'stonegolem' } })
  })

  it('is none for a campaign that has none, and for one of something the game data lacks', () => {
    expect(iconShown(undefined, testPack)).toBeUndefined()
    expect(iconShown({ kind: 'item', item: 'nosuchitem' }, testPack)).toBeUndefined()
    expect(iconShown({ kind: 'sprite', species: 'nosuchmon' }, testPack)).toBeUndefined()
  })
})

describe('the icons a campaign may be given, on their wheel', () => {
  const offered = (look: Parameters<typeof iconsOffered>[2]) => iconsOffered(testPack, 'en', look)
  const names = (look: Parameters<typeof iconsOffered>[2]): string[] => offered(look).map((offer) => offer.name)

  it('are every item’s icon, every Pokémon’s icon and every Pokémon’s sprite', () => {
    const all = offered({ search: '' })
    expect(all).toHaveLength(Object.keys(testPack.items).length + 2 * Object.keys(testPack.species).length)
    expect(new Set(all.map((offer) => offer.id)).size).toBe(all.length)
  })

  it('are in the order of their names, whatever their kind', () => {
    const all = names({ search: '' })
    expect(all).toEqual([...all].sort((a, b) => a.localeCompare(b, 'en')))
  })

  it('have a Pokémon’s icon before its sprite', () => {
    const mouse = offered({ search: 'sparkmouse' })
    expect(mouse.map((offer) => offer.icon.kind)).toEqual(['pokemon', 'sprite'])
  })

  it('are narrowed to one kind, and to the names that answer a search', () => {
    expect(offered({ kind: 'item', search: '' }).every((offer) => offer.icon.kind === 'item')).toBe(true)
    expect(offered({ kind: 'sprite', search: '' })).toHaveLength(Object.keys(testPack.species).length)
    expect(names({ kind: 'item', search: 'POT' }).every((name) => name.toLowerCase().includes('pot'))).toBe(true)
    expect(names({ kind: 'item', search: 'pot' }).length).toBeGreaterThan(0)
  })

  it('are told apart by what names them on the wheel, the one a campaign has found by it', () => {
    const icon = { kind: 'sprite' as const, species: 'stonegolem' }
    expect(offered({ search: '' }).find((offer) => offer.id === iconKey(icon))?.icon).toEqual(icon)
    expect(iconKey(undefined)).toBe(NO_ICON)
    expect(offered({ search: '' }).some((offer) => offer.id === NO_ICON)).toBe(false)
  })
})
