/**
 * Reading and writing pictures for the scripts that cut the app's own
 * pictures out of larger ones, and that convert the fan pack's (decision
 * 388). It reads the kinds of PNG those are (not interlaced; 8 bits a
 * channel, palette, grey, RGB or RGBA; or a palette of 1, 2 or 4 bits) and
 * writes RGBA.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { crc32, deflateSync, inflateSync } from 'node:zlib'

export interface Picture {
  width: number
  height: number
  /** RGBA, four bytes a pixel, row after row. */
  pixels: Uint8Array
}

export type Rgba = readonly [red: number, green: number, blue: number, alpha: number]

/** A rectangle of a picture, in its pixels. */
export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

const SIGNATURE = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)

function paeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft
  const [byLeft, byUp, byUpLeft] = [Math.abs(estimate - left), Math.abs(estimate - up), Math.abs(estimate - upLeft)]
  return byLeft <= byUp && byLeft <= byUpLeft ? left : byUp <= byUpLeft ? up : upLeft
}

export async function readPng(path: string): Promise<Picture> {
  return pngPicture(await readFile(path), path)
}

/** A PNG's picture from its bytes; `source` says which in an error. */
/** A PNG's rows, unfiltered, with what is needed to read its pixels. */
interface Decoded {
  width: number
  height: number
  kind: number
  depth: number
  channels: number
  palette: Uint8Array | undefined
  clear: Uint8Array | undefined
  lines: Uint8Array
  stride: number
}

function decode(bytes: Uint8Array, source: string): Decoded {
  const file = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (!SIGNATURE.every((byte, index) => file[index] === byte)) throw new Error(`${source} is not a PNG`)
  let width = 0
  let height = 0
  let kind = 0
  let depth = 8
  let palette: Uint8Array | undefined
  let clear: Uint8Array | undefined
  const data: Uint8Array[] = []
  for (let offset = SIGNATURE.length; offset < file.length; ) {
    const length = file.readUInt32BE(offset)
    const type = file.toString('latin1', offset + 4, offset + 8)
    const body = file.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      kind = body[9] ?? 0
      depth = body[8] ?? 0
      const readable = depth === 8 || (kind === 3 && [1, 2, 4].includes(depth))
      if (!readable || body[12] !== 0) throw new Error(`${source}: only PNGs of 8 bits a channel, or a palette of 1, 2 or 4 bits, not interlaced, are read`)
    } else if (type === 'PLTE') palette = body
    else if (type === 'tRNS') clear = body
    else if (type === 'IDAT') data.push(body)
    offset += length + 12
  }
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number | undefined>)[kind]
  if (!channels) throw new Error(`${source}: a PNG of colour type ${kind} is not read`)
  const packed = inflateSync(Buffer.concat(data))
  // A row's bytes; the filters work a whole pixel back, or one byte back for pixels smaller than a byte.
  const stride = Math.ceil((width * channels * depth) / 8)
  const step = Math.max(1, (channels * depth) / 8)
  const lines = new Uint8Array(height * stride)
  for (let y = 0; y < height; y++) {
    const filter = packed[y * (stride + 1)] ?? 0
    for (let x = 0; x < stride; x++) {
      const left = x >= step ? (lines[y * stride + x - step] ?? 0) : 0
      const up = y > 0 ? (lines[(y - 1) * stride + x] ?? 0) : 0
      const upLeft = y > 0 && x >= step ? (lines[(y - 1) * stride + x - step] ?? 0) : 0
      const guess = [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)][filter] ?? 0
      lines[y * stride + x] = ((packed[y * (stride + 1) + 1 + x] ?? 0) + guess) & 255
    }
  }
  return { width, height, kind, depth, channels, palette, clear, lines, stride }
}

/** A palette index of a pixel, read from its row's bits, the highest first, or its byte. */
function indexAt({ width, depth, lines, stride, channels }: Decoded, index: number): number {
  if (depth >= 8) return lines[index * channels] ?? 0
  const bit = (index % width) * depth
  const byte = lines[Math.floor(index / width) * stride + (bit >> 3)] ?? 0
  return (byte >> (8 - depth - (bit & 7))) & ((1 << depth) - 1)
}

export function pngPicture(bytes: Uint8Array, source: string): Picture {
  const decoded = decode(bytes, source)
  const { width, height, kind, channels, palette, clear, lines } = decoded
  const pixels = new Uint8Array(width * height * 4)
  for (let index = 0; index < width * height; index++) {
    const at = (channel: number): number => lines[index * channels + channel] ?? 0
    const first = indexAt(decoded, index)
    const colour: Rgba =
      kind === 3
        ? [palette?.[first * 3] ?? 0, palette?.[first * 3 + 1] ?? 0, palette?.[first * 3 + 2] ?? 0, clear?.[first] ?? 255]
        : kind === 2
          ? [first, at(1), at(2), 255]
          : kind === 6
            ? [first, at(1), at(2), at(3)]
            : [first, first, first, kind === 4 ? at(1) : 255]
    pixels.set(colour, index * 4)
  }
  return { width, height, pixels }
}

/** A palette PNG's own indices, not the colours its palette gives them: for pictures whose palette is only a preview. */
export function pngIndices(bytes: Uint8Array, source: string): { width: number; height: number; indices: Uint8Array } {
  const decoded = decode(bytes, source)
  if (decoded.kind !== 3) throw new Error(`${source} is not a palette PNG`)
  const indices = new Uint8Array(decoded.width * decoded.height)
  for (let index = 0; index < indices.length; index++) indices[index] = indexAt(decoded, index)
  return { width: decoded.width, height: decoded.height, indices }
}

function chunk(type: string, body: Uint8Array): Buffer {
  const out = Buffer.alloc(body.length + 12)
  out.writeUInt32BE(body.length, 0)
  out.write(type, 4, 'latin1')
  out.set(body, 8)
  out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8)
  return out
}

/** The picture as the bytes of a PNG: the same picture always gives the same bytes. */
export function pngBytes(picture: Picture): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(picture.width, 0)
  header.writeUInt32BE(picture.height, 4)
  // 8 bits a channel, RGBA, and nothing else: no interlacing.
  header.set([8, 6, 0, 0, 0], 8)
  const stride = picture.width * 4
  const lines = Buffer.alloc(picture.height * (stride + 1))
  for (let y = 0; y < picture.height; y++) lines.set(picture.pixels.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1)
  return Buffer.concat([SIGNATURE, chunk('IHDR', header), chunk('IDAT', deflateSync(lines, { level: 9 })), chunk('IEND', new Uint8Array())])
}

export async function writePng(path: string, picture: Picture): Promise<void> {
  await writeFile(path, pngBytes(picture))
}

/** A picture of that size with nothing on it. */
export function blank(width: number, height: number): Picture {
  return { width, height, pixels: new Uint8Array(width * height * 4) }
}

export function pixelAt(picture: Picture, x: number, y: number): Rgba {
  const at = (y * picture.width + x) * 4
  return [picture.pixels[at] ?? 0, picture.pixels[at + 1] ?? 0, picture.pixels[at + 2] ?? 0, picture.pixels[at + 3] ?? 0]
}

export function setPixel(picture: Picture, x: number, y: number, colour: Rgba): void {
  picture.pixels.set(colour, (y * picture.width + x) * 4)
}

/** A rectangle of a picture, as a picture of its own. */
export function cut(picture: Picture, rect: Rect): Picture {
  const out = blank(rect.width, rect.height)
  for (let y = 0; y < rect.height; y++) {
    const from = ((rect.y + y) * picture.width + rect.x) * 4
    out.pixels.set(picture.pixels.subarray(from, from + rect.width * 4), y * rect.width * 4)
  }
  return out
}

/** A picture cut down to what is seen of it: its rows and columns with no pixel that is not wholly clear. */
export function trimmed(picture: Picture): Picture {
  let [left, top, right, bottom] = [picture.width, picture.height, -1, -1]
  for (let y = 0; y < picture.height; y++) {
    for (let x = 0; x < picture.width; x++) {
      if (pixelAt(picture, x, y)[3] === 0) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  return right < 0 ? picture : cut(picture, { x: left, y: top, width: right - left + 1, height: bottom - top + 1 })
}

/** A picture drawn at another size, each pixel taken from the nearest of the picture's own. */
export function resized(picture: Picture, width: number, height: number): Picture {
  const out = blank(width, height)
  for (let y = 0; y < height; y++) {
    const from = Math.min(picture.height - 1, Math.floor(((y + 0.5) * picture.height) / height))
    for (let x = 0; x < width; x++) setPixel(out, x, y, pixelAt(picture, Math.min(picture.width - 1, Math.floor(((x + 0.5) * picture.width) / width)), from))
  }
  return out
}

/** Puts a picture onto another, its top left corner at `x` and `y`. */
export function paste(onto: Picture, piece: Picture, x: number, y: number): void {
  for (let row = 0; row < piece.height; row++) {
    onto.pixels.set(piece.pixels.subarray(row * piece.width * 4, (row + 1) * piece.width * 4), ((y + row) * onto.width + x) * 4)
  }
}

export const sameColour = (a: Rgba, b: Rgba): boolean => a.every((value, index) => value === b[index])
