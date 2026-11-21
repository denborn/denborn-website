/**
 * Cuts the cyan rings of Black and White's Poké Transfer (decision 338) out
 * of the sheet the owner supplied, and writes them as the picture the
 * repository keeps:
 *
 *   public/transfer-rings.png   the ring's six frames side by side
 *
 *   node scripts/assets/cut-transfer-rings.ts
 *
 * The sheet is "Poke Transfer", ripped by redblueyellow from Pokémon Black
 * and White (The Spriters Resource); it is in tmp/, which is never committed,
 * so this is run by hand when the cut changes and is no part of a build. How
 * large a frame is, and how many there are, is said by `TRANSFER_RINGS` in
 * src/data/sprites.ts, which the app reads too.
 *
 * On the sheet each frame is in a cell of its own, on the cell's flat blue;
 * the ring is in the middle rows of its cell, which are all that is kept. The
 * flat blue becomes nothing.
 */
import { join } from 'node:path'
import { TRANSFER_RINGS } from '../../src/data/sprites.ts'
import { ROOT } from '../data/lib/pinned.ts'
import { type Picture, type Rgba, blank, cut, paste, pixelAt, readPng, sameColour, setPixel, writePng } from './lib/png.ts'

const SHEET = join(ROOT, 'tmp/DS _ DSi - Pokemon Black _ White - Miscellaneous - Poke Transfer.png')

/** Where the frames are on the sheet: the first one's top left corner, and how far apart two cells are. */
const FROM = { x: 732, y: 112, every: 34 } as const

/** The cells' own flat blue, behind every ring: it becomes nothing. */
const GROUND: Rgba = [56, 144, 184, 255]
const NOTHING: Rgba = [0, 0, 0, 0]
/** The ring's two colours: anything else in a frame means the cut is not where it should be. */
const RING: readonly Rgba[] = [
  [64, 216, 248, 255],
  [32, 184, 160, 255],
]

function withoutGround(frame: Picture, index: number): Picture {
  let drawn = 0
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const colour = pixelAt(frame, x, y)
      if (sameColour(colour, GROUND)) setPixel(frame, x, y, NOTHING)
      else if (RING.some((one) => sameColour(colour, one))) drawn++
      else throw new Error(`Frame ${index} holds a colour that is neither the ring's nor its cell's, at ${x}, ${y}`)
    }
  }
  if (drawn === 0) throw new Error(`Frame ${index} is empty`)
  return frame
}

const sheet = await readPng(SHEET)
const { width, height, frames } = TRANSFER_RINGS
const rings = blank(width * frames, height)
for (let index = 0; index < frames; index++) {
  const frame = cut(sheet, { x: FROM.x + index * FROM.every, y: FROM.y, width, height })
  paste(rings, withoutGround(frame, index), index * width, 0)
}
await writePng(join(ROOT, 'public', TRANSFER_RINGS.url), rings)

console.log(`Cut the ring's ${frames} frames (${rings.width} × ${rings.height}) from the sheet`)
