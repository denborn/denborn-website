import { describe, expect, it } from 'vitest'
import { hueShifted } from './hue.ts'
import type { Picture } from './png.ts'

const picture = (...pixels: number[][]): Picture => ({ width: pixels.length, height: 1, pixels: Uint8Array.from(pixels.flat()) })

describe("a sheet's hue shifted", () => {
  it('turns each colour round the circle of hues, leaving its alpha', () => {
    const shifted = hueShifted(picture([255, 0, 0, 255], [0, 255, 0, 128]), 120)
    expect([...shifted.pixels]).toEqual([0, 255, 0, 255, 0, 0, 255, 128])
  })

  it('counts a turn the other way, or more than a whole one, as Essentials does', () => {
    expect([...hueShifted(picture([255, 0, 0, 255]), -120).pixels]).toEqual([0, 0, 255, 255])
    expect([...hueShifted(picture([255, 0, 0, 255]), 480).pixels]).toEqual([0, 255, 0, 255])
  })

  it('leaves greys, and a whole turn, as they are', () => {
    expect([...hueShifted(picture([90, 90, 90, 255], [0, 0, 0, 0]), 77).pixels]).toEqual([90, 90, 90, 255, 0, 0, 0, 0])
    expect([...hueShifted(picture([200, 40, 10, 255]), 360).pixels]).toEqual([200, 40, 10, 255])
  })

  it('keeps saturation and value, a half turn giving the opposite colour', () => {
    expect([...hueShifted(picture([200, 100, 50, 255]), 180).pixels]).toEqual([50, 150, 200, 255])
  })
})
