/**
 * Reading animated GIFs, for the scripts that measure the battle sprites
 * (decision 482): Showdown's and the converted fan pack's are GIFs. Written
 * from the format's specification (GIF89a): every frame's own rectangle and
 * pixels, its transparent colour and how it is cleared, and the frames as
 * shown one after the other. Pure: the bytes are handed in.
 */
import type { Picture, Rect } from './png.ts'

/** What is done with a frame's rectangle before the next is drawn: GIF's disposal methods. */
export type GifDisposal = 'keep' | 'clear' | 'restore'

export interface GifReadFrame {
  /** Where the frame is drawn on the animation's screen. */
  rect: Rect
  /** RGBA of the frame's own rectangle, row after row; its transparent colour wholly clear. */
  pixels: Uint8Array
  /** In hundredths of a second. */
  delay: number
  disposal: GifDisposal
}

export interface GifAnimation {
  width: number
  height: number
  frames: GifReadFrame[]
}

/** Codes of a GIF image's LZW data, turned back into colour indices. */
function lzwDecode(data: Uint8Array, minCodeSize: number, length: number, source: string): Uint8Array {
  const out = new Uint8Array(length)
  const clear = 1 << minCodeSize
  const end = clear + 1
  // Each code's string, as its last index and the code before it.
  const prefix = new Int16Array(4096)
  const suffix = new Uint8Array(4096)
  const first = new Uint8Array(4096)
  for (let code = 0; code < clear; code++) {
    prefix[code] = -1
    suffix[code] = code
    first[code] = code
  }
  const stack = new Uint8Array(4097)
  let width = minCodeSize + 1
  let next = end + 1
  let previous = -1
  let written = 0
  let bits = 0
  let held = 0
  let at = 0
  while (written < length) {
    while (bits < width && at < data.length) {
      held |= (data[at++] ?? 0) << bits
      bits += 8
    }
    if (bits < width) break
    const code = held & ((1 << width) - 1)
    held >>>= width
    bits -= width
    if (code === clear) {
      width = minCodeSize + 1
      next = end + 1
      previous = -1
      continue
    }
    if (code === end) break
    if (previous < 0) {
      if (code >= clear) throw new Error(`${source}: the image data starts with a code it has not defined`)
      out[written++] = code
      previous = code
      continue
    }
    let current = code
    let depth = 0
    if (code >= next) {
      if (code > next) throw new Error(`${source}: a code ${code} past the table's ${next}`)
      // The code being defined: the previous string and its own first index.
      stack[depth++] = first[previous] ?? 0
      current = previous
    }
    while (current >= clear) {
      stack[depth++] = suffix[current] ?? 0
      current = prefix[current] ?? 0
    }
    stack[depth++] = current
    const head = current
    while (depth > 0 && written < length) out[written++] = stack[--depth] ?? 0
    if (next < 4096) {
      prefix[next] = previous
      suffix[next] = head
      first[next] = first[previous] ?? 0
      next++
      if (next === 1 << width && width < 12) width++
    }
    previous = code
  }
  return out
}

/** The rows of an interlaced image in their order on the screen. */
function deinterlaced(indices: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(indices.length)
  let row = 0
  for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]] as const) {
    for (let y = start; y < height; y += step) out.set(indices.subarray(row * width, ++row * width), y * width)
  }
  return out
}

/** Every frame of a GIF, as drawn by itself. */
export function readGif(bytes: Uint8Array, source: string): GifAnimation {
  const text = (from: number, count: number): string => String.fromCharCode(...bytes.subarray(from, from + count))
  const word = (at: number): number => (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8)
  const signature = text(0, 6)
  if (signature !== 'GIF89a' && signature !== 'GIF87a') throw new Error(`${source}: not a GIF`)
  const width = word(6)
  const height = word(8)
  const packed = bytes[10] ?? 0
  let at = 13
  let global: Uint8Array | undefined
  if (packed & 0x80) {
    const size = 3 << ((packed & 7) + 1)
    global = bytes.subarray(at, at + size)
    at += size
  }
  const blocks = (): Uint8Array => {
    const parts: Uint8Array[] = []
    let total = 0
    for (let length = bytes[at++] ?? 0; length > 0; length = bytes[at++] ?? 0) {
      parts.push(bytes.subarray(at, at + length))
      total += length
      at += length
    }
    const joined = new Uint8Array(total)
    let offset = 0
    for (const part of parts) {
      joined.set(part, offset)
      offset += part.length
    }
    return joined
  }
  const frames: GifReadFrame[] = []
  let delay = 0
  let transparent = -1
  let disposal: GifDisposal = 'keep'
  while (at < bytes.length) {
    const kind = bytes[at++]
    if (kind === 0x3b) break
    if (kind === 0x21) {
      const label = bytes[at++]
      const body = blocks()
      if (label === 0xf9) {
        const flags = body[0] ?? 0
        const method = (flags >> 2) & 7
        disposal = method === 2 ? 'clear' : method === 3 ? 'restore' : 'keep'
        delay = (body[1] ?? 0) | ((body[2] ?? 0) << 8)
        transparent = flags & 1 ? (body[3] ?? 0) : -1
      }
      continue
    }
    if (kind !== 0x2c) throw new Error(`${source}: a block of kind ${kind ?? 'none'} at byte ${at - 1}`)
    const rect = { x: word(at), y: word(at + 2), width: word(at + 4), height: word(at + 6) }
    const flags = bytes[at + 8] ?? 0
    at += 9
    let palette = global
    if (flags & 0x80) {
      const size = 3 << ((flags & 7) + 1)
      palette = bytes.subarray(at, at + size)
      at += size
    }
    if (!palette) throw new Error(`${source}: a frame with no colours`)
    const minCodeSize = bytes[at++] ?? 0
    const data = blocks()
    let indices = lzwDecode(data, minCodeSize, rect.width * rect.height, source)
    if (flags & 0x40) indices = deinterlaced(indices, rect.width, rect.height)
    const pixels = new Uint8Array(rect.width * rect.height * 4)
    for (let pixel = 0; pixel < indices.length; pixel++) {
      const index = indices[pixel] ?? 0
      if (index === transparent) continue
      pixels[pixel * 4] = palette[index * 3] ?? 0
      pixels[pixel * 4 + 1] = palette[index * 3 + 1] ?? 0
      pixels[pixel * 4 + 2] = palette[index * 3 + 2] ?? 0
      pixels[pixel * 4 + 3] = 255
    }
    frames.push({ rect, pixels, delay, disposal })
    delay = 0
    transparent = -1
    disposal = 'keep'
  }
  if (frames.length === 0) throw new Error(`${source}: no frame`)
  return { width, height, frames }
}

/** The frames as they are shown, each the whole screen of the animation: what the ones before left, and the frame drawn over it. */
export function shownFrames(animation: GifAnimation): Picture[] {
  const { width, height } = animation
  let screen = new Uint8Array(width * height * 4)
  const shown: Picture[] = []
  for (const frame of animation.frames) {
    const before = frame.disposal === 'restore' ? screen.slice() : undefined
    const { x, y, width: w, height: h } = frame.rect
    for (let row = 0; row < h; row++) {
      for (let column = 0; column < w; column++) {
        const from = (row * w + column) * 4
        if ((frame.pixels[from + 3] ?? 0) === 0 || x + column >= width || y + row >= height) continue
        screen.set(frame.pixels.subarray(from, from + 4), ((y + row) * width + x + column) * 4)
      }
    }
    shown.push({ width, height, pixels: screen.slice() })
    if (frame.disposal === 'clear') {
      for (let row = 0; row < h && y + row < height; row++) screen.fill(0, ((y + row) * width + x) * 4, ((y + row) * width + Math.min(width, x + w)) * 4)
    } else if (before) screen = before
  }
  return shown
}
