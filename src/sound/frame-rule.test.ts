import { describe, expect, it } from 'vitest'
import { heardInFrame } from './frame-rule'

describe('what is heard of one frame', () => {
  it("hears only the strongest of the interface's sounds", () => {
    expect(heardInFrame([{ cue: 'press' }, { cue: 'open' }])).toEqual([{ cue: 'open' }])
    expect(heardInFrame([{ cue: 'press' }, { cue: 'open' }, { cue: 'refused' }])).toEqual([{ cue: 'refused' }])
    expect(heardInFrame([{ cue: 'back' }, { cue: 'close' }])).toEqual([{ cue: 'close' }])
    expect(heardInFrame([{ cue: 'cursor' }, { cue: 'press' }])).toEqual([{ cue: 'press' }])
  })

  it('hears any other sound asked twice once, and keeps those that differ', () => {
    const cry = { cue: 'cry', species: 'pikachu', lowered: false } as const
    expect(heardInFrame([cry, cry, { cue: 'faint' }, { cue: 'faint' }])).toEqual([cry, { cue: 'faint' }])
    expect(heardInFrame([cry, { ...cry, species: 'eevee' }])).toHaveLength(2)
  })

  it("hears a fight's sounds beside a key's press", () => {
    expect(heardInFrame([{ cue: 'hit', effect: 'super' }, { cue: 'press' }])).toEqual([{ cue: 'press' }, { cue: 'hit', effect: 'super' }])
  })
})
