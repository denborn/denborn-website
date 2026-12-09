/**
 * Cuts the panels a campaign may have as its cutscene (decisions 573 and 574)
 * out of the sheet the owner supplied, and writes them as the picture the
 * repository keeps:
 *
 *   public/campaign-cutscenes.png   one panel a cell, the cells in rows
 *
 *   node scripts/assets/cut-campaign-cutscenes.ts
 *
 * The sheet is "Pokewood Cutscenes", ripped by redblueyellow from Pokémon
 * Black 2 and White 2 (The Spriters Resource); it is in tmp/, which is never
 * committed, so this is run by hand when the cut changes and is no part of a
 * build. Which panels are kept, how large each is and where its cell is are
 * said by `CAMPAIGN_CUTSCENES` in src/data/cutscenes.ts, which the app reads
 * too: the panels that show no person, and nine that show a silhouette, a
 * statue, a hand or a crowd (decisions 574 and 586).
 *
 * On the sheet the panels lie on a flat teal, slanted, some so close that
 * the smallest upright box round one holds a corner of its neighbour: a panel
 * is taken as the pixels that touch one another, never as its box, and the
 * teal becomes nothing.
 *
 * A panel was drawn for a place on the games' screen (decision 585): where
 * it lay on the screen's edge its side is straight and has no black border.
 * The table says which edge or corner each sits at, and each is checked here
 * against its picture.
 */
import { join } from 'node:path'
import { CAMPAIGN_CUTSCENES, type CutsceneId, SCREEN_SIDES, type ScreenSide, cutsceneAt, sidesOf } from '../../src/data/cutscenes.ts'
import { ROOT } from '../data/lib/pinned.ts'
import { type Picture, type Rgba, blank, pixelAt, readPng, sameColour, setPixel, writePng } from './lib/png.ts'

const SHEET = join(ROOT, 'tmp/DS _ DSi - Pokemon Black 2 _ White 2 - Miscellaneous - Pokewood Cutscenes.png')

/** Where each panel kept is on the sheet: the top left corner of the smallest upright box round it. */
const FROM: Readonly<Record<CutsceneId, { x: number; y: number }>> = {
  'pokewood-14': { x: 565, y: 177 },
  'pokewood-16': { x: 865, y: 172 },
  'pokewood-19': { x: 269, y: 269 },
  'pokewood-20': { x: 566, y: 279 },
  'pokewood-22': { x: 9, y: 357 },
  'pokewood-24': { x: 366, y: 385 },
  'pokewood-28': { x: 871, y: 380 },
  'pokewood-30': { x: 1065, y: 377 },
  'pokewood-32': { x: 106, y: 554 },
  'pokewood-35': { x: 508, y: 590 },
  'pokewood-38': { x: 847, y: 532 },
  'pokewood-39': { x: 949, y: 583 },
  'pokewood-45': { x: 469, y: 701 },
  'pokewood-50': { x: 1074, y: 694 },
  'pokewood-54': { x: 324, y: 901 },
  'pokewood-56': { x: 657, y: 874 },
  'pokewood-59': { x: 976, y: 881 },
  'pokewood-60': { x: 523, y: 963 },
  'pokewood-61': { x: 11, y: 1081 },
  'pokewood-63': { x: 277, y: 1086 },
  'pokewood-67': { x: 897, y: 1086 },
  'pokewood-70': { x: 352, y: 1237 },
  'pokewood-73': { x: 203, y: 1326 },
  'pokewood-75': { x: 526, y: 1333 },
  'pokewood-76': { x: 651, y: 1329 },
  'pokewood-77': { x: 819, y: 1324 },
  'pokewood-10': { x: 174, y: 87 },
  'pokewood-23': { x: 213, y: 362 },
  'pokewood-43': { x: 280, y: 745 },
  'pokewood-44': { x: 371, y: 741 },
  'pokewood-52': { x: 118, y: 905 },
  'pokewood-53': { x: 221, y: 902 },
  'pokewood-65': { x: 595, y: 1086 },
  'pokewood-72': { x: 14, y: 1329 },
  'pokewood-78': { x: 350, y: 1437 },
}

/** The sheet's flat teal, round every panel: it becomes nothing. */
const GROUND: Rgba = [0, 128, 128, 255]

const isGround = (sheet: Picture, x: number, y: number): boolean => sameColour(pixelAt(sheet, x, y), GROUND)

/** The pixels of the sheet that touch one another from a first one, sides and corners alike, with the box round them. */
function touching(sheet: Picture, fromX: number, fromY: number): { pixels: [number, number][]; x: number; y: number; width: number; height: number } {
  const seen = new Set<number>([fromY * sheet.width + fromX])
  const pixels: [number, number][] = []
  const waiting: [number, number][] = [[fromX, fromY]]
  let left = fromX
  let right = fromX
  let top = fromY
  let bottom = fromY
  for (let next = waiting.pop(); next; next = waiting.pop()) {
    const [x, y] = next
    pixels.push(next)
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= sheet.width || ny >= sheet.height || seen.has(ny * sheet.width + nx) || isGround(sheet, nx, ny)) continue
        seen.add(ny * sheet.width + nx)
        waiting.push([nx, ny])
      }
    }
  }
  return { pixels, x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
}

/** The panel whose box starts at a corner of the sheet and is of a size: the one of the pixels on that box's top row whose box it is. */
function panelAt(sheet: Picture, id: CutsceneId, width: number, height: number): Picture {
  const corner = FROM[id]
  for (let x = corner.x; x < corner.x + width; x++) {
    if (isGround(sheet, x, corner.y)) continue
    const found = touching(sheet, x, corner.y)
    if (found.x !== corner.x || found.y !== corner.y || found.width !== width || found.height !== height) continue
    const panel = blank(width, height)
    for (const [px, py] of found.pixels) setPixel(panel, px - corner.x, py - corner.y, pixelAt(sheet, px, py))
    return panel
  }
  throw new Error(`No panel of ${width} × ${height} starts at ${corner.x}, ${corner.y} on the sheet: ${id} is not where it should be`)
}

const BLACK: Rgba = [0, 0, 0, 255]
/** A side lay on the screen's edge when this much of it at least is straight, and this much of that at least is not the border's black. */
const STRAIGHT = 0.25
const UNBORDERED = 0.1

/** The sides of a panel that lay on the screen's edge: straight along its box, and with no black border. */
function edgeSides(panel: Picture): ScreenSide[] {
  const drawn = (x: number, y: number): boolean => pixelAt(panel, x, y)[3] > 0
  const { width, height } = panel
  /** Along one side: the outermost pixel of each row or column, when it is on the box's own side. */
  const outermost: Record<ScreenSide, ([number, number] | undefined)[]> = {
    left: Array.from({ length: height }, (_, y): [number, number] | undefined => (drawn(0, y) ? [0, y] : undefined)),
    right: Array.from({ length: height }, (_, y): [number, number] | undefined => (drawn(width - 1, y) ? [width - 1, y] : undefined)),
    top: Array.from({ length: width }, (_, x): [number, number] | undefined => (drawn(x, 0) ? [x, 0] : undefined)),
    bottom: Array.from({ length: width }, (_, x): [number, number] | undefined => (drawn(x, height - 1) ? [x, height - 1] : undefined)),
  }
  return SCREEN_SIDES.filter((side) => {
    const along = outermost[side]
    const straight = along.flatMap((pixel) => (pixel ? [pixel] : []))
    const unbordered = straight.filter(([x, y]) => !sameColour(pixelAt(panel, x, y), BLACK))
    return straight.length >= STRAIGHT * along.length && unbordered.length > UNBORDERED * straight.length
  })
}

const sheet = await readPng(SHEET)
const { cell, columns, panels } = CAMPAIGN_CUTSCENES
const kept = blank(cell.width * columns, cell.height * Math.ceil(panels.length / columns))
/** Every panel whose place the table gets wrong, told together: one run says all there is to fix. */
const misplaced: string[] = []
for (const { id, sits, width, height } of panels) {
  if (width > cell.width - 2 || height > cell.height - 2) throw new Error(`${id} does not fit its cell with two pixels to spare`)
  const at = cutsceneAt(id)
  if (!at) throw new Error(`${id} has no cell`)
  const panel = panelAt(sheet, id, width, height)
  const found = edgeSides(panel)
  if (found.join(' ') !== sidesOf(sits).join(' ')) misplaced.push(`${id} is said to sit at the screen's ${sits}, and its picture has no border on: ${found.join(', ') || 'no side'}`)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) setPixel(kept, at.x + x, at.y + y, pixelAt(panel, x, y))
  }
}
if (misplaced.length > 0) throw new Error(misplaced.join('\n'))
await writePng(join(ROOT, 'public', CAMPAIGN_CUTSCENES.url), kept)

console.log(`Cut ${panels.length} panels (${kept.width} × ${kept.height}) from the sheet`)
