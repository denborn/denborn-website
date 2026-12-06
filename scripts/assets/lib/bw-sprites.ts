/**
 * Black and White's own battle sprites, read as data from the decompilation of
 * Black 2 and White 2 (fuddlesworth/pokebw2, GPL-3.0; figures only, none of
 * its code), for where the games hold a Pokémon (decision 482). Pure: the
 * files' bytes are handed in.
 *
 * A Pokémon's battle sprite in the games is a puppet (the decompilation's
 * `docs/cells-and-animations.md`): poses (multi-cells, `.nmcr`) shown in turn
 * by a multi-cell animation (`.nmar`); each pose's parts (nodes) each play a
 * cell animation (`.nanr`, compressed LZ11) that moves, turns and scales one
 * cell; and each cell is drawn as one or two textured quads of the sprite's
 * picture (`*_info.bin`). All of it is placed around one point, the sprite's
 * origin, which the battle puts where the Pokémon stands. How a quad is drawn
 * from those is `MultiCellSprite_DrawQuad` in `src/pml/pml_multi_cell_sprite.c`.
 *
 * What is worked out here is the box every pose and every part's move can
 * draw in, around the origin: Showdown's animated sprite is cut to the box its
 * animation moves in, so where the origin is in Showdown's picture follows.
 */

/** The files of one side of one sprite, as they are on disk. */
export interface BwSpriteFiles {
  info: Uint8Array
  multiCells: Uint8Array
  /** LZ11-compressed, as the game reads it. */
  animations: Uint8Array
  multiAnimations: Uint8Array
  /** The picture its quads are cut from (`front.png`, `back.png`), as palette indices: index 0 is clear, as on the DS. */
  sheet: { width: number; height: number; indices: Uint8Array }
}

/** A frame of a Nitro animation: what it shows, for how many of the game's frames, moved, turned and scaled. */
export interface NitroFrame {
  index: number
  duration: number
  /** In 65536ths of a turn. */
  rotation: number
  scaleX: number
  scaleY: number
  x: number
  y: number
}

export interface NitroSequence {
  frames: NitroFrame[]
}

interface Quad {
  x: number
  y: number
  width: number
  height: number
  /** Its top left corner in the picture, in 4096ths of a pixel. */
  s: number
  t: number
}

interface McssCell {
  quads: Quad[]
}

interface MultiCellNode {
  sequence: number
  x: number
  y: number
}

/** A box around the origin, in the sprite's pixels, across to the right and down. */
export interface OriginBox {
  left: number
  top: number
  right: number
  bottom: number
}

/** LZ11, the DS's compression of the cell animations. */
export function lz11(bytes: Uint8Array, source: string): Uint8Array {
  if (bytes[0] !== 0x11) throw new Error(`${source}: not LZ11`)
  const size = (bytes[1] ?? 0) | ((bytes[2] ?? 0) << 8) | ((bytes[3] ?? 0) << 16)
  const out = new Uint8Array(size)
  let at = 4
  let written = 0
  while (written < size) {
    const flags = bytes[at++] ?? 0
    for (let bit = 7; bit >= 0 && written < size; bit--) {
      if (((flags >> bit) & 1) === 0) {
        out[written++] = bytes[at++] ?? 0
        continue
      }
      const b0 = bytes[at++] ?? 0
      const b1 = bytes[at++] ?? 0
      let length: number
      let distance: number
      const kind = b0 >> 4
      if (kind === 0) {
        const b2 = bytes[at++] ?? 0
        length = (((b0 & 0xf) << 4) | (b1 >> 4)) + 0x11
        distance = (((b1 & 0xf) << 8) | b2) + 1
      } else if (kind === 1) {
        const b2 = bytes[at++] ?? 0
        const b3 = bytes[at++] ?? 0
        length = (((b0 & 0xf) << 12) | (b1 << 4) | (b2 >> 4)) + 0x111
        distance = (((b2 & 0xf) << 8) | b3) + 1
      } else {
        length = kind + 1
        distance = (((b0 & 0xf) << 8) | b1) + 1
      }
      if (distance > written) throw new Error(`${source}: LZ11 reaches before its start`)
      for (let copied = 0; copied < length && written < size; copied++, written++) out[written] = out[written - distance] ?? 0
    }
  }
  return out
}

const view = (bytes: Uint8Array): DataView => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

/** Where a Nitro file's first block's data begins, after checking the file's and the block's names. */
function blockData(bytes: Uint8Array, files: readonly string[], block: string, source: string): number {
  const name = (at: number): string => String.fromCharCode(...bytes.subarray(at, at + 4))
  if (!files.includes(name(0))) throw new Error(`${source}: not a ${files.join(' or ')} file`)
  const header = view(bytes).getUint16(12, true)
  if (name(header) !== block) throw new Error(`${source}: its first block is not ${block}`)
  return header + 8
}

/** The sequences of a cell or multi-cell animation (`.nanr`, `.nmar`: `RNAN` and `RAMN`), each frame as an index and its SRT. */
export function readNitroAnimations(bytes: Uint8Array, source: string): NitroSequence[] {
  const data = view(bytes)
  const base = blockData(bytes, ['RNAN', 'RAMN'], 'KNBA', source)
  const count = data.getUint16(base, true)
  const sequences = base + data.getUint32(base + 4, true)
  const framesAt = base + data.getUint32(base + 8, true)
  const contents = base + data.getUint32(base + 12, true)
  const read: NitroSequence[] = []
  for (let sequence = 0; sequence < count; sequence++) {
    const at = sequences + sequence * 16
    const frameCount = data.getUint16(at, true)
    const element = data.getUint32(at + 4, true) & 0xffff
    const first = framesAt + data.getUint32(at + 12, true)
    const frames: NitroFrame[] = []
    for (let frame = 0; frame < frameCount; frame++) {
      const content = contents + data.getUint32(first + frame * 8, true)
      const duration = data.getUint16(first + frame * 8 + 4, true)
      const index = data.getUint16(content, true)
      if (element === 0) frames.push({ index, duration, rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 })
      else if (element === 1)
        frames.push({
          index,
          duration,
          rotation: data.getUint16(content + 2, true),
          scaleX: data.getInt32(content + 4, true) / 4096,
          scaleY: data.getInt32(content + 8, true) / 4096,
          x: data.getInt16(content + 12, true),
          y: data.getInt16(content + 14, true),
        })
      else if (element === 2) frames.push({ index, duration, rotation: 0, scaleX: 1, scaleY: 1, x: data.getInt16(content + 4, true), y: data.getInt16(content + 6, true) })
      else throw new Error(`${source}: a sequence of element ${element}, which no Nitro animation has`)
    }
    read.push({ frames })
  }
  return read
}

/** The poses of a sprite (`.nmcr`): each its parts, each part a cell animation's sequence at a place. */
export function readMultiCells(bytes: Uint8Array, source: string): MultiCellNode[][] {
  const data = view(bytes)
  const base = blockData(bytes, ['RCMN'], 'KBCM', source)
  const count = data.getUint16(base, true)
  const cells = base + data.getUint32(base + 4, true)
  const nodes = base + data.getUint32(base + 8, true)
  const poses: MultiCellNode[][] = []
  for (let pose = 0; pose < count; pose++) {
    const at = cells + pose * 8
    const nodeCount = data.getUint16(at, true)
    const first = nodes + data.getUint32(at + 4, true)
    poses.push(
      Array.from({ length: nodeCount }, (_, node) => ({
        sequence: data.getUint16(first + node * 8, true),
        x: data.getInt16(first + node * 8 + 2, true),
        y: data.getInt16(first + node * 8 + 4, true),
      })),
    )
  }
  return poses
}

/** The quads each cell is drawn as (`*_info.bin`, `MultiCellSpriteBin`): its own and its second, when it has one. */
export function readMcssCells(bytes: Uint8Array, source: string): McssCell[] {
  const data = view(bytes)
  const count = data.getUint32(0, true)
  if (bytes.length < 12 + count * 48) throw new Error(`${source}: shorter than its ${count} cells`)
  const quad = (at: number): Quad => ({
    x: data.getInt32(at, true),
    y: data.getInt32(at + 4, true),
    width: data.getInt32(at + 8, true),
    height: data.getInt32(at + 12, true),
    s: data.getInt32(at + 16, true),
    t: data.getInt32(at + 20, true),
  })
  return Array.from({ length: count }, (_, cell) => {
    const at = 12 + cell * 48
    const second = quad(at + 24)
    return { quads: second.width === 0 ? [quad(at)] : [quad(at), second] }
  })
}

/**
 * The four corners of what a quad draws, in the sprite's pixels, up being up: the part of it whose pixels are not clear
 * in the picture, nothing when all are. Its translation is in 256ths of a pixel, its size and its corner in the picture
 * in 4096ths (`MultiCellSprite_DrawQuad`).
 */
function corners(quad: Quad, sheet: BwSpriteFiles['sheet']): [number, number][] {
  const [s, t, width, height] = [quad.s / 4096, quad.t / 4096, quad.width / 4096, quad.height / 4096]
  let [first, last, high, low] = [Infinity, -Infinity, Infinity, -Infinity]
  for (let v = t; v < t + height && v < sheet.height; v++) {
    for (let u = s; u < s + width && u < sheet.width; u++) {
      if ((sheet.indices[v * sheet.width + u] ?? 0) === 0) continue
      first = Math.min(first, u)
      last = Math.max(last, u)
      high = Math.min(high, v)
      low = Math.max(low, v)
    }
  }
  if (!Number.isFinite(first)) return []
  const left = quad.x / 256 + (first - s)
  const top = quad.y / 256 - (high - t)
  const right = left + (last - first + 1)
  const bottom = top - (low - high + 1)
  return [
    [left, top],
    [left, bottom],
    [right, bottom],
    [right, top],
  ]
}

/** A point turned as the games' `G3_RotZ(-sin, cos)` turns it, scaled first: up being up. */
function turned([x, y]: [number, number], rotation: number, scaleX: number, scaleY: number): [number, number] {
  const angle = (rotation / 65536) * 2 * Math.PI
  const sx = x * scaleX
  const sy = y * scaleY
  return [sx * Math.cos(angle) + sy * Math.sin(angle), -sx * Math.sin(angle) + sy * Math.cos(angle)]
}

/**
 * The box a sprite can draw in around its origin, over every frame of its multi-cell animation's first sequence (or of
 * every sequence): every pose shown, every part at every frame of its move. Right and down are positive; the box is
 * exact, not rounded to pixels.
 */
export function puppetBox(files: BwSpriteFiles, source: string, which: 'first' | 'all' = 'first'): OriginBox {
  const cells = readMcssCells(files.info, `${source} info`)
  const poses = readMultiCells(files.multiCells, `${source} multi-cells`)
  const moves = readNitroAnimations(lz11(files.animations, `${source} animations`), `${source} animations`)
  const shown = readNitroAnimations(files.multiAnimations, `${source} multi-animations`)
  const sequences = which === 'first' ? shown.slice(0, 1) : shown
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const sequence of sequences) {
    for (const poseFrame of sequence.frames) {
      const pose = poses[poseFrame.index]
      if (!pose) throw new Error(`${source}: a pose ${poseFrame.index} it does not have`)
      for (const node of pose) {
        const move = moves[node.sequence]
        if (!move) throw new Error(`${source}: a part's move ${node.sequence} it does not have`)
        for (const partFrame of move.frames) {
          const cell = cells[partFrame.index]
          if (!cell) throw new Error(`${source}: a cell ${partFrame.index} it does not have`)
          for (const quad of cell.quads) {
            for (const corner of corners(quad, files.sheet)) {
              // The part: its cell turned and scaled, then put at the node's place moved by its frame (y down in the files, up here).
              const [cx, cy] = turned(corner, partFrame.rotation, partFrame.scaleX, partFrame.scaleY)
              const inPose: [number, number] = [cx + partFrame.x + node.x, cy - (partFrame.y + node.y)]
              // The pose: turned and scaled as a whole, then moved by the multi-cell animation's own frame.
              const [px, py] = turned(inPose, poseFrame.rotation, poseFrame.scaleX, poseFrame.scaleY)
              const x = px + poseFrame.x
              const down = poseFrame.y - py
              left = Math.min(left, x)
              right = Math.max(right, x)
              top = Math.min(top, down)
              bottom = Math.max(bottom, down)
            }
          }
        }
      }
    }
  }
  if (!Number.isFinite(left)) throw new Error(`${source}: draws nothing`)
  return { left, top, right, bottom }
}

/** What a sprite draws at one moment, as a mask around its origin: `left` and `top` are where the mask's corner is from the origin. */
export interface OriginMask {
  left: number
  top: number
  width: number
  height: number
  /** 1 where it draws, row after row. */
  drawn: Uint8Array
}

/**
 * What the sprite draws on the first frame of its multi-cell animation's first sequence, every part at the first frame
 * of its move: each pixel of the picture a quad shows put where it is drawn, its middle rounded to the pixel it lands
 * in. The games draw the same pose first; Showdown's animated sprite starts there too, where it starts at the start.
 */
export function firstFrameMask(files: BwSpriteFiles, source: string): OriginMask {
  const cells = readMcssCells(files.info, `${source} info`)
  const poses = readMultiCells(files.multiCells, `${source} multi-cells`)
  const moves = readNitroAnimations(lz11(files.animations, `${source} animations`), `${source} animations`)
  const poseFrame = readNitroAnimations(files.multiAnimations, `${source} multi-animations`)[0]?.frames[0]
  const pose = poseFrame && poses[poseFrame.index]
  if (!poseFrame || !pose) throw new Error(`${source}: no first pose`)
  const points: [number, number][] = []
  for (const node of pose) {
    const partFrame = moves[node.sequence]?.frames[0]
    const cell = partFrame && cells[partFrame.index]
    if (!partFrame || !cell) throw new Error(`${source}: a part with no first frame`)
    for (const quad of cell.quads) {
      const [s, t, width, height] = [quad.s / 4096, quad.t / 4096, quad.width / 4096, quad.height / 4096]
      for (let v = t; v < t + height && v < files.sheet.height; v++) {
        for (let u = s; u < s + width && u < files.sheet.width; u++) {
          if ((files.sheet.indices[v * files.sheet.width + u] ?? 0) === 0) continue
          // The pixel's middle, up being up, in the quad, the part, then the pose.
          const middle: [number, number] = [quad.x / 256 + (u - s) + 0.5, quad.y / 256 - (v - t) - 0.5]
          const [cx, cy] = turned(middle, partFrame.rotation, partFrame.scaleX, partFrame.scaleY)
          const [px, py] = turned([cx + partFrame.x + node.x, cy - (partFrame.y + node.y)], poseFrame.rotation, poseFrame.scaleX, poseFrame.scaleY)
          points.push([Math.floor(px + poseFrame.x), Math.floor(-(py - poseFrame.y))])
        }
      }
    }
  }
  if (points.length === 0) throw new Error(`${source}: draws nothing on its first frame`)
  const left = Math.min(...points.map((point) => point[0]))
  const top = Math.min(...points.map((point) => point[1]))
  const width = Math.max(...points.map((point) => point[0])) - left + 1
  const height = Math.max(...points.map((point) => point[1])) - top + 1
  const drawn = new Uint8Array(width * height)
  for (const [x, y] of points) drawn[(y - top) * width + (x - left)] = 1
  return { left, top, width, height, drawn }
}

/**
 * Where a mask lies best on a picture: the corner of the picture's at which the mask's corner goes, and the share of the
 * pixels drawn in either that are drawn in both there (1 when they are the same shape). Every place the mask's box can
 * take in the picture with a margin of `margin` pixels is tried.
 */
export function bestFit(mask: OriginMask, picture: { width: number; height: number; pixels: Uint8Array }, margin = 4): { x: number; y: number; share: number } {
  let best = { x: 0, y: 0, share: -1 }
  const pictureDrawn = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < picture.width && y < picture.height && (picture.pixels[(y * picture.width + x) * 4 + 3] ?? 0) > 0
  let pictureCount = 0
  for (let y = 0; y < picture.height; y++) for (let x = 0; x < picture.width; x++) if (pictureDrawn(x, y)) pictureCount++
  let maskCount = 0
  for (const value of mask.drawn) maskCount += value
  for (let y = -margin; y <= picture.height - mask.height + margin; y++) {
    for (let x = -margin; x <= picture.width - mask.width + margin; x++) {
      let both = 0
      for (let row = 0; row < mask.height; row++) {
        for (let column = 0; column < mask.width; column++) {
          if (mask.drawn[row * mask.width + column] && pictureDrawn(x + column, y + row)) both++
        }
      }
      const share = both / (maskCount + pictureCount - both)
      if (share > best.share) best = { x, y, share }
    }
  }
  return best
}
