import { describe, expect, it } from 'vitest'
import { VORTEX, rowsLeft, rowsRisen, swirlsAt } from './vortex'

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

describe('the vortex coming and going, as the den turns to its rage and its rage leaves it (decision 572)', () => {
  it('climbs from the foot: nothing at first, more each frame, all of it once round', () => {
    expect(rowsRisen(0)).toBe(0)
    expect(rowsRisen(VORTEX.frame)).toBeGreaterThan(0)
    expect(rowsRisen(VORTEX.rise / 2)).toBeGreaterThan(rowsRisen(VORTEX.frame))
    expect(rowsRisen(VORTEX.rise / 2)).toBeLessThan(VORTEX.rows)
    expect(rowsRisen(VORTEX.rise)).toBe(VORTEX.rows)
    expect(rowsRisen(VORTEX.rise * 10)).toBe(VORTEX.rows)
  })

  it('draws only the rows it has climbed, the lowest first', () => {
    const half = swirlsAt(0, VORTEX.rows / 2)
    expect(half.length).toBeGreaterThan(0)
    expect(half.length).toBeLessThan(swirlsAt(0).length)
    // A square hangs a little under its row on the near side: none is as high as the rows not climbed yet.
    expect(Math.max(...half.map((swirl) => -swirl.y))).toBeLessThan(VORTEX.rows / 2 + VORTEX.top * VORTEX.tilt + 1)
    expect(swirlsAt(0, 0)).toEqual([])
  })

  it('sinks back from where it was, quicker than it came, to nothing', () => {
    expect(rowsLeft(VORTEX.rows, 0)).toBe(VORTEX.rows)
    expect(rowsLeft(VORTEX.rows, VORTEX.fall / 2)).toBeLessThan(VORTEX.rows)
    expect(rowsLeft(VORTEX.rows, VORTEX.fall / 2)).toBeGreaterThan(0)
    expect(rowsLeft(VORTEX.rows, VORTEX.fall)).toBe(0)
    expect(VORTEX.fall).toBeLessThan(VORTEX.rise)
    // Left while it was still climbing, it sinks from as high as it had got, and is gone sooner.
    expect(rowsLeft(40, VORTEX.frame)).toBeLessThan(40)
    expect(rowsLeft(40, VORTEX.fall / 2)).toBe(0)
  })
})
