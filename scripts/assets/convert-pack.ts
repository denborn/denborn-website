/**
 * Converts the battle sprites of Generations 6 to 9 the fan pack gives
 * (decision 388) into a folder of its own, to be looked at and weighed before
 * anything is pinned: every one of them, whatever the roster holds today.
 *
 *   node scripts/assets/convert-pack.ts [--out tmp/pack-preview]
 *
 * Which of them the pack gives is what Showdown's animated Gen 5 set lacks,
 * from the front or from behind, as its folders list them today. The sprites
 * the app ships are pinned by the sprite sync (`pnpm data:pin`), with the
 * same conversion.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Dex } from '@pkmn/dex'
import type { FightFormRuling } from '../data/lib/forms.ts'
import { ROOT, readJson } from '../data/lib/pinned.ts'
import { type PackArchives, type PackForms, convertPack } from './lib/pack-sprites.ts'
import { generationSixNeeds } from './lib/pack-needs.ts'

const out = join(ROOT, process.argv.includes('--out') ? (process.argv[process.argv.indexOf('--out') + 1] ?? '') : 'tmp/pack-preview')
const forms = await readJson<PackForms>(join(ROOT, 'data-sources/pack-forms.json'))
const archives = (await readJson<{ pack: { archives: PackArchives } }>(join(ROOT, 'data-sources/sprites.lock.json'))).pack.archives
const ruled = (await readJson<{ fightForms?: Record<string, FightFormRuling> }>(join(ROOT, 'data-sources/rulings.json'))).fightForms ?? {}

/** The files Showdown's folder lists today. */
async function listed(folder: string): Promise<Set<string>> {
  const page = await (await fetch(`https://play.pokemonshowdown.com/sprites/${folder}/`)).text()
  return new Set([...page.matchAll(/href="\.\/([^"]+)\.gif"/g)].map((match) => decodeURIComponent(match[1] ?? '')))
}
const [front, back] = await Promise.all([listed('gen5ani'), listed('gen5ani-back')])
const playable = Dex.species.all().filter((entry) => entry.num >= 1 && entry.num <= 1025 && !entry.forme)
const atShowdown = (file: string): boolean => front.has(file) && back.has(file)
// A female picture comes from where its Pokémon's does.
const needs = generationSixNeeds(playable, ruled).filter((need) => !atShowdown(need.file) && !(need.female && atShowdown(need.species)))
const { files, problems } = await convertPack(needs, forms, { ...archives, folder: join(ROOT, archives.folder) })
for (const [path, bytes] of files) {
  await mkdir(dirname(join(out, path)), { recursive: true })
  await writeFile(join(out, path), bytes)
}
const bytes = [...files.values()].reduce((total, file) => total + file.length, 0)
console.log(`${needs.length} sprites from the pack, ${files.size} files, ${(bytes / 1_048_576).toFixed(1)} MB, in ${out}`)
for (const problem of problems) console.error(`  - ${problem}`)
if (problems.length) process.exit(1)
