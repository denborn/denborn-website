import { describe, expect, it } from 'vitest'
import { newcomer } from '../../domain/test-pack'
import { bagIsOpenTo, byName, sheetTabsFor } from './team'

const member = (id: string, nickname: string) => ({ character: newcomer({ id, nickname }), present: true })

describe('a session’s party, as a member reads it', () => {
  it('lists everyone in the order of their names, whatever the letters’ case or accents', () => {
    const party = [member('c-0000000000000003', 'volt'), member('c-0000000000000001', 'Écume'), member('c-0000000000000002', 'Braise'), member('c-0000000000000004', 'Mousse')]
    expect(byName(party, 'fr').map(({ character }) => character.nickname)).toEqual(['Braise', 'Écume', 'Mousse', 'volt'])
    // The party itself is left as it was.
    expect(party[0]?.character.nickname).toBe('volt')
  })

  it('opens a member’s own Bag, and a teammate’s only once it is downed or dead (decision 175)', () => {
    const me = 'c-0000000000000001'
    const mate = newcomer({ id: 'c-0000000000000002' })
    expect(bagIsOpenTo(me, newcomer({ id: me }))).toBe(true)
    expect(bagIsOpenTo(me, mate)).toBe(false)
    expect(bagIsOpenTo(me, { id: mate.id, condition: { state: 'downed', stacks: 2 } })).toBe(true)
    expect(bagIsOpenTo(me, { id: mate.id, condition: { state: 'dead' } })).toBe(true)
  })

  it('gives a member their own sheet whole, and a teammate’s without its Share, nor its Bag while it stands', () => {
    const me = 'c-0000000000000001'
    const mate = newcomer({ id: 'c-0000000000000002' })
    expect(sheetTabsFor(me, newcomer({ id: me }))).toEqual(['profile', 'class', 'moves', 'species', 'bag', 'share'])
    expect(sheetTabsFor(me, mate)).toEqual(['profile', 'class', 'moves', 'species'])
    expect(sheetTabsFor(me, { id: mate.id, condition: { state: 'dead' } })).toEqual(['profile', 'class', 'moves', 'species', 'bag'])
  })
})
