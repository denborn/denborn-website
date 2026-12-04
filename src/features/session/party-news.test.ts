import { describe, expect, it } from 'vitest'
import { newcomer } from '../../domain/test-pack'
import type { Party } from '../../shared/protocol/session'
import { evolvedBetween, formChangedBetween } from './party-news'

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
    expect(evolvedBetween(party('sparkmouse', 'sparkmouse'), party('sparkmouse', 'sparkrat'))).toMatchObject([{ id: 'character-0002', from: { species: 'sparkmouse' }, to: 'sparkrat' }])
  })

  it('not one who came in meanwhile, already evolved', () => {
    expect(evolvedBetween(party('sparkmouse'), party('sparkmouse', 'sparkrat'))).toEqual([])
  })
})

describe('who changed form between two tellings of a party (decisions 375 and 389)', () => {
  const formed = (form: string | undefined): Party => {
    const told = party('sparkmouse')
    return { ...told, members: told.members.map((member) => ({ ...member, character: { ...member.character, ...(form ? { form } : {}) } })) }
  }

  it('whoever has another form of the same species, with the form it was', () => {
    expect(formChangedBetween(formed(undefined), formed('sparkmousewash'))).toMatchObject([{ id: 'character-0001', from: { species: 'sparkmouse' }, to: 'sparkmouse' }])
    expect(formChangedBetween(formed('sparkmousewash'), formed(undefined))).toMatchObject([{ from: { form: 'sparkmousewash' } }])
  })

  it('nobody before a first telling, nor for an evolution, which is told apart', () => {
    expect(formChangedBetween(undefined, formed('sparkmousewash'))).toEqual([])
    expect(formChangedBetween(party('sparkmouse'), party('sparkrat'))).toEqual([])
  })
})
