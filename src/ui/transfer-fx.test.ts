import { describe, expect, it } from 'vitest'
import { TRANSFER } from './motion'
import { DATA, asideOf, comingAt, fallLeft, goingAt, goingLength, startOf, streakRow, wayOut } from './transfer-fx'

const COMING = ['drop', 'stream', 'compile', 'scan', 'flash'] as const
const comingLength = COMING.reduce((total, part) => total + TRANSFER[part] * 1000, 0)

describe('a character coming in as data', () => {
  it('goes through its parts in order, each from its start to its end, and has come once they are over', () => {
    const seen: string[] = []
    for (let elapsed = 0; elapsed < comingLength; elapsed += 10) {
      const at = comingAt(elapsed)
      expect(at).toBeDefined()
      if (!at) continue
      expect(at.share).toBeGreaterThanOrEqual(0)
      expect(at.share).toBeLessThan(1)
      if (seen.at(-1) !== at.part) seen.push(at.part)
    }
    expect(seen).toEqual([...COMING])
    expect(comingAt(comingLength)).toBeUndefined()
  })

  it('has its squares start falling from its feet up, every one in its place by the end of the stream', () => {
    const rows = 30
    for (const chance of [0, 0.5, 0.99]) {
      expect(startOf(rows - 1, rows, chance)).toBeLessThan(startOf(0, rows, chance))
      for (let row = 0; row < rows; row++) {
        const start = startOf(row, rows, chance)
        expect(start).toBeGreaterThanOrEqual(0)
        expect(start + DATA.fall).toBeLessThanOrEqual(1)
        expect(fallLeft(1, start)).toBe(0)
      }
    }
  })

  it('has a square nowhere before it starts, then falling faster and faster into its place', () => {
    const start = 0.2
    expect(fallLeft(0.1, start)).toBeUndefined()
    expect(fallLeft(start, start)).toBe(1)
    const quarter = fallLeft(start + DATA.fall / 4, start) ?? 0
    const half = fallLeft(start + DATA.fall / 2, start) ?? 0
    const most = fallLeft(start + (DATA.fall * 3) / 4, start) ?? 0
    expect(1 - quarter).toBeLessThan(quarter - half)
    expect(quarter - half).toBeLessThan(half - most)
    expect(fallLeft(start + DATA.fall, start)).toBe(0)
  })
})

describe('a character going, into the den or back up', () => {
  it('glitches first, then its squares go, and it is gone once both are over', () => {
    for (const way of ['sink', 'up'] as const) {
      expect(goingAt(0, way)?.part).toBe('burst')
      expect(goingAt(TRANSFER.burst * 1000 + 1, way)?.part).toBe('going')
      expect(goingAt(goingLength(way), way)).toBeUndefined()
    }
  })

  it('has each square stay in its place until it sets off, go faster and faster, and be gone at the end', () => {
    for (const order of [0, 0.4, 1]) {
      expect(wayOut(0, order)).toBe(0)
      expect(wayOut(1, order)).toBeUndefined()
    }
    // The first to set off goes over the first half of the way: a quarter in it has gone a quarter as far as halfway through.
    const quarter = wayOut(0.125, 0) ?? 1
    const half = wayOut(0.25, 0) ?? 1
    expect(quarter).toBeGreaterThan(0)
    expect(quarter).toBeCloseTo(half / 4, 9)
    expect(wayOut(0.3, 1)).toBe(0)
  })
})

describe('its glitches and the streaks in the light', () => {
  it('throws a band aside by at least one pixel and at most the most, or not at all', () => {
    for (let tick = 0; tick < 200; tick++) {
      expect(asideOf(tick % 13, tick, 0)).toBe(0)
      const aside = asideOf(tick % 13, tick, 1)
      expect(Math.abs(aside)).toBeGreaterThanOrEqual(1)
      expect(Math.abs(aside)).toBeLessThanOrEqual(DATA.aside)
    }
  })

  it('keeps every streak within the light, going down as the time goes on', () => {
    const rows = 120
    for (let elapsed = 0; elapsed < 3000; elapsed += 37) {
      const row = streakRow(2, elapsed, rows)
      expect(row).toBeGreaterThanOrEqual(0)
      expect(row).toBeLessThan(rows + DATA.streak)
    }
    expect(streakRow(2, 20, rows)).toBeGreaterThan(streakRow(2, 0, rows))
  })
})
