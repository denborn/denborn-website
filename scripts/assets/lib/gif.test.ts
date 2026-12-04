import { describe, expect, it } from 'vitest'
import { type GifFrame, gifBytes } from './gif.ts'

/** What a GIF reader written from the format's specification makes of the bytes: each frame's RGBA and delay, and whether it loops. */
function decode(bytes: Uint8Array): { width: number; height: number; loops: boolean; frames: GifFrame[] } {
  const text = (from: number, length: number) => String.fromCharCode(...bytes.subarray(from, from + length))
  const word = (at: number) => (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8)
  if (text(0, 6) !== 'GIF89a') throw new Error('not a GIF')
  const width = word(6)
  const height = word(8)
  const packed = bytes[10] ?? 0
  const size = 1 << ((packed & 7) + 1)
  const palette = bytes.subarray(13, 13 + size * 3)
  let at = 13 + size * 3
  let loops = false
  let delay = 0
  let transparent = -1
  const frames: GifFrame[] = []
  const blocks = (): Uint8Array => {
    const parts: number[] = []
    for (let length = bytes[at++] ?? 0; length > 0; length = bytes[at++] ?? 0) {
      parts.push(...bytes.subarray(at, at + length))
      at += length
    }
    return Uint8Array.from(parts)
  }
  for (;;) {
    const kind = bytes[at++]
    if (kind === 0x3b) break
    if (kind === 0x21) {
      const label = bytes[at++]
      if (label === 0xf9) {
        const body = blocks()
        delay = (body[1] ?? 0) | ((body[2] ?? 0) << 8)
        transparent = (body[0] ?? 0) & 1 ? (body[3] ?? 0) : -1
      } else if (label === 0xff) {
        const name = String.fromCharCode(...bytes.subarray(at + 1, at + 12))
        blocks()
        if (name === 'NETSCAPE2.0') loops = true
      } else blocks()
      continue
    }
    if (kind !== 0x2c) throw new Error(`unknown block ${kind}`)
    at += 9
    const minCodeSize = bytes[at++] ?? 2
    const data = blocks()
    // The specification's decoder.
    const clear = 1 << minCodeSize
    const end = clear + 1
    let width = minCodeSize + 1
    let table: number[][] = []
    const reset = () => {
      table = Array.from({ length: end + 1 }, (_, code) => (code < clear ? [code] : []))
      width = minCodeSize + 1
    }
    reset()
    const indices: number[] = []
    let bit = 0
    let previous: number[] | undefined
    for (;;) {
      let code = 0
      for (let n = 0; n < width; n++, bit++) code |= (((data[bit >> 3] ?? 0) >> (bit & 7)) & 1) << n
      if (code === clear) {
        reset()
        previous = undefined
        continue
      }
      if (code === end) break
      const entry = code < table.length ? (table[code] ?? []) : previous ? [...previous, previous[0] ?? 0] : []
      if (previous) {
        table.push([...previous, entry[0] ?? 0])
        if (table.length === 1 << width && width < 12) width++
      }
      indices.push(...entry)
      previous = entry
    }
    const pixels = new Uint8Array(width * 0 + indices.length * 4)
    indices.forEach((index, pixel) => {
      if (index === transparent) return
      pixels.set([palette[index * 3] ?? 0, palette[index * 3 + 1] ?? 0, palette[index * 3 + 2] ?? 0, 255], pixel * 4)
    })
    frames.push({ pixels, delay })
  }
  return { width, height, loops, frames }
}

/** A made-up frame `width` by `height` whose pixel at (x, y) is the RGBA given, transparent where nothing is. */
const frame = (width: number, height: number, colour: (x: number, y: number) => readonly number[] | undefined, delay = 10): GifFrame => {
  const pixels = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pixels.set(colour(x, y) ?? [0, 0, 0, 0], (y * width + x) * 4)
  return { pixels, delay }
}

describe('a GIF written from frames', () => {
  it('shows each frame as it was, transparent where it was, for its delay, and loops', () => {
    const frames = [
      frame(5, 4, (x, y) => (x === y ? [255, 0, 0, 255] : x > y ? [0, 0, 255, 255] : undefined), 5),
      frame(5, 4, (x) => (x % 2 ? [10, 200, 30, 255] : undefined), 15),
    ]
    const read = decode(gifBytes(5, 4, frames))
    expect(read).toMatchObject({ width: 5, height: 4, loops: true })
    expect(read.frames).toEqual(frames)
  })

  it('compresses a long frame of many colours as the specification reads it, past every widening of its codes', () => {
    // 255 colours and 160 × 160 pixels: the codes grow to 12 bits and the table is cleared more than once.
    const big = frame(160, 160, (x, y) => {
      const shade = (x * 31 + y * 17) % 255
      return [shade, (shade * 3) % 256, 7, 255]
    })
    expect(decode(gifBytes(160, 160, [big])).frames).toEqual([big])
  })

  it('gives the same bytes for the same frames', () => {
    const frames = [frame(3, 3, (x, y) => (x + y === 2 ? [1, 2, 3, 255] : undefined))]
    expect(gifBytes(3, 3, frames)).toEqual(gifBytes(3, 3, frames))
  })

  it('refuses a pixel half transparent, more colours than it holds, and a frame of another size', () => {
    expect(() => gifBytes(1, 1, [frame(1, 1, () => [5, 5, 5, 128])])).toThrow()
    expect(() => gifBytes(16, 16, [frame(16, 16, (x, y) => [x, y, 1, 255])])).toThrow()
    expect(() => gifBytes(2, 2, [frame(3, 2, () => undefined)])).toThrow()
  })
})
