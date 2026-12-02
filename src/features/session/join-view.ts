/**
 * What a player joining a session is shown (decisions 357 to 359 and 363),
 * worked out from where they stand in it (`guest.ts`) and from what this
 * visit to the code already saw. Pure: the screens only draw it.
 *
 * The code's own screen, under a red den, until the session is reached; a
 * burst over the den while it is being reached the first time; then the
 * waiting room, where the player chooses who comes in and waits for the game
 * master; then the hub. What goes wrong with the code itself is said on the
 * code's screen; every other way of being out is said in a popup over the
 * waiting room.
 */
import type { Invitation } from '../../shared/codec/codes.ts'
import type { GuestState, Out } from './guest.ts'

/** What this visit to a code already saw: kept while the same code is being joined, whatever the tries. */
export interface JoinMemory {
  /** The session was reached at least once: it is not burst into again, and a line that drops does not send the player back to the code. */
  reached: boolean
  /** The campaign played and its rules, as last told: what the choice of a character is made among. */
  invitation?: Invitation
}

export const NOTHING_SEEN: JoinMemory = { reached: false }

/** Whether being out is about the code or the two apps, so that nothing of the session was ever reached. */
function isOfTheCode(out: Out): boolean {
  if (out.why === 'noSession' || out.why === 'update') return true
  return out.why === 'refused' && (out.reason === 'version' || out.reason === 'other-data')
}

/** What the visit has seen once the player stands at `state`: the same memory when that adds nothing. */
export function remembered(memory: JoinMemory, state: GuestState | undefined): JoinMemory {
  if (!state) return memory
  const arrived = state.at !== 'reaching' && state.at !== 'meeting' && !(state.at === 'out' && isOfTheCode(state))
  const reached = memory.reached || arrived
  const invitation = state.at === 'choosing' ? state.invitation : memory.invitation
  if (reached === memory.reached && invitation === memory.invitation) return memory
  return { reached, ...(invitation ? { invitation } : {}) }
}

/** What comes over the waiting room. */
export type JoinPopup =
  /** The request is asked, or in front of the game master. */
  | { kind: 'waiting' }
  /** The game master is not there to ask. */
  | { kind: 'hostAway' }
  /** The session was closed (decision 363). */
  | { kind: 'closed' }
  /** Any other way of being out: said, with a way back and a way to try again. */
  | { kind: 'out'; out: Out }

export type JoinBottom =
  /** The code's cells. `held` while the session is being reached; `problem` is what was wrong with the last code tried. */
  | { at: 'code'; held: boolean; problem?: Out }
  /** The waiting room: the choice of who comes in, with what is over it. `reaching` while the line is being found again. */
  | { at: 'room'; invitation: Invitation | undefined; reaching: boolean; popup?: JoinPopup }
  /** In the session: the hub. */
  | { at: 'hub' }

export interface JoinView {
  bottom: JoinBottom
  /** The den bursts and stays covered: the session is being reached for the first time. */
  burst: boolean
  /** The den's look: red and calling, in the rain; or the waiting room's, dry and lit by the hour. */
  den: 'call' | 'room'
  /** The player left: nothing more to show here. */
  left: boolean
}

const CODE: JoinView = { bottom: { at: 'code', held: false }, burst: false, den: 'call', left: false }

/** What is shown at `state`; nothing before a code was given. */
export function joinView(state: GuestState | undefined, memory: JoinMemory): JoinView {
  if (!state) return CODE
  const room = (popup?: JoinPopup, reaching = false): JoinView => ({
    bottom: { at: 'room', invitation: memory.invitation, reaching, ...(popup ? { popup } : {}) },
    burst: false,
    den: 'room',
    left: false,
  })
  switch (state.at) {
    case 'reaching':
    case 'meeting':
      // Reached before in this visit: the line dropped, or the player tries again. The room stays.
      return memory.reached ? room(undefined, true) : { bottom: { at: 'code', held: true }, burst: true, den: 'call', left: false }
    case 'hostAway':
      return room({ kind: 'hostAway' })
    case 'choosing':
      return { ...room(), bottom: { at: 'room', invitation: state.invitation, reaching: false } }
    case 'asking':
    case 'waiting':
      return room({ kind: 'waiting' })
    case 'in':
      return { bottom: { at: 'hub' }, burst: false, den: 'room', left: false }
    case 'out':
      if (state.why === 'left') return { ...CODE, left: true }
      if (state.why === 'ended') return room({ kind: 'closed' })
      if (!memory.reached && isOfTheCode(state)) return { ...CODE, bottom: { at: 'code', held: false, problem: state } }
      return room({ kind: 'out', out: state })
  }
}
