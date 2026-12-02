import { describe, expect, it } from 'vitest'
import { HALO, drawnAt, haloOver, ovalLine, ringsAt } from './halo'

const den = { halfWide: 60, halfTall: 27 }

describe('the halos round the den', () => {
  it('starts with one ring at the rocks, whole', () => {
    expect(ringsAt(0, den)).toEqual([{ across: den.halfWide + HALO.from.x, down: den.halfTall + HALO.from.y, thin: 0, fresh: true }])
    // Only the ring that has just left is at its brightest.
    expect(ringsAt(HALO.life - 1, den).filter((ring) => ring.fresh)).toHaveLength(0)
  })

  it('sends a ring out at each beat, each wider and no less thin than the one that left after it', () => {
    for (let elapsed = 0; elapsed <= HALO.life * 3; elapsed += HALO.frame) {
      const rings = ringsAt(elapsed, den)
      expect(rings.length).toBeGreaterThan(0)
      expect(rings.length).toBeLessThanOrEqual(Math.ceil(HALO.life / HALO.every))
      for (const [index, ring] of rings.entries()) {
        const next = rings[index + 1]
        expect(ring.across).toBeLessThanOrEqual(den.halfWide + HALO.to.x)
        expect(ring.down).toBeLessThanOrEqual(den.halfTall + HALO.to.y)
        if (!next) continue
        expect(ring.across).toBeGreaterThan(next.across)
        expect(ring.thin).toBeGreaterThanOrEqual(next.thin)
      }
    }
  })

  it('lets no ring leave once let go, and thins those out until none is left', () => {
    const letGo = HALO.every * 4 + 10
    const before = ringsAt(letGo - 1, den).length
    expect(ringsAt(letGo, den, letGo).length).toBeLessThanOrEqual(before)
    expect(haloOver(letGo - 1, den, letGo)).toBe(false)
    expect(haloOver(letGo + HALO.fade * 3, den, letGo)).toBe(true)
    // Never over while they are still wanted.
    expect(haloOver(HALO.life * 5, den, undefined)).toBe(false)
  })

  it('draws an oval as one line with no gap, the same on its four sides', () => {
    for (const [across, down] of [
      [64, 30],
      [106, 48],
      [9, 4],
    ] as const) {
      const line = ovalLine(across, down)
      const at = new Set(line.map(({ x, y }) => `${x} ${y}`))
      expect(at.size).toBe(line.length)
      for (const { x, y } of line) {
        expect(Math.abs(x)).toBeLessThanOrEqual(across)
        expect(Math.abs(y)).toBeLessThanOrEqual(down)
        expect(at.has(`${-x} ${y}`) && at.has(`${x} ${-y}`)).toBe(true)
        // Every pixel touches another one of the line, by a side or a corner.
        const touches = [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => (dx !== 0 || dy !== 0) && at.has(`${x + dx} ${y + dy}`)))
        expect(touches).toBe(true)
      }
      expect(at.has(`${across} 0`) && at.has(`0 ${down}`)).toBe(true)
    }
  })

  it('keeps one pixel in two of a thinned line, then one in four', () => {
    const line = ovalLine(64, 30)
    const kept = (thin: 0 | 1 | 2): number => line.filter((pixel) => drawnAt(pixel, thin)).length
    expect(kept(0)).toBe(line.length)
    expect(kept(1)).toBeLessThan(kept(0))
    expect(kept(2)).toBeLessThan(kept(1))
    expect(kept(2)).toBeGreaterThan(0)
  })
})
