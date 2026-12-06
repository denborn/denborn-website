import { describe, expect, it } from 'vitest'
import { type BwSpriteFiles, type OriginMask, bestFit, firstFrameMask, lz11, puppetBox, readMcssCells, readMultiCells, readNitroAnimations } from './bw-sprites.ts'

/** Little-endian bytes of whole numbers of 1, 2 or 4 bytes. */
function bytes(...values: [number, 1 | 2 | 4][]): number[] {
  return values.flatMap(([value, size]) => Array.from({ length: size }, (_, at) => (value >> (8 * at)) & 0xff))
}
const ascii = (text: string): number[] => Array.from({ length: text.length }, (_, at) => text.charCodeAt(at))

/** A Nitro file of one block: its header, then the block's name and size, then the block's data. */
function nitro(file: string, block: string, data: number[]): Uint8Array {
  const header = [...ascii(file), ...bytes([0xfeff, 2], [0x0100, 2], [16 + 8 + data.length, 4], [16, 2], [1, 2])]
  return Uint8Array.from([...header, ...ascii(block), ...bytes([8 + data.length, 4]), ...data])
}

/** An animation bank (`RNAN`/`RAMN`, block `KNBA`) of one sequence whose frames all hold one element kind. */
function animationBank(file: 'RNAN' | 'RAMN', element: 0 | 1 | 2, frames: { duration: number; content: number[] }[]): Uint8Array {
  const sequences = 24
  const frameArray = sequences + 16
  const contents = frameArray + frames.length * 8
  const offsets: number[] = []
  let at = 0
  for (const frame of frames) {
    offsets.push(at)
    at += frame.content.length
  }
  const data = [
    ...bytes([1, 2], [frames.length, 2], [sequences, 4], [frameArray, 4], [contents, 4], [0, 4], [0, 4]),
    ...bytes([frames.length, 2], [0, 2], [element | (1 << 16), 4], [2, 4], [0, 4]),
    ...frames.flatMap((frame, index) => bytes([offsets[index] ?? 0, 4], [frame.duration, 2], [0xbeef, 2])),
    ...frames.flatMap((frame) => frame.content),
  ]
  return nitro(file, 'KNBA', data)
}

/** A multi-cell bank (`RCMN`, block `KBCM`): poses, each its nodes as (sequence, x, y). */
function multiCellBank(poses: [number, number, number][][]): Uint8Array {
  const cells = 20
  const nodes = cells + poses.length * 8
  let first = 0
  const posesData = poses.flatMap((pose) => {
    const entry = bytes([pose.length, 2], [pose.length, 2], [first, 4])
    first += pose.length * 8
    return entry
  })
  const nodesData = poses.flatMap((pose) => pose.flatMap(([sequence, x, y], index) => bytes([sequence, 2], [x & 0xffff, 2], [y & 0xffff, 2], [0x20 | (index << 8), 2])))
  return nitro('RCMN', 'KBCM', [...bytes([poses.length, 2], [0xbeef, 2], [cells, 4], [nodes, 4], [0, 4], [0, 4]), ...posesData, ...nodesData])
}

/** A sprite's quads file: each cell one quad (x, y in 256ths of a pixel; size and corner in the picture in 4096ths). */
function mcss(quads: { x: number; y: number; width: number; height: number; s: number; t: number }[]): Uint8Array {
  const cell = (quad: (typeof quads)[number]): number[] => bytes([quad.x * 256, 4], [quad.y * 256, 4], [quad.width * 4096, 4], [quad.height * 4096, 4], [quad.s * 4096, 4], [quad.t * 4096, 4], ...Array.from({ length: 6 }, (): [number, 4] => [0, 4]))
  return Uint8Array.from([...bytes([quads.length, 4], [0, 2], [0, 2], [0, 2], [0, 2]), ...quads.flatMap(cell), 0xff, 0])
}

/** LZ11 holding the bytes as they are, eight at a time behind a flag byte of literals. */
function storedLz11(data: Uint8Array): Uint8Array {
  const out = [0x11, ...bytes([data.length, 2]), (data.length >> 16) & 0xff]
  for (let at = 0; at < data.length; at += 8) out.push(0, ...data.subarray(at, at + 8))
  return Uint8Array.from(out)
}

describe('lz11', () => {
  it('copies literals and the runs that point back at them', () => {
    // "ab", then a run of 4 from 2 back: "abab", as the short form (length - 1 in the high nibble).
    const packed = Uint8Array.from([0x11, 6, 0, 0, 0b0010_0000, 0x61, 0x62, 0x30, 0x01])
    expect(String.fromCharCode(...lz11(packed, 'made up'))).toBe('ababab')
  })

  it('refuses what is not LZ11, and a run reaching before the start', () => {
    expect(() => lz11(Uint8Array.from([0x10, 1, 0, 0, 0, 1]), 'made up')).toThrow('not LZ11')
    expect(() => lz11(Uint8Array.from([0x11, 4, 0, 0, 0b1000_0000, 0x30, 0x05]), 'made up')).toThrow('before its start')
  })
})

describe('readNitroAnimations, readMultiCells and readMcssCells', () => {
  it('reads each frame of a sequence with its translation, turn and scale', () => {
    const srt = animationBank('RNAN', 1, [{ duration: 6, content: bytes([2, 2], [16384, 2], [8192, 4], [4096, 4], [3 & 0xffff, 2], [-2 & 0xffff, 2]) }])
    expect(readNitroAnimations(srt, 'made up')).toEqual([{ frames: [{ index: 2, duration: 6, rotation: 16384, scaleX: 2, scaleY: 1, x: 3, y: -2 }] }])
    const poses = animationBank('RAMN', 0, [{ duration: 72, content: bytes([0, 2]) }, { duration: 90, content: bytes([1, 2]) }])
    expect(readNitroAnimations(poses, 'made up')[0]?.frames.map((frame) => [frame.index, frame.duration])).toEqual([
      [0, 72],
      [1, 90],
    ])
  })

  it('reads the poses and their parts, and each cell’s quads', () => {
    expect(readMultiCells(multiCellBank([[[0, 16, -2]], [[1, -4, 3], [0, 0, 0]]]), 'made up')).toEqual([[{ sequence: 0, x: 16, y: -2 }], [{ sequence: 1, x: -4, y: 3 }, { sequence: 0, x: 0, y: 0 }]])
    expect(readMcssCells(mcss([{ x: -4, y: 3, width: 8, height: 4, s: 16, t: 0 }]), 'made up')).toEqual([{ quads: [{ x: -1024, y: 768, width: 32768, height: 16384, s: 65536, t: 0 }] }])
  })

  it('refuses a file of another kind', () => {
    expect(() => readMultiCells(animationBank('RNAN', 0, []), 'made up')).toThrow('not a RCMN file')
  })
})

/**
 * A made-up puppet: one pose of one part, a cell drawn as a quad 4 wide and 3 tall whose top left corner is 2 left of
 * the origin and 3 above it; in the picture it is cut from, its right column is clear. Its part moves 1 right on its
 * second frame.
 */
function puppet(): BwSpriteFiles {
  const indices = new Uint8Array(16 * 8)
  for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++) indices[v * 16 + u] = 1
  const part = (x: number): { duration: number; content: number[] } => ({ duration: 4, content: bytes([0, 2], [0xbeef, 2], [x, 2], [0, 2]) })
  return {
    info: mcss([{ x: -2, y: 3, width: 4, height: 3, s: 0, t: 0 }]),
    multiCells: multiCellBank([[[0, 0, 0]]]),
    animations: storedLz11(animationBank('RNAN', 2, [part(0), part(1)])),
    multiAnimations: animationBank('RAMN', 0, [{ duration: 60, content: bytes([0, 2]) }]),
    sheet: { width: 16, height: 8, indices },
  }
}

describe('puppetBox', () => {
  it('holds every frame of every part, its clear pixels left out, around the origin', () => {
    // The drawn part is 3 wide (the quad's clear column left out), 3 tall, from 2 left of the origin; it moves 1 right.
    expect(puppetBox(puppet(), 'made up')).toEqual({ left: -2, top: -3, right: 2, bottom: 0 })
  })
})

describe('firstFrameMask and bestFit', () => {
  it('draws the first frame around the origin and finds where it lies on a picture', () => {
    const mask = firstFrameMask(puppet(), 'made up')
    expect(mask).toMatchObject({ left: -2, top: -3, width: 3, height: 3 })
    // The same shape drawn at (5, 1) of a picture of 10 by 6: the origin is at (7, 4) of it.
    const pixels = new Uint8Array(10 * 6 * 4)
    for (let y = 1; y < 4; y++) for (let x = 5; x < 8; x++) pixels[(y * 10 + x) * 4 + 3] = 255
    const fit = bestFit(mask, { width: 10, height: 6, pixels })
    expect(fit).toEqual({ x: 5, y: 1, share: 1 })
    expect({ x: fit.x - mask.left, y: fit.y - mask.top }).toEqual({ x: 7, y: 4 })
  })

  it('says how little a shape that is not there lies on a picture', () => {
    const mask: OriginMask = { left: 0, top: 0, width: 2, height: 1, drawn: Uint8Array.from([1, 1]) }
    const pixels = new Uint8Array(4 * 4 * 4)
    pixels[3] = 255
    expect(bestFit(mask, { width: 4, height: 4, pixels }, 0).share).toBeCloseTo(0.5)
  })
})
