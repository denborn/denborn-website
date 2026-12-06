import { describe, expect, it } from 'vitest'
import { decodeGif, frameAt } from './gif'

/**
 * A GIF of `width` × 1 pixels, each frame its colour indices, written with a clear code before every pixel so that every
 * code stays 3 bits (minimum code size 2): the simplest stream a decoder must read.
 */
function gif(width: number, frames: { indices: number[]; delay: number; transparent?: number; disposal?: number }[]): Uint8Array {
  const bytes: number[] = Array.from({ length: 6 }, (_, i) => 'GIF89a'.charCodeAt(i))
  bytes.push(width, 0, 1, 0, 0x81, 0, 0)
  // Four colours: black, red, green, blue.
  bytes.push(0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255)
  for (const frame of frames) {
    const packed = ((frame.disposal ?? 0) << 2) | (frame.transparent === undefined ? 0 : 1)
    bytes.push(0x21, 0xf9, 4, packed, (frame.delay / 10) & 0xff, 0, frame.transparent ?? 0, 0)
    bytes.push(0x2c, 0, 0, 0, 0, width, 0, 1, 0, 0, 2)
    const codes = [...frame.indices.flatMap((index) => [4, index]), 5]
    const data: number[] = []
    let held = 0
    let bits = 0
    for (const code of codes) {
      held |= code << bits
      bits += 3
      while (bits >= 8) {
        data.push(held & 0xff)
        held >>= 8
        bits -= 8
      }
    }
    if (bits > 0) data.push(held)
    bytes.push(data.length, ...data, 0)
  }
  bytes.push(0x3b)
  return new Uint8Array(bytes)
}

const rgba = (pixels: Uint8ClampedArray, x: number): number[] => [...pixels.slice(x * 4, x * 4 + 4)]

describe('decodeGif', () => {
  it('reads each frame’s colours and delay', () => {
    const { width, height, frames } = decodeGif(gif(3, [{ indices: [1, 2, 3], delay: 80 }]))
    expect([width, height, frames.length]).toEqual([3, 1, 1])
    expect(frames[0]?.delay).toBe(80)
    const pixels = frames[0]?.pixels ?? new Uint8ClampedArray()
    expect([rgba(pixels, 0), rgba(pixels, 1), rgba(pixels, 2)]).toEqual([[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255]])
  })

  it('keeps what a transparent pixel lets through, and clears a frame its disposal says to', () => {
    const { frames } = decodeGif(
      gif(2, [
        { indices: [1, 1], delay: 50, disposal: 1 },
        { indices: [0, 2], delay: 50, transparent: 0, disposal: 2 },
        { indices: [0, 0], delay: 50, transparent: 0 },
      ]),
    )
    const [, second, third] = frames.map((frame) => frame.pixels)
    expect([rgba(second ?? new Uint8ClampedArray(), 0), rgba(second ?? new Uint8ClampedArray(), 1)]).toEqual([[255, 0, 0, 255], [0, 255, 0, 255]])
    expect([rgba(third ?? new Uint8ClampedArray(), 0), rgba(third ?? new Uint8ClampedArray(), 1)]).toEqual([[0, 0, 0, 0], [0, 0, 0, 0]])
  })

  it('refuses what is not a GIF', () => {
    expect(() => decodeGif(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0]))).toThrow()
  })
})

describe('frameAt', () => {
  const frames = [{ delay: 100 }, { delay: 50 }, { delay: 100 }]
  it('finds the frame showing, looping', () => {
    expect([0, 99, 100, 149, 150, 249, 250].map((ms) => frameAt(frames, ms))).toEqual([0, 0, 1, 1, 2, 2, 0])
  })
})
