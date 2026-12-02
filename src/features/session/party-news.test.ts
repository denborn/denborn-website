import { describe, expect, it } from 'vitest'
import { newcomer } from '../../domain/test-pack'
import type { Party } from '../../shared/protocol/session'
import { evolvedBetween } from './party-news'

const party = (...species: string[]): Party => ({
  revision: 1,
  campaign: { id: 'campaign-0001', name: 'Test' },
  you: 'character-0001',
  members: species.map((id, place) => ({ character: newcomer({ id: `character-000${place + 1}`, species: id }), present: true, resting: false })),
})

describe('who evolved between two tellings of a party', () => {
  it('nobody before a first telling, nor when nothing changed', () => {
    expect(evolvedBetween(undefined, party('sparkmouse'))).toEqual([])
    expect(evolvedBetween(party('sparkmouse', 'sparkmouse'), party('sparkmouse', 'sparkmouse'))).toEqual([])
  })

  it('whoever has another species than it had, with both', () => {
    expect(evolvedBetween(party('sparkmouse', 'sparkmouse'), party('sparkmouse', 'sparkrat'))).toEqual([{ id: 'character-0002', from: 'sparkmouse', to: 'sparkrat' }])
  })

  it('not one who came in meanwhile, already evolved', () => {
    expect(evolvedBetween(party('sparkmouse'), party('sparkmouse', 'sparkrat'))).toEqual([])
  })
})
