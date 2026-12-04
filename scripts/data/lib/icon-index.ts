/**
 * Where each form's icon is in Showdown's sheet of Pokémon icons: Showdown's
 * own table, `BattlePokemonIconIndexes` in its battle-dex-data.js. A species'
 * icon is at its National Pokédex number; a form's is after the last species,
 * where this table says.
 *
 * The file is read as text, never run, when the sources are pinned
 * (`fetch-sources.ts --pin`), and its cells are written into
 * data-sources/icon-cells.json with the checksums of the file and of the sheet
 * they belong to: a build reads that, and fetches nothing.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { CACHE, ROOT, ensureFile, readJson, writeJson } from './pinned.ts'

export const ICON_INDEX_URL = 'https://play.pokemonshowdown.com/js/battle-dex-data.js'
export const ICON_CELLS = join(ROOT, 'data-sources/icon-cells.json')
/** The sheet's cells are 40 pixels wide and 30 high, twelve to a row (src/data/sprites.ts). */
const PER_ROW = 12
const CELL_HEIGHT = 30

export interface IconCells {
  about: string
  source: string
  /** SHA-256 of the file the cells were read from, and of the sheet they point into (as pinned in data-sources/sprites.lock.json). */
  sha256: string
  sheet: string
  /** How many cells the sheet holds: anything at or past this is outside it. */
  sheetCells: number
  cells: Record<string, number>
}

/** The table's entries, by id. Each cell is written as a number or a sum of two (`1032+124`). */
export function iconIndexes(source: string): Map<string, number> {
  const start = source.indexOf('BattlePokemonIconIndexes')
  const open = source.indexOf('{', start)
  const close = source.indexOf('}', open)
  if (start < 0 || open < 0 || close < 0) throw new Error('No BattlePokemonIconIndexes table in the file')
  const cells = new Map<string, number>()
  for (const [, id, first, second] of source.slice(open + 1, close).matchAll(/([a-z0-9]+)\s*:\s*(\d+)(?:\s*\+\s*(\d+))?\s*,?/g)) {
    if (id === undefined || first === undefined) continue
    cells.set(id, Number(first) + Number(second ?? 0))
  }
  return cells
}

/** The number of cells a sheet of this height holds. */
export function cellsInSheet(height: number): number {
  return Math.floor(height / CELL_HEIGHT) * PER_ROW
}

/** A PNG's height, from its header. */
function pngHeight(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(12) !== 0x49484452) throw new Error('Not a PNG file')
  return view.getUint32(20)
}

/** Reads the table from Showdown and writes its cells, against the sheet the sprite lock pins. */
export async function pinIconCells(sheetSha: string): Promise<IconCells> {
  const path = join(CACHE, 'showdown', 'battle-dex-data.js')
  const sha256 = await ensureFile({ url: ICON_INDEX_URL, path, sha256: undefined })
  const sheet = await readFile(join(ROOT, 'public/sprites/pokemonicons-sheet.png'))
  const pinned: IconCells = {
    about: "Where each form's icon is in Showdown's sheet of Pokémon icons, read from its BattlePokemonIconIndexes (never run) when the sources were pinned. A species' icon is at its Pokédex number; a form not listed here has its species' icon.",
    source: ICON_INDEX_URL,
    sha256,
    sheet: sheetSha,
    sheetCells: cellsInSheet(pngHeight(sheet)),
    cells: Object.fromEntries([...iconIndexes(await readFile(path, 'utf8'))].sort(([a], [b]) => (a < b ? -1 : 1))),
  }
  await writeJson(ICON_CELLS, pinned)
  return pinned
}

export function readIconCells(): Promise<IconCells> {
  return readJson<IconCells>(ICON_CELLS)
}
