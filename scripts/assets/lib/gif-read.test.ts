import { describe, expect, it } from 'vitest'
import { gifBytes } from './gif.ts'
import { readGif, shownFrames } from './gif-read.ts'

/** A made-up frame of `width` by `height`: a pixel's colour from where it is, clear where `clear` says. */
function frame(width: number, height: number, seed: number, clear: (x: number, y: number) => boolean): Uint8Array {
  const pixels = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (clear(x, y)) continue
      const at = (y * width + x) * 4
      pixels.set([(x * 7 + seed) % 256, (y * 13 + seed) % 256, (x * y + seed) % 251, 255], at)
    }
  }
  return pixels
}

describe('readGif', () => {
  it('reads back every frame the writer wrote, clear pixels clear', () => {
    const first = frame(5, 4, 0, (x, y) => x === 0 || y === 3)
    const second = frame(5, 4, 40, (x) => x > 3)
    const read = readGif(gifBytes(5, 4, [{ pixels: first, delay: 7 }, { pixels: second, delay: 9 }]), 'made up')
    expect(read).toMatchObject({ width: 5, height: 4 })
    expect(read.frames.map((one) => [one.rect, one.delay, one.disposal])).toEqual([
      [{ x: 0, y: 0, width: 5, height: 4 }, 7, 'clear'],
      [{ x: 0, y: 0, width: 5, height: 4 }, 9, 'clear'],
    ])
    expect(read.frames[0]?.pixels).toEqual(first)
    expect(read.frames[1]?.pixels).toEqual(second)
  })

  it('reads a picture whose codes outgrow the table and start it again', () => {
    // 255 colours over 64 by 64 pixels in no repeating order: the writer clears its table at 4096 codes.
    const pixels = new Uint8Array(64 * 64 * 4)
    for (let at = 0; at < 64 * 64; at++) {
      const colour = (at * 97 + (at >> 6) * 31) % 255
      pixels.set([colour, 255 - colour, (colour * 3) % 256, 255], at * 4)
    }
    expect(readGif(gifBytes(64, 64, [{ pixels, delay: 0 }]), 'made up').frames[0]?.pixels).toEqual(pixels)
  })

  it('keeps where a smaller frame is drawn on the screen', () => {
    const bytes = gifBytes(2, 2, [{ pixels: frame(2, 2, 3, () => false), delay: 0 }])
    // The same image laid on a screen of 6 by 5, at (3, 2): the screen's size and the image descriptor's corner written in.
    const moved = bytes.slice()
    moved.set([6, 0, 5, 0], 6)
    const descriptor = moved.findIndex((byte, at) => byte === 0x2c && moved[at + 5] === 2 && moved[at + 7] === 2)
    moved.set([3, 0, 2, 0], descriptor + 1)
    const read = readGif(moved, 'made up')
    expect(read.frames[0]?.rect).toEqual({ x: 3, y: 2, width: 2, height: 2 })
    const [shown] = shownFrames(read)
    expect(shown?.pixels[(2 * 6 + 3) * 4 + 3]).toBe(255)
    expect(shown?.pixels[(1 * 6 + 3) * 4 + 3]).toBe(0)
  })

  it('refuses what is not a GIF', () => {
    expect(() => readGif(Uint8Array.from([1, 2, 3]), 'made up')).toThrow('not a GIF')
  })
})

describe('shownFrames', () => {
  it('clears a frame cleared after it before drawing the next', () => {
    const left = frame(2, 1, 1, (x) => x === 1)
    const right = frame(2, 1, 2, (x) => x === 0)
    const [one, two] = shownFrames(readGif(gifBytes(2, 1, [{ pixels: left, delay: 1 }, { pixels: right, delay: 1 }]), 'made up'))
    expect([one?.pixels[3], one?.pixels[7]]).toEqual([255, 0])
    expect([two?.pixels[3], two?.pixels[7]]).toEqual([0, 255])
  })
})
