import { describe, expect, it } from 'vitest'
import { CHANGE, CLOUDS, GIANT, cameraMoveOf, changeAt, cloudsAt, glowAt, motesAt, wideAt } from './dynamax'

describe('a giant\'s clouds (decisions 267 and 276)', () => {
  it('go round its head a third of a turn apart, behind it on the far half of their turn', () => {
    const clouds = cloudsAt(0, 96, false)
    expect(clouds).toHaveLength(CLOUDS.clouds)
    // At their start: one at the oval's right end, the others a third and two thirds on.
    expect(clouds.map((cloud) => cloud.behind)).toEqual([false, true, false])
    for (const cloud of clouds) expect(Math.abs(cloud.y - GIANT.oval.under)).toBeLessThanOrEqual(GIANT.oval.height / 2)
  })

  it('never strike two at once, and strike at most three times a second (decision 479)', () => {
    let strokes = 0
    let litBefore = [false, false, false]
    for (let ms = 0; ms < 3200; ms += 5) {
      const lit = cloudsAt(ms / 1000, 96, false).map((cloud) => cloud.lit)
      expect(lit.filter(Boolean).length).toBeLessThanOrEqual(1)
      strokes += lit.filter((now, cloud) => now && !litBefore[cloud]).length
      litBefore = lit
    }
    expect(strokes).toBeLessThanOrEqual(3 * 3.2)
  })

  it('stand still where their turn starts with less motion, and nothing flashes or climbs', () => {
    expect(cloudsAt(1.7, 96, true)).toEqual(cloudsAt(0, 96, true))
    expect(cloudsAt(1.7, 96, true).some((cloud) => cloud.lit || cloud.frame !== 0)).toBe(false)
    expect(motesAt(1.7, 96, 96, true)).toEqual([])
    expect(glowAt(0.9, true)).toBe(1)
  })

  it('go round an oval never narrower than its least, for a small picture', () => {
    const across = (width: number) => Math.max(...cloudsAt(0, width, true).map((cloud) => Math.abs(cloud.x))) * 2
    expect(across(20)).toBe(GIANT.oval.least)
    expect(across(200)).toBe(Math.round(200 * GIANT.oval.reach))
  })
})

describe('the motes past a giant', () => {
  it('climb from its feet, no higher than its picture', () => {
    for (let ms = 0; ms < 2000; ms += 40) {
      for (const mote of motesAt(ms / 1000, 96, 80, false)) {
        expect(mote.y).toBeLessThanOrEqual(0)
        expect(-mote.y).toBeLessThanOrEqual(80)
      }
    }
  })
})

describe('a Dynamax beginning and ending', () => {
  const at = (giant: boolean, steps = 80) => Array.from({ length: steps + 1 }, (_, i) => changeAt(giant, (i / steps) * (giant ? CHANGE.grows : CHANGE.shrinks), false))

  it('grows from its size to a giant\'s and never back, in held steps, its clouds coming down only once it is grown', () => {
    const growing = at(true)
    expect(growing[0]).toMatchObject({ size: 1, cloudsAbove: undefined })
    expect(growing.at(-1)).toEqual({ size: GIANT.size, pink: 0, glow: 1, cloudsAbove: 0, before: false })
    for (const [before, now] of growing.slice(1).map((now, i) => [growing[i], now] as const)) expect(now.size).toBeGreaterThanOrEqual(before?.size ?? 0)
    expect(new Set(growing.map((one) => one.size)).size).toBe(4)
    for (const one of growing) if (one.cloudsAbove !== undefined) expect(one.size).toBe(GIANT.size)
    // Its new picture comes under the pink at its height, before it grows.
    for (const one of growing) if (one.before) expect(one.size).toBe(1)
    expect(growing.find((one) => !one.before)?.pink).toBe(1)
  })

  it('takes its clouds away before it comes back to its size, and leaves nothing behind', () => {
    const ending = at(false)
    expect(ending[0]).toMatchObject({ size: GIANT.size, glow: 1 })
    expect(ending.at(-1)).toEqual({ size: 1, pink: 0, glow: 0, cloudsAbove: undefined, before: false })
    for (const one of ending) if (one.size < GIANT.size) expect(one.cloudsAbove).toBeUndefined()
    for (const one of ending) if (one.before) expect(one.size).toBe(GIANT.size)
    expect(ending.find((one) => !one.before)?.pink).toBe(1)
  })

  it('is as it ends at once with less motion, and so for one first seen long after', () => {
    expect(changeAt(true, 0, true)).toEqual(changeAt(true, Infinity, false))
    expect(changeAt(false, 0, true)).toEqual(changeAt(false, Infinity, false))
  })
})

describe('the camera pulled back for a giant', () => {
  it('pulls back once the Pokémon has grown, and comes in before it shrinks', () => {
    const grows = cameraMoveOf('grows')
    const grown = Array.from({ length: 200 }, (_, i) => (i / 200) * CHANGE.grows).find((t) => changeAt(true, t, false).size === GIANT.size) ?? 0
    expect(wideAt(1, 1.6, grown - 0.01, grows, false)).toBe(1)
    expect(wideAt(1, 1.6, CHANGE.grows, grows, false)).toBeCloseTo(1.6, 9)
    const shrinks = cameraMoveOf('shrinks')
    const shrinking = Array.from({ length: 200 }, (_, i) => (i / 200) * CHANGE.shrinks).find((t) => changeAt(false, t, false).size < GIANT.size) ?? 0
    expect(wideAt(1.6, 1, shrinking, shrinks, false)).toBeCloseTo(1, 9)
  })

  it('moves eased from where it was, and at once with less motion', () => {
    const move = { delay: 0, length: 1 }
    expect(wideAt(1, 1.6, 0, move, false)).toBe(1)
    expect(wideAt(1, 1.6, 0.5, move, false)).toBeCloseTo(1.3, 9)
    expect(wideAt(1.6, 1, 0, move, true)).toBe(1)
    expect(wideAt(1, 1.6, Infinity, cameraMoveOf('none'), false)).toBeCloseTo(1.6, 9)
  })
})
