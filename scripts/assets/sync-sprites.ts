/**
 * Downloads the artwork the app shows into public/sprites/, which is never
 * committed: the artwork belongs to its rights holders (CREDITS.md).
 *
 * data-sources/sprites.lock.json lists every file with its source and SHA-256;
 * data-sources/backdrops.lock.json does the same for the backdrops.
 *
 *   node scripts/assets/sync-sprites.ts                         download what is missing and check everything against the locks
 *   node scripts/assets/sync-sprites.ts --pin                   rebuild the sprite lock from what the sources serve today
 *   node scripts/assets/sync-sprites.ts --pin-backdrops         rebuild the backdrop lock alone
 *
 * Pokémon sprites, Pokémon icons, item icons, type and category icons come
 * from Pokémon Showdown. A Pokémon of Generations 6 to 9 that Showdown's
 * animated Gen 5 set lacks from either side takes the fan pack's (decision
 * 388), converted when the sprites are pinned and, in every other run, taken
 * from the archive of them attached to a release of this repository (decision
 * 417). A form, of any generation, takes Showdown's animated Gen 5 sprite, else
 * the pack's, else Showdown's Gen 5 still picture (decision 421). Icons of items Showdown does not have come from
 * PokéAPI's sprite repository, at a pinned commit. Two of Showdown's battle
 * backdrops are shown (src/data/battle-backdrops.ts): the title screen's plain
 * (decision 204) and the inside of the den behind the list of characters
 * (decision 244); a fight's own are drawn in the 2.5D scene (decision 486).
 * The backdrops have a lock of their own: the sprites' offline cache is named
 * after the sprite lock, and pinning a backdrop must not make every device
 * fetch the sprites again.
 */
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Dex } from '@pkmn/dex'
import { BACKDROP_FOLDER, backdropFiles } from '../../src/data/battle-backdrops.ts'
import { readBagTable } from '../data/lib/bag-table.ts'
import { formSprites } from '../data/lib/form-sprites.ts'
import { NotFoundError, ROOT, ensureFile, inBatches, readJson, sha256, writeJson } from '../data/lib/pinned.ts'
import { playableSpecies } from '../data/lib/roster.ts'
import { generationSixNeeds } from './lib/pack-needs.ts'
import { type PackLock, ensurePackFiles, releaseUrl, writeReleaseArchive } from './lib/pack-release.ts'
import { type PackForms, type PackNeed, convertPack } from './lib/pack-sprites.ts'

const LOCK_PATH = join(ROOT, 'data-sources/sprites.lock.json')
const BACKDROP_LOCK_PATH = join(ROOT, 'data-sources/backdrops.lock.json')
const OUT = join(ROOT, 'public/sprites')
const SHOWDOWN = 'https://play.pokemonshowdown.com/sprites'
/** The backdrops the app shows, served under public/sprites/fx/: the title's plain and the den's inside. */
const BACKDROPS = backdropFiles()

export interface SpriteLock {
  showdown: {
    base: string
    credit: string
    /** SHA-256 by path under the base URL. */
    files: Record<string, string>
    /** What the battle sprites weigh together, in bytes, as pinned: the size of fetching them all (decision 385). */
    battleBytes?: number
  }
  pokeapi: {
    repository: string
    commit: string
    credit: string
    files: Record<string, string>
  }
  /** The fan pack's converted sprites (decisions 388 and 417). */
  pack: PackLock
}

export interface BackdropLock {
  base: string
  credit: string
  /** SHA-256 by file name under the base URL. */
  files: Record<string, string>
}

const pin = process.argv.includes('--pin')
const pinBackdrops = process.argv.includes('--pin-backdrops')
const lock = await readJson<SpriteLock>(LOCK_PATH)
const backdrops = await readJson<BackdropLock>(BACKDROP_LOCK_PATH)
const pokeapiBase = `https://raw.githubusercontent.com/${lock.pokeapi.repository}/${lock.pokeapi.commit}`

const playable = playableSpecies()
/** The names of the battle sprites' files: a species' is its id; a form's is its own (decisions 383 and 389), never worked out from its id. */
const speciesFiles = playable.map((entry) => entry.id)
/** The Pokémon none of which is female: no female picture is looked for. */
const genderless = new Set<string>(playable.filter((entry) => entry.gender === 'N').map((entry) => entry.id))
const forms = await formSprites(playable)
const formFiles = forms.map((form) => form.file)

/** The folders of battle sprites: Showdown's animated Gen 5 set, its later "ani" set, its Gen 5 stills, front and back. */
const BATTLE_FOLDERS = ['gen5ani', 'gen5ani-back', 'ani', 'ani-back', 'gen5', 'gen5-back']

/** Files that must exist. Type labels are not among them: the app draws its own, in both languages (decision 85). */
const required = [
  'pokemonicons-sheet.png',
  'itemicons-sheet.png',
  ...['Physical', 'Special', 'Status'].map((name) => `categories/${name}.png`),
]
/** A Pokémon's front and back sprite in one of Showdown's sets, by the name of its files. */
const pair = (set: string, file: string, suffix = ''): [string, string] => {
  const extension = set === 'gen5' ? 'png' : 'gif'
  return [`${set}/${file}${suffix}.${extension}`, `${set}-back/${file}${suffix}.${extension}`]
}

const bagTable = await readBagTable()
// Denborn's own items are shown with a PokéAPI item's icon (decisions 562 and 563).
const ownItems = (await readJson<{ ownItems?: Record<string, { icon: string }> }>(join(ROOT, 'data-sources/rulings.json'))).ownItems ?? {}
const pokeapiItems = [...Object.keys(bagTable.effects), ...Object.keys(bagTable.ppUps), ...bagTable.evolution, ...Object.values(ownItems).map((item) => item.icon)]
  // Items that are among Showdown's held items (the Berries) use its icon sheet instead.
  .filter((identifier) => {
    const item = Dex.items.get(identifier.replace(/-/g, ''))
    return !(item.exists && !item.isPokeball && !item.isNonstandard)
  })
  .map((identifier) => `sprites/items/${identifier}.png`)

async function fetchAll(base: string, paths: readonly string[], known: Record<string, string>, folder: string) {
  const found: Record<string, string> = {}
  const missing: string[] = []
  await inBatches(paths, 6, async (path) => {
    try {
      found[path] = await ensureFile({ url: `${base}/${path}`, path: join(OUT, folder, path), sha256: pin ? undefined : known[path] })
    } catch (error) {
      if (pin && error instanceof NotFoundError) missing.push(path)
      else throw error
    }
  })
  return { found, missing }
}

if (pin) {
  const needed = await fetchAll(SHOWDOWN, required, {}, '')
  if (needed.missing.length) throw new Error(`Showdown does not serve: ${needed.missing.join(', ')}`)
  // A battle sprite on this disk that the lock does not pin as Showdown's (one the pack gave, kept under the name
  // Showdown would give it, or one an interrupted run left) says nothing of what Showdown serves. It goes, so that
  // Showdown is asked again; the pack's come back from the pack.
  for (const folder of BATTLE_FOLDERS) {
    const files = await readdir(join(OUT, folder)).catch(() => [])
    await Promise.all(files.filter((name) => !(`${folder}/${name}` in lock.showdown.files)).map((name) => rm(join(OUT, folder, name), { force: true })))
  }
  // Battle sprites: Gen 5 animated first; then, for a Pokémon of Generations 6 to 9, the fan pack's (decision 388); for an
  // earlier one, Showdown's "ani" set (spec, section 6).
  const later = generationSixNeeds(playable)
  const laterFiles = new Set(later.map((need) => need.file))
  const packForms = await readJson<PackForms>(join(ROOT, 'data-sources/pack-forms.json'))
  const formNeeds = new Map(forms.map((form): [string, PackNeed] => [form.file, { file: form.file, num: form.num, species: form.species, forme: form.forme, female: false }]))
  const fromPack: string[] = []
  const battleFiles: Record<string, string> = {}
  let withFemale = 0
  const fallbacks: string[] = []
  const stills: string[] = []
  await inBatches([...speciesFiles, ...formFiles], 6, async (file) => {
    let set = 'gen5ani'
    let sprites = await fetchAll(SHOWDOWN, pair(set, file), {}, '')
    // A form (decision 421): the pack's where a row says which of its pictures it is, else Showdown's still.
    if (sprites.missing.length && formNeeds.has(file)) {
      if (file in packForms.files) {
        fromPack.push(file)
        return
      }
      set = 'gen5'
      sprites = await fetchAll(SHOWDOWN, pair(set, file), {}, '')
      if (sprites.missing.length) throw new Error(`No Gen 5-style picture of the form ${file}: neither Showdown's, nor a row of data-sources/pack-forms.json`)
      stills.push(file)
    }
    if (sprites.missing.length && laterFiles.has(file)) {
      fromPack.push(file)
      return
    }
    if (sprites.missing.length) {
      set = 'ani'
      sprites = await fetchAll(SHOWDOWN, pair(set, file), {}, '')
      if (sprites.missing.length) throw new Error(`Showdown has no battle sprite for ${file}`)
      fallbacks.push(file)
    }
    Object.assign(battleFiles, sprites.found)
    // A female sprite is only used when both its front and its back exist, of a Pokémon that can be female: Unown's letter F
    // is drawn as `unown-f`, which is a female's name.
    if (genderless.has(file)) return
    const female = await fetchAll(SHOWDOWN, pair(set, file, '-f'), {}, '')
    if (!female.missing.length) {
      Object.assign(battleFiles, female.found)
      withFemale++
    }
  })
  if (fallbacks.length) console.log(`Using the "ani" set for: ${fallbacks.join(', ')}`)
  if (stills.length) console.log(`Using Showdown's Gen 5 still pictures for: ${stills.join(', ')}`)
  // The pack's: those Showdown lacks, with their female pictures, which come from where their Pokémon's do; and the forms it gives.
  const packNeeds = [
    ...later.filter((need) => fromPack.includes(need.file) || (need.female && fromPack.includes(need.species))),
    ...fromPack.flatMap((file) => formNeeds.get(file) ?? []),
  ]
  const converted = await convertPack(packNeeds, packForms, { ...lock.pack.archives, folder: join(ROOT, lock.pack.archives.folder) })
  if (converted.problems.length) throw new Error(`The pack's sprites cannot be converted:\n  - ${converted.problems.join('\n  - ')}`)
  for (const note of converted.notes) console.log(note)
  for (const [path, bytes] of converted.files) {
    await mkdir(dirname(join(OUT, path)), { recursive: true })
    await writeFile(join(OUT, path), bytes)
  }
  lock.pack.files = Object.fromEntries([...converted.files].map(([path, bytes]) => [path, sha256(bytes)]))
  lock.pack.battleBytes = [...converted.files.values()].reduce((total, bytes) => total + bytes.length, 0)
  if (converted.files.size > 0) lock.pack.release = await writeReleaseArchive(converted.files)
  else delete lock.pack.release
  const icons = await fetchAll(pokeapiBase, pokeapiItems, {}, 'pokeapi')
  if (icons.missing.length) console.warn(`PokéAPI has no icon for: ${icons.missing.join(', ')}`)
  lock.showdown.files = { ...needed.found, ...battleFiles }
  // What fetching every battle sprite costs a device: said beside the offer to do so.
  const sizes = await Promise.all(Object.keys(battleFiles).map(async (path) => (await stat(join(OUT, path))).size))
  lock.showdown.battleBytes = sizes.reduce((total, size) => total + size, 0)
  lock.pokeapi.files = icons.found
  await writeJson(LOCK_PATH, lock)
  console.log(
    `Pinned ${Object.keys(lock.showdown.files).length} Showdown files (${withFemale} Pokémon with a female sprite, ${(lock.showdown.battleBytes / 1_048_576).toFixed(1)} MB of battle sprites) and ${Object.keys(lock.pokeapi.files).length} PokéAPI icons`,
  )
  if (lock.pack.release) {
    console.log(`Converted ${converted.files.size} sprites from the pack (${((lock.pack.battleBytes ?? 0) / 1_048_576).toFixed(1)} MB) into .cache/sprite-packs/converted/${lock.pack.release.asset}.`)
    console.log(`Before the cloud builds this, attach it to the release: gh release create ${lock.pack.release.tag} --repo ${lock.pack.release.repository} --title "Converted sprites of the fan pack" .cache/sprite-packs/converted/${lock.pack.release.asset}`)
    console.log(`(or, if the release exists: gh release upload ${lock.pack.release.tag} --repo ${lock.pack.release.repository} .cache/sprite-packs/converted/${lock.pack.release.asset}); it is fetched from ${releaseUrl(lock.pack.release)}`)
  }
} else {
  const pinned = (file: string): boolean => ['gen5ani', 'ani', 'gen5'].some((set) => pair(set, file).every((path) => path in lock.showdown.files || path in lock.pack.files))
  const absent = [...required.filter((path) => !(path in lock.showdown.files)), ...[...speciesFiles, ...formFiles].filter((file) => !pinned(file)).map((file) => `a battle sprite for ${file}`)]
  if (absent.length) throw new Error(`data-sources/sprites.lock.json lacks: ${absent.join(', ')}. Run with --pin after reviewing.`)
  await fetchAll(SHOWDOWN, Object.keys(lock.showdown.files), lock.showdown.files, '')
  await fetchAll(pokeapiBase, Object.keys(lock.pokeapi.files), lock.pokeapi.files, 'pokeapi')
  const packed = await ensurePackFiles(lock.pack, OUT)
  console.log(`Sprites ready: ${Object.keys(lock.showdown.files).length + Object.keys(lock.pokeapi.files).length + packed} files checked against the lock`)
}

if (pinBackdrops) {
  const found = await fetchAll(backdrops.base, BACKDROPS, {}, BACKDROP_FOLDER)
  if (found.missing.length) throw new Error(`Showdown does not serve: ${found.missing.join(', ')}`)
  backdrops.files = found.found
  await writeJson(BACKDROP_LOCK_PATH, backdrops)
  console.log(`Pinned ${Object.keys(backdrops.files).length} backdrop`)
} else {
  const absent = BACKDROPS.filter((name) => !(name in backdrops.files))
  if (absent.length) throw new Error(`data-sources/backdrops.lock.json lacks: ${absent.join(', ')}. Run with --pin-backdrops after reviewing.`)
  // Checked against the lock in every other run, --pin included: pinning the sprites leaves the backdrops as they are.
  await inBatches(Object.keys(backdrops.files), 6, (name) => ensureFile({ url: `${backdrops.base}/${name}`, path: join(OUT, BACKDROP_FOLDER, name), sha256: backdrops.files[name] }))
  console.log(`Backdrops ready: ${Object.keys(backdrops.files).length} file checked against the lock`)
}
