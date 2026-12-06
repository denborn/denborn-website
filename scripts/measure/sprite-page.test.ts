import { describe, expect, it } from 'vitest'
import { type SpriteMeasure, movedSince } from './sprite-page.ts'

/** A made-up measure: one Pokémon in one place, its box and its scale. */
function measure(place: string, x: number, scale = 1, screenKind = 'scene'): SpriteMeasure {
  return {
    member: 'made-up',
    place,
    screen: 'a screen',
    url: '/sprites/gen5ani/made-up.gif',
    expected: true,
    natural: { width: 10, height: 10 },
    box: { x, y: 5, width: 10 * scale, height: 10 * scale },
    scale,
    inScreen: true,
    screenLabel: 'Made up',
    screenKind,
  }
}

describe('movedSince', () => {
  it('says nothing of a place that must not move and has not', () => {
    expect(movedSince([measure('fight', 4)], [measure('fight', 4.005)])).toEqual([])
  })

  it('names a place that must not move and has, or is no longer drawn', () => {
    expect(movedSince([measure('fight', 4)], [measure('fight', 6)])).toHaveLength(1)
    expect(movedSince([measure('fight', 4, 1.5)], [measure('fight', 4, 1)])).toHaveLength(1)
    expect(movedSince([measure('encounter-scene', 4)], [])).toEqual([expect.stringContaining('no longer drawn')])
  })

  it('holds the wandering plain to its size, not to the spot it picked', () => {
    expect(movedSince([measure('plain', 4)], [measure('plain', 9)])).toEqual([])
    expect(movedSince([measure('plain', 4)], [measure('plain', 4, 2)])).toHaveLength(1)
  })

  it('lets the places that are to change move, and the list only on its top screen is held', () => {
    expect(movedSince([measure('creation', 4)], [measure('creation', 9)])).toEqual([])
    expect(movedSince([measure('list', 4, 1, 'den')], [measure('list', 9, 1, 'den')])).toEqual([])
    expect(movedSince([measure('list', 4, 1, 'scene')], [measure('list', 4, 2, 'scene')])).toHaveLength(1)
  })
})
