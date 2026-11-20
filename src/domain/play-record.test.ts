import { describe, expect, it } from 'vitest'
import { dayOf, sameSheet, secondsBetween, withPlayRecordKept, withSessionTime } from './play-record'
import { newcomer } from './test-pack'

describe('a character’s play record (decision 328)', () => {
  it('is no change of the sheet: copies that differ only there are the same', () => {
    expect(sameSheet(newcomer({ sessionSeconds: 60 }), newcomer({ sessionSeconds: 6000, createdOn: '2026-11-20' }))).toBe(true)
    expect(sameSheet(newcomer({ sessionSeconds: 60 }), newcomer({ sessionSeconds: 60, money: 1 }))).toBe(false)
  })

  it('is kept when a copy comes back: the first day known, the longer time', () => {
    const kept = newcomer({ createdOn: '2026-11-20', sessionSeconds: 900 })
    const back = newcomer({ money: 700, sessionSeconds: 300 })
    expect(withPlayRecordKept(kept, back)).toEqual(newcomer({ money: 700, createdOn: '2026-11-20', sessionSeconds: 900 }))
    expect(withPlayRecordKept(kept, newcomer({ createdOn: '2030-01-01', sessionSeconds: 2000 }))).toMatchObject({ createdOn: '2026-11-20', sessionSeconds: 2000 })
  })

  it('stays absent where neither copy has one, and comes from the copy that does', () => {
    expect(withPlayRecordKept(undefined, newcomer())).toEqual(newcomer())
    expect(withPlayRecordKept(newcomer(), newcomer({ createdOn: '2026-11-20', sessionSeconds: 5 }))).toEqual(newcomer({ createdOn: '2026-11-20', sessionSeconds: 5 }))
  })

  it('adds whole seconds, nothing for none, and stops at what the format holds', () => {
    expect(withSessionTime(newcomer(), 61.9)).toMatchObject({ sessionSeconds: 61 })
    expect(withSessionTime(newcomer({ sessionSeconds: 10 }), 5)).toMatchObject({ sessionSeconds: 15 })
    expect(withSessionTime(newcomer(), 0)).toEqual(newcomer())
    expect(withSessionTime(newcomer({ sessionSeconds: 999_999_990 }), 60).sessionSeconds).toBe(999_999_999)
  })

  it('counts whole seconds between two moments, none when the clock went back', () => {
    expect(secondsBetween(1_000, 62_999)).toBe(61)
    expect(secondsBetween(62_999, 1_000)).toBe(0)
  })

  it('writes a day in the device’s own time zone', () => {
    expect(dayOf(new Date(2026, 10, 20, 23, 59))).toBe('2026-11-20')
    expect(dayOf(new Date(2027, 0, 5, 0, 1))).toBe('2027-01-05')
  })
})
