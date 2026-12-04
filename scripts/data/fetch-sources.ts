/**
 * Downloads the pinned sources (PokéAPI's tables, the games' battle messages) into the cache and checks them. With --pin,
 * Showdown's table of icon cells is read again too, against the icon sheet the sprite lock pins (data-sources/icon-cells.json).
 *
 *   node scripts/data/fetch-sources.ts          check against the lock (what a build does)
 *   node scripts/data/fetch-sources.ts --pin    record the checksums of a newly adopted version
 */
import { ensureBattleText } from './lib/battle-text.ts'
import { pinIconCells } from './lib/icon-index.ts'
import { ROOT, readJson } from './lib/pinned.ts'
import { TABLES, ensurePokeapi } from './lib/pokeapi.ts'

const pin = process.argv.includes('--pin')
const lock = await ensurePokeapi(pin)
const texts = await ensureBattleText(pin)
if (pin) {
  const sprites = await readJson<{ showdown: { files: Record<string, string> } }>(`${ROOT}data-sources/sprites.lock.json`)
  const sheet = sprites.showdown.files['pokemonicons-sheet.png']
  if (sheet === undefined) throw new Error('The sprite lock pins no sheet of Pokémon icons')
  const icons = await pinIconCells(sheet)
  console.log(`Icon cells: ${Object.keys(icons.cells).length} read from ${icons.source}`)
}
console.log(`PokéAPI ${lock.commit.slice(0, 7)} (${lock.committedAt.slice(0, 10)}): ${TABLES.length} tables ready`)
console.log(`Battle messages: ${texts.repository} ${texts.commit.slice(0, 7)} (${texts.committedAt.slice(0, 10)}) ready`)
