import { describe, expect, it } from 'vitest'
import { newcomer, testRules } from '../../domain/test-pack'
import type { Party } from '../../shared/protocol/session'
import type { GuestState } from './guest'
import { type JoinMemory, NOTHING_SEEN, joinView, remembered } from './join-view'

const invitation = { campaign: { id: 'campaign-0001', name: 'Test' }, dataPackVersion: 'test-pack', rules: testRules() }
const party: Party = { revision: 1, campaign: { id: 'campaign-0001', name: 'Test' }, you: 'character-0001', members: [{ character: newcomer(), present: true, resting: false }] }
const inSession: GuestState = { at: 'in', party, linked: true, hostThere: true }

/** The memory after standing at each of these, in order. */
const after = (...states: GuestState[]): JoinMemory => states.reduce(remembered, NOTHING_SEEN)

describe('what a player joining a session is shown', () => {
  it('shows the code under a red den before any code is given', () => {
    expect(joinView(undefined, NOTHING_SEEN)).toEqual({ bottom: { at: 'code', held: false }, burst: false, den: 'call', left: false })
  })

  it('bursts over the red den, the code held, while the session is reached the first time', () => {
    for (const state of [{ at: 'reaching' }, { at: 'meeting' }] as const) {
      expect(joinView(state, NOTHING_SEEN)).toEqual({ bottom: { at: 'code', held: true }, burst: true, den: 'call', left: false })
    }
  })

  it('opens the waiting room on the choice of a character once the campaign is told', () => {
    const state: GuestState = { at: 'choosing', invitation }
    const view = joinView(state, after(state))
    expect(view).toEqual({ bottom: { at: 'room', invitation, reaching: false }, burst: false, den: 'room', left: false })
  })

  it('waits for the game master in a popup over the choice, which it still knows', () => {
    const memory = after({ at: 'choosing', invitation }, { at: 'asking' })
    for (const state of [{ at: 'asking' }, { at: 'waiting' }] as const) {
      expect(joinView(state, memory).bottom).toEqual({ at: 'room', invitation, reaching: false, popup: { kind: 'waiting' } })
    }
  })

  it('waits in the room, with no campaign to choose among yet, for a character this device brought before', () => {
    // A reload, or a return from creation: the device asks at once and was never told the campaign.
    expect(joinView({ at: 'waiting' }, after({ at: 'asking' })).bottom).toEqual({ at: 'room', invitation: undefined, reaching: false, popup: { kind: 'waiting' } })
  })

  it('says in the room that the game master is not there', () => {
    expect(joinView({ at: 'hostAway' }, after({ at: 'hostAway' }))).toMatchObject({ bottom: { at: 'room', popup: { kind: 'hostAway' } }, burst: false, den: 'room' })
  })

  it('never bursts twice for one code: a line that drops, or another try, keeps the room', () => {
    const memory = after({ at: 'reaching' }, { at: 'choosing', invitation })
    expect(joinView({ at: 'reaching' }, memory)).toEqual({ bottom: { at: 'room', invitation, reaching: true }, burst: false, den: 'room', left: false })
  })

  it('shows the hub once in', () => {
    expect(joinView(inSession, after(inSession))).toEqual({ bottom: { at: 'hub' }, burst: false, den: 'room', left: false })
  })

  it('says what is wrong with a code on the code’s own screen, under the red den, while nothing was reached', () => {
    for (const out of [{ why: 'noSession' }, { why: 'update' }, { why: 'refused', reason: 'other-data' }, { why: 'refused', reason: 'version' }] as const) {
      const state: GuestState = { at: 'out', ...out }
      expect(joinView(state, after({ at: 'reaching' }, state))).toEqual({ bottom: { at: 'code', held: false, problem: state }, burst: false, den: 'call', left: false })
    }
  })

  it('says every other way of being out in a popup over the room', () => {
    const memory = after({ at: 'choosing', invitation }, { at: 'waiting' })
    for (const out of [{ why: 'refused', reason: 'declined' }, { why: 'refused', reason: 'full' }, { why: 'removed' }, { why: 'elsewhere' }] as const) {
      const state: GuestState = { at: 'out', ...out }
      expect(joinView(state, memory).bottom).toEqual({ at: 'room', invitation, reaching: false, popup: { kind: 'out', out: state } })
    }
    // Out for the two apps' sake after the session was reached: there is no going back to the code for it.
    expect(joinView({ at: 'out', why: 'update' }, memory).bottom).toMatchObject({ at: 'room', popup: { kind: 'out' } })
  })

  it('says that the session was closed, and that the player left', () => {
    const memory = after(inSession)
    expect(joinView({ at: 'out', why: 'ended' }, memory).bottom).toMatchObject({ at: 'room', popup: { kind: 'closed' } })
    expect(joinView({ at: 'out', why: 'left' }, memory).left).toBe(true)
  })
})

describe('what a visit to a code remembers', () => {
  it('nothing while the session is only being reached, or was never there', () => {
    expect(after({ at: 'reaching' }, { at: 'meeting' })).toBe(NOTHING_SEEN)
    expect(after({ at: 'reaching' }, { at: 'out', why: 'noSession' })).toBe(NOTHING_SEEN)
  })

  it('that it was reached, and the campaign last told', () => {
    expect(after({ at: 'choosing', invitation })).toEqual({ reached: true, invitation })
    expect(after({ at: 'choosing', invitation }, { at: 'asking' }, { at: 'reaching' })).toEqual({ reached: true, invitation })
  })

  it('the same memory when a state adds nothing to it', () => {
    const memory = after({ at: 'choosing', invitation })
    expect(remembered(memory, { at: 'waiting' })).toBe(memory)
  })
})
