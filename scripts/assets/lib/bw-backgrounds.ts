/**
 * The backgrounds Black and White 2's move scripts lay behind a fight
 * (decision 483, `LoadBg`), drawn once into pictures from the decompilation's
 * files (fuddlesworth/pokebw2 at commit 0d9be105, `res/graphics/btlv_effvm_bg/`:
 * a Nitro screen map, its tiles as an indexed PNG, its palettes as a JASC
 * file; `res/graphics/btlv_effvm_pal_anim/`: the palette animations), read as
 * data. The screen map's layout (32 by 32 tiles a block) and an entry's bits
 * (tile, flips, palette) are the DS's own. Nothing in the decompilation is run.
 */
import { type Picture, blank } from './png.ts'

type Rgb = [number, number, number]

/** A Nitro screen map: its size in pixels and its entries, as stored. */
export function readScreenMap(bytes: Uint8Array): { width: number; height: number; entries: Uint16Array } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const magic = String.fromCharCode(...bytes.subarray(0, 4))
  if (magic !== 'RCSN') throw new Error('not a Nitro screen map')
  const width = view.getUint16(0x18, true)
  const height = view.getUint16(0x1a, true)
  const size = view.getUint32(0x20, true)
  if (0x24 + size > bytes.length || size !== (width / 8) * (height / 8) * 2) throw new Error('a screen map whose size does not hold')
  const entries = new Uint16Array(size / 2)
  for (let at = 0; at < entries.length; at++) entries[at] = view.getUint16(0x24 + at * 2, true)
  return { width, height, entries }
}

/** A JASC palette's colours. */
export function readJascPalette(text: string): Rgb[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim())
  if (lines[0] !== 'JASC-PAL') throw new Error('not a JASC palette')
  const count = Number(lines[2])
  return lines.slice(3, 3 + count).map((line) => {
    const [r = 0, g = 0, b = 0] = line.split(/\s+/).map(Number)
    return [r, g, b]
  })
}

/** A palette animation's list: the palettes in turn (8 to 15) and how many frames each lasts. */
export function readPaletteAnimation(bytes: Uint8Array): { palettes: number[]; durations: number[] } {
  const palettes: number[] = []
  for (let at = 0; at < 0x80 && bytes[at] !== 0xff; at++) palettes.push(bytes[at] ?? 0)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const durations: number[] = []
  for (let at = 0x80; at + 1 < bytes.length; at += 2) {
    const value = view.getUint16(at, true)
    if (value === 0xff98) break
    durations.push(value)
  }
  return { palettes, durations: durations.slice(0, palettes.length) }
}

/**
 * The background drawn: each 8 by 8 tile of the map at its place, flipped as its entry says, coloured by its
 * palette (8 onwards: the palette file's colours from 0), colour 0 clear. `palette8` stands in for palette 8, as a
 * palette animation's step puts one there.
 */
export function drawBackground(map: { width: number; height: number; entries: Uint16Array }, tiles: { width: number; indices: Uint8Array }, colours: readonly Rgb[], palette8?: readonly Rgb[]): Picture {
  const picture = blank(map.width, map.height)
  const tilesWide = map.width / 8
  const tilesHigh = map.height / 8
  const blocksWide = Math.max(1, tilesWide / 32)
  const tilesPerRow = tiles.width / 8
  for (let ty = 0; ty < tilesHigh; ty++) {
    for (let tx = 0; tx < tilesWide; tx++) {
      // A map wider than 32 tiles is stored in blocks of 32 by 32, left to right, then top to bottom.
      const block = Math.floor(tx / 32) + Math.floor(ty / 32) * blocksWide
      const entry = map.entries[block * 1024 + (ty % 32) * 32 + (tx % 32)] ?? 0
      const tile = entry & 0x3ff
      const hflip = (entry & 0x400) !== 0
      const vflip = (entry & 0x800) !== 0
      const palette = entry >> 12
      for (let py = 0; py < 8; py++) {
        for (let px = 0; px < 8; px++) {
          const sx = (tile % tilesPerRow) * 8 + (hflip ? 7 - px : px)
          const sy = Math.floor(tile / tilesPerRow) * 8 + (vflip ? 7 - py : py)
          const index = tiles.indices[sy * tiles.width + sx] ?? 0
          if (index === 0) continue
          const colour = palette === 8 && palette8 ? palette8[index] : colours[(palette - 8) * 16 + index]
          if (!colour) continue
          picture.pixels.set([colour[0], colour[1], colour[2], 255], ((ty * 8 + py) * map.width + tx * 8 + px) * 4)
        }
      }
    }
  }
  return picture
}
