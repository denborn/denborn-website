import { describe, expect, it } from 'vitest'
import { BURST, burstAt, burstOver, edgeAt, farOf, reachAt, recedesAt } from './burst'

/** A screen's worth of points round a pit, in pixels of the scene, and how far its farthest corner is. */
const SPAN = { left: -106, right: 104, top: -110, bottom: 38 }
const FARTHEST = Math.max(farOf(SPAN.left, SPAN.top), farOf(SPAN.right, SPAN.top), farOf(SPAN.left, SPAN.bottom), farOf(SPAN.right, SPAN.bottom))

function everyPoint(visit: (across: number, down: number) => void): void {
  for (let down = SPAN.top; down <= SPAN.bottom; down += 3) {
    for (let across = SPAN.left; across <= SPAN.right; across += 3) visit(across, down)
  }
}

describe('the burst over the den', () => {
  it('spreads from nothing to past the corners, and never draws back while it surges', () => {
    expect(reachAt(0)).toBe(0)
    let before = 0
    for (let elapsed = 0; elapsed <= BURST.surge + 400; elapsed += BURST.frame) {
      const reach = reachAt(elapsed)
      expect(reach).toBeGreaterThanOrEqual(before)
      before = reach
    }
    expect(before).toBe(1 + BURST.past)
  })

  it('draws back from past the corners to nothing, and is then over', () => {
    expect(reachAt(5000, 0)).toBe(1 + BURST.past)
    let before = Infinity
    for (let receding = 0; receding <= BURST.recede; receding += BURST.frame) {
      const reach = reachAt(5000, receding)
      expect(reach).toBeLessThanOrEqual(before)
      before = reach
    }
    expect(reachAt(5000, BURST.recede)).toBe(0)
    expect(burstOver(BURST.recede)).toBe(true)
    expect(burstOver(BURST.recede - 1)).toBe(false)
    expect(burstOver(undefined)).toBe(false)
  })

  it('stays its least time however soon it is let go, and no longer once that is past', () => {
    expect(recedesAt(1000, 1010)).toBe(1000 + BURST.least)
    expect(recedesAt(1000, 1000 + BURST.least + 700)).toBe(1000 + BURST.least + 700)
    // Its least time is long enough for the front to have reached the corners.
    expect(BURST.least).toBeGreaterThanOrEqual(BURST.surge)
  })

  it('covers every point of the screen once the front is past the corners, at any moment', () => {
    const reach = reachAt(BURST.surge)
    for (const seconds of [0, 0.37, 1.9, 12.4]) {
      everyPoint((across, down) => {
        expect(edgeAt(across, down, FARTHEST, seconds)).toBeLessThan(reach)
        expect(burstAt(across, down, FARTHEST, reach, seconds)).toBeDefined()
      })
    }
  })

  it('covers nothing before it bursts and once it has drawn back, and starts from the pit', () => {
    everyPoint((across, down) => {
      if (farOf(across, down) / FARTHEST > BURST.ragged) expect(burstAt(across, down, FARTHEST, 0, 0.5)).toBeUndefined()
    })
    // A little way in, the pit is covered and the corners are not.
    const early = reachAt(BURST.surge / 6)
    expect(burstAt(0, 0, FARTHEST, early, 0.08)).toBeDefined()
    expect(burstAt(SPAN.left, SPAN.top, FARTHEST, early, 0.08)).toBeUndefined()
  })

  it('is at its palest along the front', () => {
    const reach = 0.5
    let along = 0
    everyPoint((across, down) => {
      const edge = edgeAt(across, down, FARTHEST, 0.2)
      if (edge >= reach || reach - edge >= BURST.edge) return
      along++
      expect(burstAt(across, down, FARTHEST, reach, 0.2)).toBe(3)
    })
    expect(along).toBeGreaterThan(0)
  })
})
