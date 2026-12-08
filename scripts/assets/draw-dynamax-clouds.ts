/**
 * Draws the red clouds that circle a Dynamaxed Pokémon (decision 267) into
 * the picture the repository keeps:
 *
 *   public/dynamax-clouds.png   three clouds one above the other, each in four frames side by side; under them, the same lit by lightning
 *
 *   node scripts/assets/draw-dynamax-clouds.ts
 *
 * Neither Black and White nor any fan game has such clouds as pixels, so they
 * are Denborn's own, in the manner of a Gen 5 sprite: flat tones, lit from
 * the top left, an edge in their own darkest tone and no black line. The
 * drawing is this file's data; it is run by hand when the drawing changes and
 * is no part of a build. Where each cloud is in the picture is said by
 * `CLOUDS` in src/scene3d/dynamax.ts, which the fight's scene reads too.
 *
 * A cloud is a row of round puffs, each painted over the ones before it.
 * From one frame to the next a puff swells or shrinks by half a pixel, out of
 * step with its neighbours: the cloud boils.
 */
import { join } from 'node:path'
import { CLOUDS as SHEET } from '../../src/scene3d/dynamax.ts'
import { ROOT } from '../data/lib/pinned.ts'
import { type Picture, type Rgba, blank, paste, pixelAt, setPixel, writePng } from './lib/png.ts'

/** A cloud's four tones. */
type Tones = Record<'edge' | 'shade' | 'body' | 'light', Rgba>

/** The clouds' tones, after the games' pictures of a Dynamaxed Pokémon. */
const TONES: Tones = {
  edge: [0x5a, 0x0a, 0x1e, 255],
  shade: [0x94, 0x12, 0x30, 255],
  body: [0xd8, 0x1e, 0x46, 255],
  light: [0xf4, 0x62, 0x7c, 255],
}

/** The same cloud while lightning lights it from inside: each tone gives way to a lighter one. */
const LIT: Tones = {
  edge: TONES.shade,
  shade: TONES.light,
  body: [0xff, 0xb0, 0xc8, 255],
  light: [0xff, 0xf0, 0xf4, 255],
}

/** A round puff of a cloud: its middle and its radius, in the pixels of the cloud's cell. */
interface Puff {
  x: number
  y: number
  r: number
}

/** The three clouds, from the largest: each one's puffs in the order they are painted, the ones at the front last. A cloud trails off in a wisp at one end. */
const CLOUDS: readonly (readonly Puff[])[] = [
  [
    { x: 3.5, y: 10.5, r: 1.5 },
    { x: 6.5, y: 9.5, r: 2.5 },
    { x: 27, y: 9.5, r: 2.5 },
    { x: 23, y: 8, r: 4 },
    { x: 11, y: 8, r: 4 },
    { x: 17, y: 7, r: 5 },
  ],
  [
    { x: 26.5, y: 10.5, r: 1.5 },
    { x: 23.5, y: 9.5, r: 2.5 },
    { x: 8.5, y: 9, r: 3 },
    { x: 19, y: 8.5, r: 3.5 },
    { x: 13.5, y: 7.5, r: 4.5 },
  ],
  [
    { x: 8.5, y: 10, r: 1.5 },
    { x: 11.5, y: 9, r: 2.5 },
    { x: 21.5, y: 9, r: 3 },
    { x: 16, y: 8, r: 4 },
  ],
]

/** How much a puff's radius changes at each frame; a puff starts as many frames in as its place in its cloud. */
const SWELL = [0, 0.5, 0, -0.5]

/** Where the light falls from, as a part of a puff's radius: up and to the left, as on a Gen 5 sprite. */
const LIGHT = { x: -0.3, y: -0.35 }

/**
 * The tone of a point of a puff, shaded as a ball is in flat tones: a lit
 * patch toward the light, and a crescent of shade on the side away from it.
 */
function toneAt(tones: Tones, puff: Puff, radius: number, x: number, y: number): Rgba {
  const fromLight = Math.hypot(x - (puff.x + LIGHT.x * radius), y - (puff.y + LIGHT.y * radius))
  return fromLight <= 0.5 * radius ? tones.light : fromLight > 1.02 * radius ? tones.shade : tones.body
}

/** One frame of a cloud in those tones, in a cell of its own. */
function drawCloud(puffs: readonly Puff[], frame: number, tones: Tones): Picture {
  const cell = blank(SHEET.width, SHEET.height)
  puffs.forEach((puff, place) => {
    const radius = puff.r + (SWELL[(frame + place) % SWELL.length] ?? 0)
    for (let y = 0; y < cell.height; y++) {
      for (let x = 0; x < cell.width; x++) {
        // A pixel is the puff's when its middle is inside the puff.
        const [across, down] = [x + 0.5, y + 0.5]
        if ((across - puff.x) ** 2 + (down - puff.y) ** 2 > radius ** 2) continue
        setPixel(cell, x, y, toneAt(tones, puff, radius, across, down))
      }
    }
  })
  return edged(smoothed(cell), tones.edge)
}

/** The picture without the lone pixels a round puff leaves standing out of its outline. */
function smoothed(cell: Picture): Picture {
  const drawn = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < cell.width && y < cell.height && pixelAt(cell, x, y)[3] !== 0
  const out: Picture = { ...cell, pixels: cell.pixels.slice() }
  for (let y = 0; y < cell.height; y++) {
    for (let x = 0; x < cell.width; x++) {
      const neighbours = [drawn(x - 1, y), drawn(x + 1, y), drawn(x, y - 1), drawn(x, y + 1)].filter(Boolean).length
      if (drawn(x, y) && neighbours < 2) setPixel(out, x, y, [0, 0, 0, 0])
    }
  }
  return out
}

/** The picture with an edge one pixel wide, of that tone, around what is drawn on it. */
function edged(cell: Picture, tone: Rgba): Picture {
  const drawn = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < cell.width && y < cell.height && pixelAt(cell, x, y)[3] !== 0
  const out: Picture = { ...cell, pixels: cell.pixels.slice() }
  for (let y = 0; y < cell.height; y++) {
    for (let x = 0; x < cell.width; x++) {
      if (drawn(x, y)) {
        if (x === 0 || y === 0 || x === cell.width - 1 || y === cell.height - 1) throw new Error(`A cloud reaches the edge of its cell at ${x}, ${y}: its edge would be cut`)
      } else if (drawn(x - 1, y) || drawn(x + 1, y) || drawn(x, y - 1) || drawn(x, y + 1)) setPixel(out, x, y, tone)
    }
  }
  return out
}

if (CLOUDS.length !== SHEET.clouds || SWELL.length !== SHEET.frames) throw new Error('CLOUDS in src/scene3d/dynamax.ts does not count the clouds and frames drawn here')

const sheet = blank(SHEET.width * SHEET.frames, SHEET.height * SHEET.clouds * 2)
// The clouds as they are, then as lightning lights them.
for (const [half, tones] of [TONES, LIT].entries()) {
  for (const [cloud, puffs] of CLOUDS.entries()) {
    const row = half * SHEET.clouds + cloud
    for (let frame = 0; frame < SHEET.frames; frame++) paste(sheet, drawCloud(puffs, frame, tones), frame * SHEET.width, row * SHEET.height)
  }
}
await writePng(join(ROOT, 'public', SHEET.url), sheet)
console.log(`${SHEET.url}: ${SHEET.clouds} clouds in ${SHEET.frames} frames, ${sheet.width} by ${sheet.height}`)
