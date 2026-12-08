import { describe, expect, it } from 'vitest'
import { DEFAULT_CAMERA, SINGLE_POSITIONS, onScreen } from '../animations/bw/camera'
import type { Vec } from '../animations/bw/fixed'
import { COMMAND_ZOOM, clipZ, depthSlack, flatClipZ, groundQuad, pokemonQuad, projection, view, widened } from './projection'

/** A world point (4096ths) through the scene's matrices, in DS pixels. */
function throughMatrices(point: Vec, camera = DEFAULT_CAMERA, wide = 1): { x: number; y: number } {
  const v = view(camera)
  const p = projection(wide)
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

describe('the camera pulled back for a giant', () => {
  it('draws the world smaller about the screen\'s middle, as a widened quad is drawn', () => {
    const wide = 1.3
    const picture = { key: 'p', width: 40, height: 30, origin: { x: 20, y: 30 } }
    for (const side of [0, 1] as const) {
      const world = throughMatrices(SINGLE_POSITIONS[side], DEFAULT_CAMERA, wide)
      const plain = throughMatrices(SINGLE_POSITIONS[side], DEFAULT_CAMERA)
      const quad = pokemonQuad(side, picture, DEFAULT_CAMERA, undefined)
      // The point the Pokémon is held by, on its quad's bottom edge, moves with the world.
      const [left, bottom] = widened(quad, wide).corners[3] ?? [0, 0]
      const [plainLeft, plainBottom] = quad.corners[3] ?? [0, 0]
      expect(world.x - 128).toBeCloseTo((plain.x - 128) / wide, 6)
      expect(world.y - 96).toBeCloseTo((plain.y - 96) / wide, 6)
      expect(left).toBeCloseTo(plainLeft / wide, 9)
      expect(bottom).toBeCloseTo(plainBottom / wide, 9)
    }
    expect(widened(pokemonQuad(1, picture, DEFAULT_CAMERA, undefined), 1)).toEqual(pokemonQuad(1, picture, DEFAULT_CAMERA, undefined))
  })
})

describe('a picture laid on the ground', () => {
  it('has its corners where the camera puts those points of the ground, its middle on the middle given', () => {
    const centre = [0.5, 0.4, -12] as const
    for (const camera of [DEFAULT_CAMERA, COMMAND_ZOOM]) {
      const quad = groundQuad('made-up', centre, 2, camera)
      const corners: Vec[] = [[-2, -2], [2, -2], [2, 2], [-2, 2]].map(([dx = 0, dz = 0]): Vec => [(centre[0] + dx) * 4096, centre[1] * 4096, (centre[2] + dz) * 4096])
      quad.corners.forEach(([x, y], at) => {
        const expected = onScreen(corners[at] ?? [0, 0, 0], camera)
        expect((x + 1) * 128).toBeCloseTo(expected.x, 6)
        expect((1 - y) * 96).toBeCloseTo(expected.y, 6)
      })
      expect(quad.world).toBe(true)
      // Each corner carries its depth, for its picture to be spread with the perspective.
      quad.depths?.forEach((depth, at) => expect(depth).toBeCloseTo(onScreen(corners[at] ?? [0, 0, 0], camera).depth, 6))
      expect(quad.depths).toHaveLength(4)
    }
  })
})

describe('how much nearer the world may be than a picture on the ground', () => {
  it('is what its depth changes over a pixel, half again, for the ground seen nearly edge on; nothing for a picture all at one depth', () => {
    const ground = groundQuad('made-up', [0, 0.1, -12], 4, DEFAULT_CAMERA)
    const [farX = 0, farY = 0, farZ = 0] = ground.corners[1] ?? []
    const [nearX = 0, nearY = 0, nearZ = 0] = ground.corners[2] ?? []
    // One of its edges, the one going away from the camera: its depth over its pixels, at least.
    expect(depthSlack(ground)).toBeGreaterThanOrEqual((1.5 * Math.abs(nearZ - farZ)) / 2 / Math.hypot((nearX - farX) * 128, (nearY - farY) * 96))
    expect(depthSlack(ground)).toBeGreaterThan(0)
    expect(depthSlack(pokemonQuad(1, { key: 'p', width: 40, height: 30, origin: { x: 20, y: 30 } }, DEFAULT_CAMERA, undefined))).toBe(0)
  })
})
