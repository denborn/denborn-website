import { describe, expect, it } from 'vitest'
import { playTime } from './shown'

describe('time in sessions, as the games show play time (decision 328)', () => {
  it('reads hours, then minutes on two figures, a minute begun not counted', () => {
    expect(playTime(0)).toBe('0:00')
    expect(playTime(59)).toBe('0:00')
    expect(playTime(12_000)).toBe('3:20')
    expect(playTime(360_000 + 61)).toBe('100:01')
  })
})
