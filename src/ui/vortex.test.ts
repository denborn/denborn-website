import { describe, expect, it } from 'vitest'
import { VORTEX, swirlsAt } from './vortex'

describe('the vortex round the raging den’s light (decision 587)', () => {
  it('widens from the light’s foot to its top', () => {
    const swirls = swirlsAt(0)
    const reach = (from: number, to: number): number => Math.max(...swirls.filter((swirl) => -swirl.y >= from && -swirl.y < to).map((swirl) => Math.abs(swirl.x)))
    expect(reach(0, 20)).toBeLessThan(reach(60, 80))
    expect(reach(60, 80)).toBeLessThan(reach(110, VORTEX.rows))
    expect(reach(110, VORTEX.rows)).toBeLessThanOrEqual(VORTEX.top)
  })

  it('goes round the light: half before it, half behind it, the near side the brighter', () => {
    const swirls = swirlsAt(400)
    const near = swirls.filter((swirl) => swirl.near)
    expect(near.length).toBeGreaterThan(swirls.length * 0.3)
    expect(near.length).toBeLessThan(swirls.length * 0.7)
    expect(near.every((swirl) => swirl.tone < 2)).toBe(true)
    expect(swirls.filter((swirl) => !swirl.near).every((swirl) => swirl.size === 1)).toBe(true)
  })

  it('turns: a turn later it is as it was, half a turn later it is not', () => {
    // The runs climb two rows a frame: it is the same again once both the turn and the runs have come round.
    const whole = VORTEX.turn * (VORTEX.run + VORTEX.gap)
    expect(swirlsAt(whole)).toEqual(swirlsAt(0))
    expect(swirlsAt(VORTEX.turn / 2)).not.toEqual(swirlsAt(0))
  })

  it('moves by whole frames: nothing changes between two', () => {
    expect(swirlsAt(VORTEX.frame * 3 + 1)).toEqual(swirlsAt(VORTEX.frame * 4 - 1))
  })
})
