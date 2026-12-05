import { describe, expect, it } from 'vitest'
import { handover, standing } from './deck'

describe('the timing of a looping track', () => {
  const loop = { start: 10, end: 70, crossfade: 0.1 }

  it("starts the next copy before the loop's end, from as far before its start, and crossfades them", () => {
    // Started at the audio's 5th second, from the track's start: it reaches the loop's end 70 s later.
    expect(handover({ at: 5, from: 0 }, loop)).toEqual({ at: 5 + 70 - 0.1, from: 9.9, fade: 0.1 })
  })

  it('hands over once a loop from then on', () => {
    const first = handover({ at: 0, from: 0 }, loop)
    const second = handover(first, loop)
    expect(second.at - first.at).toBeCloseTo(60, 9)
    expect(second.from).toBe(first.from)
  })

  it('hands over at the very end of a loop made to repeat exactly', () => {
    expect(handover({ at: 0, from: 3 }, { start: 2, end: 32 })).toEqual({ at: 29, from: 2, fade: 0 })
  })

  it('tells where a copy stands, back in the loop once past its end', () => {
    expect(standing({ at: 0, from: 0 }, 42, 100, loop)).toBe(42)
    expect(standing({ at: 0, from: 0 }, 75, 100, loop)).toBe(15)
    expect(standing({ at: 4, from: 20 }, 4, 100, loop)).toBe(20)
    expect(standing({ at: 0, from: 0 }, 105, 100)).toBe(5)
  })
})
