/**
 * Writing animated GIFs: the battle sprites converted from the fan pack
 * (decision 388) are shown as Showdown's are, from GIF files. Exact colours,
 * nothing quantised: a picture of more than 255 colours, or with a pixel half
 * transparent, is refused. One colour is transparent; each frame replaces the
 * one before it; the animation loops for ever. The same frames give the same
 * bytes.
 */

export interface GifFrame {
  /** RGBA, four bytes a pixel, row after row, as wide and high as the animation. */
  pixels: Uint8Array
  /** How long it shows, in hundredths of a second: GIF's own unit. */
  delay: number
}

/** The colours of the frames, the transparent one first, then each in the order it first appears. */
function paletteOf(frames: readonly GifFrame[]): { colours: number[]; indexOf: Map<number, number> } {
  const colours = [0]
  const indexOf = new Map<number, number>()
  for (const { pixels } of frames) {
    for (let at = 0; at < pixels.length; at += 4) {
      const alpha = pixels[at + 3] ?? 0
      if (alpha === 0) continue
      if (alpha !== 255) throw new Error('A pixel is half transparent, which a GIF cannot show')
      const colour = ((pixels[at] ?? 0) << 16) | ((pixels[at + 1] ?? 0) << 8) | (pixels[at + 2] ?? 0)
      if (indexOf.has(colour)) continue
      if (colours.length === 256) throw new Error('More colours than a GIF holds beside its transparent one (255)')
      indexOf.set(colour, colours.length)
      colours.push(colour)
    }
  }
  return { colours, indexOf }
}

/** A GIF's LZW compression of one frame's colour indices, in its data sub-blocks. */
function lzw(indices: Uint8Array, minCodeSize: number): number[] {
  const clear = 1 << minCodeSize
  const end = clear + 1
  const out: number[] = []
  let bits = 0
  let held = 0
  let width = minCodeSize + 1
  const emit = (code: number): void => {
    held |= code << bits
    bits += width
    while (bits >= 8) {
      out.push(held & 0xff)
      held >>>= 8
      bits -= 8
    }
  }
  let table = new Map<number, number>()
  let next = end + 1
  emit(clear)
  let prefix = indices[0] ?? 0
  for (let at = 1; at < indices.length; at++) {
    const index = indices[at] ?? 0
    const key = (prefix << 8) | index
    const known = table.get(key)
    if (known !== undefined) {
      prefix = known
      continue
    }
    emit(prefix)
    if (next === 4096) {
      emit(clear)
      table = new Map()
      next = end + 1
      width = minCodeSize + 1
    } else {
      // The reader widens its codes once its table reaches the next power of two: so does the writer, one code ahead.
      if (next >= 1 << width) width++
      table.set(key, next++)
    }
    prefix = index
  }
  emit(prefix)
  emit(end)
  if (bits > 0) out.push(held & 0xff)
  const blocks: number[] = [minCodeSize]
  for (let at = 0; at < out.length; at += 255) {
    const block = out.slice(at, at + 255)
    blocks.push(block.length, ...block)
  }
  blocks.push(0)
  return blocks
}

const word = (value: number): number[] => [value & 0xff, (value >> 8) & 0xff]

/** An animated GIF of the frames given, all `width` by `height`. */
export function gifBytes(width: number, height: number, frames: readonly GifFrame[]): Uint8Array {
  if (frames.length === 0) throw new Error('A GIF needs a frame')
  for (const frame of frames) {
    if (frame.pixels.length !== width * height * 4) throw new Error('A frame is not as large as the animation')
    if (!Number.isInteger(frame.delay) || frame.delay < 0 || frame.delay > 0xffff) throw new Error(`A frame's delay of ${frame.delay} is not a GIF's`)
  }
  const { colours, indexOf } = paletteOf(frames)
  let tableBits = 1
  while (1 << tableBits < colours.length) tableBits++
  const bytes: number[] = [...Buffer.from('GIF89a', 'latin1'), ...word(width), ...word(height), 0x80 | (7 << 4) | (tableBits - 1), 0, 0]
  for (let at = 0; at < 1 << tableBits; at++) {
    const colour = colours[at] ?? 0
    bytes.push((colour >> 16) & 0xff, (colour >> 8) & 0xff, colour & 0xff)
  }
  // Loops for ever (the Netscape extension every browser reads).
  bytes.push(0x21, 0xff, 0x0b, ...Buffer.from('NETSCAPE2.0', 'latin1'), 0x03, 0x01, 0x00, 0x00, 0x00)
  const minCodeSize = Math.max(2, tableBits)
  for (const frame of frames) {
    // Each frame shown for its delay, then cleared back to transparent; index 0 is the transparent colour.
    bytes.push(0x21, 0xf9, 0x04, (2 << 2) | 1, ...word(frame.delay), 0, 0)
    bytes.push(0x2c, ...word(0), ...word(0), ...word(width), ...word(height), 0)
    const indices = new Uint8Array(width * height)
    for (let pixel = 0; pixel < indices.length; pixel++) {
      const at = pixel * 4
      if ((frame.pixels[at + 3] ?? 0) === 0) continue
      const colour = ((frame.pixels[at] ?? 0) << 16) | ((frame.pixels[at + 1] ?? 0) << 8) | (frame.pixels[at + 2] ?? 0)
      indices[pixel] = indexOf.get(colour) ?? 0
    }
    for (const byte of lzw(indices, minCodeSize)) bytes.push(byte)
  }
  bytes.push(0x3b)
  return Uint8Array.from(bytes)
}
