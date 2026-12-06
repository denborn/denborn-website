/**
 * A small GIF decoder, so that a Pokémon's animated picture can be drawn frame by frame in the 2.5D scene on every
 * browser (ImageDecoder exists only on secure pages, and not in Safari): every frame composited as the format says (its
 * place, its transparent index, its disposal), with its delay. Written from the GIF89a format.
 */
export interface GifFrame {
  /** The whole picture as this frame leaves it, RGBA. */
  pixels: Uint8ClampedArray<ArrayBuffer>
  /** Milliseconds. */
  delay: number
}

export interface Gif {
  width: number
  height: number
  frames: GifFrame[]
}

/** A frame with no delay of its own lasts this long, as browsers show it. */
const DEFAULT_DELAY = 100

export function decodeGif(bytes: Uint8Array): Gif {
  let at = 0
  const u8 = (): number => bytes[at++] ?? 0
  const u16 = (): number => u8() | (u8() << 8)
  const header = String.fromCharCode(...bytes.slice(0, 6))
  if (header !== 'GIF89a' && header !== 'GIF87a') throw new Error('Not a GIF picture')
  at = 6
  const width = u16()
  const height = u16()
  const flags = u8()
  at += 2 // the background's index and the aspect
  const table = (size: number): Uint8Array => {
    const colours = bytes.slice(at, at + size * 3)
    at += size * 3
    return colours
  }
  const global = flags & 0x80 ? table(1 << ((flags & 7) + 1)) : undefined
  const canvas = new Uint8ClampedArray(width * height * 4)
  const frames: GifFrame[] = []
  let delay = DEFAULT_DELAY
  let transparent = -1
  let disposal = 0
  while (at < bytes.length) {
    const block = u8()
    if (block === 0x3b) break
    if (block === 0x21) {
      const label = u8()
      if (label === 0xf9) {
        at++ // its size, 4
        const packed = u8()
        delay = u16() * 10 || DEFAULT_DELAY
        const index = u8()
        transparent = packed & 1 ? index : -1
        disposal = (packed >> 2) & 7
        at++ // its end
      } else {
        for (let size = u8(); size > 0; size = u8()) at += size
      }
      continue
    }
    if (block !== 0x2c) throw new Error(`A GIF block of an unknown kind (${String(block)})`)
    const left = u16()
    const top = u16()
    const w = u16()
    const h = u16()
    const own = u8()
    const palette = own & 0x80 ? table(1 << ((own & 7) + 1)) : global
    const minimum = u8()
    const data: number[] = []
    for (let size = u8(); size > 0; size = u8()) {
      for (let k = 0; k < size; k++) data.push(bytes[at + k] ?? 0)
      at += size
    }
    const indices = lzw(data, minimum, w * h)
    const before = disposal === 3 ? canvas.slice() : undefined
    const rows = own & 0x40 ? interlacedRows(h) : Array.from({ length: h }, (_, row) => row)
    rows.forEach((y0, row) => {
      const y = top + y0
      if (y >= height || !palette) return
      for (let x = 0; x < w && left + x < width; x++) {
        const index = indices[row * w + x] ?? 0
        if (index === transparent) continue
        const o = (y * width + left + x) * 4
        canvas[o] = palette[index * 3] ?? 0
        canvas[o + 1] = palette[index * 3 + 1] ?? 0
        canvas[o + 2] = palette[index * 3 + 2] ?? 0
        canvas[o + 3] = 255
      }
    })
    frames.push({ pixels: canvas.slice(), delay })
    if (disposal === 2) for (let y = top; y < Math.min(height, top + h); y++) canvas.fill(0, (y * width + left) * 4, (y * width + Math.min(width, left + w)) * 4)
    if (before) canvas.set(before)
    transparent = -1
    disposal = 0
  }
  return { width, height, frames }
}

/** The order an interlaced picture's rows come in. */
function interlacedRows(h: number): number[] {
  const rows: number[] = []
  for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]] as const) for (let y = start; y < h; y += step) rows.push(y)
  return rows
}

/** GIF's variable-length LZW: the colour indices of `count` pixels. */
function lzw(data: readonly number[], minimum: number, count: number): Uint8Array {
  const out = new Uint8Array(count)
  const clear = 1 << minimum
  const end = clear + 1
  let size = minimum + 1
  let mask = (1 << size) - 1
  const prefix = new Int32Array(4096)
  const suffix = new Uint8Array(4096)
  const first = new Uint8Array(4096)
  const stack = new Uint8Array(4097)
  for (let i = 0; i < clear; i++) {
    prefix[i] = -1
    suffix[i] = i
    first[i] = i
  }
  let next = end + 1
  let previous = -1
  let bits = 0
  let held = 0
  let written = 0
  for (const byte of data) {
    held |= byte << bits
    bits += 8
    while (bits >= size) {
      const code = held & mask
      held >>>= size
      bits -= size
      if (code === clear) {
        size = minimum + 1
        mask = (1 << size) - 1
        next = end + 1
        previous = -1
        continue
      }
      if (code === end) return out
      let c = code
      let depth = 0
      if (code >= next && previous >= 0) {
        stack[depth++] = first[previous] ?? 0
        c = previous
      }
      while (c >= clear) {
        stack[depth++] = suffix[c] ?? 0
        c = prefix[c] ?? 0
      }
      stack[depth++] = c
      while (depth > 0 && written < count) out[written++] = stack[--depth] ?? 0
      if (previous >= 0 && next < 4096) {
        prefix[next] = previous
        suffix[next] = c
        first[next] = first[previous] ?? c
        next++
        if (next > mask && size < 12) {
          size++
          mask = (1 << size) - 1
        }
      }
      previous = code
    }
  }
  return out
}

/** The frame showing `ms` into a looping animation. */
export function frameAt(frames: readonly Pick<GifFrame, 'delay'>[], ms: number): number {
  const total = frames.reduce((sum, frame) => sum + frame.delay, 0)
  if (total <= 0) return 0
  let t = ms % total
  for (let i = 0; i < frames.length; i++) {
    t -= frames[i]?.delay ?? 0
    if (t < 0) return i
  }
  return 0
}
