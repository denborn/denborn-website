import { describe, expect, it } from 'vitest'
import type { DataPack } from '../data/types'
import { progressPack } from '../domain/progress-pack'
import { criesToKeep } from './cry-needs'

const pack: DataPack = { ...progressPack, forms: {} }
// The made-up line's cries; the lord shares the rat's, as a form may share its species'.
const cries = { sparkmouse: '/sounds/cries/mouse.mp3', sparkrat: '/sounds/cries/rat.mp3', sparklord: '/sounds/cries/rat.mp3', sparkking: '/sounds/cries/king.mp3' }

describe('the cries a device keeps for offline use (decision 457)', () => {
  it('are those of its characters and all they may become, and of its enemies as they are, each file once', () => {
    expect(criesToKeep(pack, { characters: [{ species: 'sparkrat', gender: 'M' }], enemies: [{ species: 'sparkmouse', gender: 'N' }] }, cries)).toEqual([
      '/sounds/cries/rat.mp3',
      '/sounds/cries/king.mp3',
      '/sounds/cries/mouse.mp3',
    ])
  })

  it('leave out a Pokémon that has no cry', () => {
    expect(criesToKeep(pack, { characters: [{ species: 'sparkking', gender: 'M' }], enemies: [] }, {})).toEqual([])
  })
})
