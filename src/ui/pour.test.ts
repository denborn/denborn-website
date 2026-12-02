import { describe, expect, it } from 'vitest'
import { POUR, POUR_OPENING, clearingAt, frontAt, letsGoAt, pouringAt, toneOf } from './pour'

const COLUMNS = Array.from({ length: POUR.columns }, (_, column) => column)
const ROWS = Array.from({ length: POUR.rows }, (_, row) => row)
/** Each moment the light is drawn at while it pours, but for the first and the last. */
const DRAWN_AT = Array.from({ length: Math.ceil(POUR.fall / POUR.frame) - 1 }, (_, nth) => (nth + 1) * POUR.frame)

describe('the den’s light pouring down a screen (decision 377)', () => {
  it('covers nothing before it pours, and every square of every column once it has fallen', () => {
    for (const column of COLUMNS) {
      expect(frontAt(column, 0)).toBe(0)
      expect(frontAt(column, POUR.fall)).toBe(POUR.rows)
      for (const row of ROWS) {
        expect(pouringAt(column, row, 0)).toBeUndefined()
        expect(pouringAt(column, row, POUR.fall)).toBe('whole')
        // Long after, should the next screen be late: still whole.
        expect(pouringAt(column, row, POUR.fall + 5000)).toBe('whole')
      }
    }
  })

  it('never draws back while it pours', () => {
    for (const column of COLUMNS) {
      let before = 0
      for (let elapsed = 0; elapsed <= POUR.fall; elapsed += 5) {
        const front = frontAt(column, elapsed)
        expect(front).toBeGreaterThanOrEqual(before)
        before = front
      }
    }
  })

  it('comes down ragged: the columns are not abreast, and none is further behind than it may be', () => {
    for (const elapsed of DRAWN_AT) {
      const fronts = COLUMNS.map((column) => frontAt(column, elapsed))
      const foremost = Math.max(...fronts)
      // The ones that have not started yet are no further behind than the front itself.
      for (const front of fronts) expect(foremost - front).toBeLessThanOrEqual(POUR.ragged)
    }
    const midway = COLUMNS.map((column) => frontAt(column, POUR.fall / 2))
    expect(new Set(midway).size).toBeGreaterThan(1)
  })

  it('leads each column by half a square, and covers whole behind it', () => {
    const elapsed = POUR.fall / 2
    for (const column of COLUMNS) {
      const front = frontAt(column, elapsed)
      for (const row of ROWS) {
        const square = pouringAt(column, row, elapsed)
        if (row < front) expect(square).toBe('whole')
        else if (row === front && front > 0) expect(square).toBe('front')
        else expect(square).toBeUndefined()
      }
    }
  })

  it('is palest in the middle and deepest at the sides, the same on both', () => {
    const tones = COLUMNS.map(toneOf)
    expect(tones).toEqual([...tones].reverse())
    const left = tones.slice(0, POUR.columns / 2)
    // Paler and paler toward the middle, in strips as wide as one another.
    expect(left).toEqual([...left].sort((one, other) => other - one))
    expect(left[0]).toBe(3)
    expect(left.at(-1)).toBe(0)
    for (const tone of [0, 1, 2, 3]) expect(left.filter((one) => one === tone)).toHaveLength(POUR.strip)
  })
})

describe('the den’s light breaking up over the screen that came', () => {
  it('is whole while it holds, and gone once it has broken up', () => {
    for (const column of COLUMNS) {
      for (const row of ROWS) {
        expect(clearingAt(column, row, 0)).toBe('whole')
        expect(clearingAt(column, row, POUR.hold - 1)).toBe('whole')
        expect(clearingAt(column, row, POUR_OPENING)).toBeUndefined()
      }
    }
  })

  it('lets each square go once: whole, then lifted, then gone, and never back', () => {
    const order = { whole: 0, lifted: 1, gone: 2 }
    for (const column of COLUMNS) {
      for (const row of ROWS) {
        let before = 0
        let lifted = false
        for (let elapsed = 0; elapsed <= POUR_OPENING; elapsed += 5) {
          const now = order[clearingAt(column, row, elapsed) ?? 'gone']
          expect(now).toBeGreaterThanOrEqual(before)
          if (now === order.lifted) lifted = true
          before = now
        }
        expect(lifted).toBe(true)
        expect(before).toBe(order.gone)
      }
    }
  })

  it('breaks up from the bottom up, each square at a moment of its own', () => {
    const mean = (row: number): number => COLUMNS.reduce((sum, column) => sum + letsGoAt(column, row), 0) / POUR.columns
    for (let row = 1; row < POUR.rows; row++) expect(mean(row)).toBeLessThan(mean(row - 1) + POUR.clear * 0.05)
    expect(mean(POUR.rows - 1)).toBeLessThan(mean(0))
    // Not row by row: along one row the squares do not all go together.
    expect(new Set(COLUMNS.map((column) => Math.round(letsGoAt(column, 0)))).size).toBeGreaterThan(POUR.columns / 2)
  })
})
