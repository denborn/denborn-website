import { describe, expect, it } from 'vitest'
import { TRAP, areaOf, stepsOf } from './trap'

const WIDTH = 256
const HEIGHT = 192

/** Whether a point is in a polygon with no dent, its edge included. */
function holds(polygon: readonly { x: number; y: number }[], x: number, y: number): boolean {
  let turn = 0
  for (const [index, corner] of polygon.entries()) {
    const next = polygon[(index + 1) % polygon.length] ?? corner
    const side = Math.sign((next.x - corner.x) * (y - corner.y) - (next.y - corner.y) * (x - corner.x))
    if (side === 0) continue
    if (turn !== 0 && side !== turn) return false
    turn = side
  }
  return polygon.length >= 3
}

describe('the slabs of a fight taking a screen', () => {
  const steps = stepsOf(WIDTH, HEIGHT)

  it('has a slab for each moment, each one taking something', () => {
    expect(steps).toHaveLength(TRAP.at.length)
    for (const { slab } of steps) expect(areaOf(slab)).toBeGreaterThan(0)
  })

  it('covers the screen with its slabs, none over another', () => {
    const whole = steps.reduce((sum, { slab }) => sum + areaOf(slab), 0)
    expect(whole).toBeCloseTo(WIDTH * HEIGHT, 3)
  })

  it('shows, with its covers laid one over the other, exactly the slabs closed so far', () => {
    for (let y = 2.5; y < HEIGHT; y += 7) {
      for (let x = 2.5; x < WIDTH; x += 7) {
        // The slab the point is in closes it: no cover shows it sooner, and that slab's cover does.
        const closes = steps.findIndex(({ slab }) => holds(slab, x, y))
        expect(closes, `${x} ${y}`).toBeGreaterThanOrEqual(0)
        const covered = steps.findIndex(({ cover }) => holds(cover, x, y))
        expect(covered, `${x} ${y}`).toBe(closes)
      }
    }
  })

  it('closes from the outside in: what is still open after each step is round the middle, and smaller', () => {
    const last = steps.at(-1)?.slab ?? []
    expect(holds(last, WIDTH / 2, HEIGHT / 2)).toBe(true)
    // The four corners of the screen are closed before its middle.
    for (const [x, y] of [
      [1, 1],
      [WIDTH - 1, 1],
      [1, HEIGHT - 1],
      [WIDTH - 1, HEIGHT - 1],
    ] as const) {
      expect(steps.findIndex(({ slab }) => holds(slab, x, y))).toBeLessThan(steps.length - 1)
    }
  })

  it('closes its slabs in order, the first at once and the last at the end', () => {
    expect(TRAP.at[0]).toBe(0)
    for (let index = 1; index < TRAP.at.length; index++) expect(TRAP.at[index]).toBeGreaterThan(TRAP.at[index - 1] ?? 1)
    expect(TRAP.at.at(-1)).toBeLessThanOrEqual(1)
  })
})
