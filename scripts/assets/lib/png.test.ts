import { crc32, deflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { blank, pixelAt, pngBytes, pngPicture, resized, setPixel, trimmed } from './png.ts'

/** A made-up PNG of the header, palette, transparency and filtered rows given. */
function png(width: number, height: number, depth: number, kind: number, rows: number[][], palette: number[] = [], clear: number[] = []): Uint8Array {
  const chunk = (type: string, body: Uint8Array): Buffer => {
    const out = Buffer.alloc(body.length + 12)
    out.writeUInt32BE(body.length, 0)
    out.write(type, 4, 'latin1')
    out.set(body, 8)
    out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8)
    return out
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([depth, kind, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    ...(palette.length ? [chunk('PLTE', Uint8Array.from(palette))] : []),
    ...(clear.length ? [chunk('tRNS', Uint8Array.from(clear))] : []),
    chunk('IDAT', deflateSync(Uint8Array.from(rows.flat()))),
    chunk('IEND', new Uint8Array()),
  ])
}

describe('a PNG read', () => {
  it('reads a palette of 4 bits, two pixels a byte, the highest first, through the filters', () => {
    const palette = [0, 0, 0, 255, 0, 0, 0, 255, 0]
    // Indices 1 2 0 on the first row, unfiltered; 2 1 1 on the second, filtered by the byte above ("up").
    const rows = [
      [0, 0x12, 0x00],
      [2, 0x21 - 0x12, 0x10 - 0x00],
    ]
    const picture = pngPicture(png(3, 2, 4, 3, rows, palette, [0]), 'made-up')
    expect([...picture.pixels]).toEqual([
      ...[255, 0, 0, 255],
      ...[0, 255, 0, 255],
      ...[0, 0, 0, 0],
      ...[0, 255, 0, 255],
      ...[255, 0, 0, 255],
      ...[255, 0, 0, 255],
    ])
  })

  it('reads back the RGBA it writes', () => {
    const picture = { width: 2, height: 1, pixels: Uint8Array.from([1, 2, 3, 255, 9, 8, 7, 0]) }
    expect(pngPicture(pngBytes(picture), 'written')).toEqual(picture)
  })

  it('refuses a depth it does not read', () => {
    expect(() => pngPicture(png(1, 1, 16, 6, [[0, 0, 0, 0, 0, 0, 0, 0, 0]]), 'deep')).toThrow()
  })

  it('cuts a picture down to what is seen of it, and leaves one wholly clear as it is', () => {
    const picture = blank(6, 5)
    setPixel(picture, 2, 1, [10, 20, 30, 255])
    setPixel(picture, 4, 3, [40, 50, 60, 1])
    const seen = trimmed(picture)
    expect([seen.width, seen.height]).toEqual([3, 3])
    expect([...seen.pixels.subarray(0, 4)]).toEqual([10, 20, 30, 255])
    expect(trimmed(blank(4, 4)).width).toBe(4)
  })
})

describe('resized', () => {
  it('draws each pixel from the nearest of the picture, larger or smaller', () => {
    const picture = blank(2, 1)
    setPixel(picture, 1, 0, [9, 9, 9, 255])
    const doubled = resized(picture, 4, 2)
    expect([0, 1, 2, 3].map((x) => pixelAt(doubled, x, 1)[0])).toEqual([0, 0, 9, 9])
    expect(pixelAt(resized(doubled, 2, 1), 1, 0)).toEqual([9, 9, 9, 255])
  })
})
