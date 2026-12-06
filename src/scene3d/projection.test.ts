import { describe, expect, it } from 'vitest'
import { DEFAULT_CAMERA, SINGLE_POSITIONS, onScreen } from '../animations/bw/camera'
import type { Vec } from '../animations/bw/fixed'
import { COMMAND_ZOOM, clipZ, flatClipZ, pokemonQuad, projection, view } from './projection'

/** A world point (4096ths) through the scene's matrices, in DS pixels. */
function throughMatrices(point: Vec, camera = DEFAULT_CAMERA): { x: number; y: number } {
  const v = view(camera)
  const p = projection()
  const world = [point[0] / 4096, point[1] / 4096, point[2] / 4096, 1]
  const apply = (m: number[], a: number[]): number[] => [0, 1, 2, 3].map((r) => [0, 1, 2, 3].reduce((sum, c) => sum + (m[c * 4 + r] ?? 0) * (a[c] ?? 0), 0))
  const clip = apply(p, apply(v, world))
  const w = clip[3] ?? 1
  return { x: (((clip[0] ?? 0) / w + 1) * 256) / 2, y: ((1 - (clip[1] ?? 0) / w) * 192) / 2 }
}

describe('one world, one camera, one projection', () => {
  it.each([DEFAULT_CAMERA, COMMAND_ZOOM])('puts a world point where the camera code puts it on the screen', (camera) => {
    for (const point of [...SINGLE_POSITIONS, [0x2000, 0, -0x30000] as Vec]) {
      const expected = onScreen(point, camera)
      const got = throughMatrices(point, camera)
      expect(got.x).toBeCloseTo(expected.x, 6)
      expect(got.y).toBeCloseTo(expected.y, 6)
    }
  })

  it('stands a Pokémon at rest by its point, a DS pixel to a pixel far and two near (decision 501)', () => {
    const picture = { key: 'p', width: 40, height: 30, origin: { x: 20, y: 30 } }
    for (const side of [0, 1] as const) {
      const quad = pokemonQuad(side, picture, COMMAND_ZOOM, undefined)
      const at = onScreen(SINGLE_POSITIONS[side], COMMAND_ZOOM)
      const [left, top] = quad.corners[0] ?? [0, 0]
      const [right] = quad.corners[1] ?? [0, 0]
      expect(((right - left) * 128) / picture.width).toBeCloseTo(side === 0 ? 2 : 1, 6)
      // The point it is held by lands on its place.
      expect((left + 1) * 128 + 20 * (side === 0 ? 2 : 1)).toBeCloseTo(at.x, 6)
      expect((1 - top) * 96 + 30 * (side === 0 ? 2 : 1)).toBeCloseTo(at.y, 6)
      expect(quad.world).toBe(false)
    }
  })

  it('draws a Pokémon at rest in front of everything in perspective but what nearly touches the camera (decision 510)', () => {
    // A single battle's Pokémon are 10 to 40 units from the camera; the near plane is at 1.
    for (const pokemon of [10, 15, 31, 40]) for (const other of [1.25, 5, 30, 500]) expect(flatClipZ(pokemon)).toBeLessThan(clipZ(other))
  })
})
