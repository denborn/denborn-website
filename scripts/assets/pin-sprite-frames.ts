/**
 * Pins where every battle sprite is held (decisions 482, 487 and 495), after
 * the sprites themselves are pinned (`pnpm data:pin` runs it last):
 *
 *   node scripts/assets/pin-sprite-frames.ts
 *
 * 1. The census of every pinned picture (`scripts/measure/sprite-census.ts`): the games' own origin of it (Black 2 and
 *    White 2's decompilation), or the fan pack's frame laid on it by its drawn pixels, with the pack's offsets.
 * 2. A side neither places shows the pack's own picture instead (decision 495), where the pack's picture of it is known
 *    by name (a row of `data-sources/pack-forms.json`, written here and checked by the conversion against Essentials'
 *    own names). A still form's two sides change together: a form is drawn from one set. The sides moved go from
 *    Showdown's section of the sprite lock to the pack's, and the pack's release archive is written anew: the owner
 *    attaches it to the release (decision 417) before the cloud builds it.
 * 3. Every picture's point, in its own pixels, with where it comes from and the SHA-256 of the file it was found on,
 *    into `data-sources/sprite-frames.json`; the sides no source places are listed there, never placed by eye.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Dex } from '@pkmn/dex'
import { type Census, type CensusEntry, runCensus } from '../measure/sprite-census.ts'
import { ROOT, readJson, sha256, stableJson, writeJson } from '../data/lib/pinned.ts'
import { readGif, shownFrames } from './lib/gif-read.ts'
import { type PackLock, writeReleaseArchive } from './lib/pack-release.ts'
import { pngBytes } from './lib/png.ts'
import { type PackForms, type PackNeed, convertPack } from './lib/pack-sprites.ts'
import { type PointSource, formNames, packGap, pointOf } from './lib/sprite-frames.ts'

const LOCK_PATH = join(ROOT, 'data-sources/sprites.lock.json')
const FORMS_PATH = join(ROOT, 'data-sources/pack-forms.json')
export const FRAMES_PATH = join(ROOT, 'data-sources/sprite-frames.json')
const OUT = join(ROOT, 'public/sprites')

/** What `data-sources/sprite-frames.json` holds. */
export interface SpriteFrames {
  /** The one number a side that brings the pack's placing onto the games' (decision 487). */
  gap: ReturnType<typeof packGap>
  /** Each pinned picture's point in its own pixels, by its path under public/sprites/. */
  points: Record<string, { x: number; y: number; from: 'games' | 'pack'; sha256: string }>
  /** The sides no source places, and why. */
  unplaced: Record<string, string>
}

const stemOf = (file: string): string => file.replace(/^[^/]+\//, '').replace(/\.(gif|png)$/, '')
const placed = (entry: CensusEntry): boolean => (entry.games !== undefined && 'origin' in entry.games) || (entry.pack?.hold !== undefined && entry.pack.metrics !== undefined)

/** The sprites whose picture of the pack is no GIF to make, each with why, found by a conversion: never switched to. */
const unconvertible = new Map<string, string>()

/** Why a side with no point cannot take the pack's picture instead, or nothing when it can. */
function notSwitchable(entry: CensusEntry): string | undefined {
  const failed = unconvertible.get(stemOf(entry.file))
  if (failed) return `the pack's picture of it is no GIF to make (${failed})`
  const chosen = entry.pack?.chosen
  if (!chosen) return entry.pack?.problem ?? `no picture of the pack is named for it (${entry.pack?.named ?? 'not looked for'})`
  if (!entry.pack?.frame) return entry.pack?.problem ?? `the pack has no ${entry.side} picture ${chosen.picture}`
  // A female shown with the male's drawing is not a female's picture.
  if (entry.female && !chosen.picture.endsWith('_female') && chosen.form === 0) return `the pack's ${chosen.picture} is not a female's picture`
  if (entry.female && chosen.picture === chosen.name) return `Essentials names the female form ${chosen.form}, of which the pack has no picture: its ${chosen.picture} is the male's`
  return undefined
}

/** The census's entries the pin acts on: battle sprites, from the front and from behind. */
function sidesToSwitch(census: Census): { switching: CensusEntry[]; unplaced: Map<string, string> } {
  const byStem = new Map<string, CensusEntry[]>()
  for (const entry of census.entries) byStem.set(stemOf(entry.file), [...(byStem.get(stemOf(entry.file)) ?? []), entry])
  const switching: CensusEntry[] = []
  const unplaced = new Map<string, string>()
  for (const sides of byStem.values()) {
    const lacking = sides.filter((entry) => !placed(entry))
    if (lacking.length === 0) continue
    // A still form is drawn from one set: both its sides change, or neither.
    const changing = lacking.some((entry) => entry.set === 'gen5') ? sides : lacking
    const why = changing.map(notSwitchable).find((reason) => reason !== undefined)
    if (why) for (const entry of lacking) unplaced.set(entry.file, why)
    else switching.push(...changing)
  }
  return { switching, unplaced }
}

/** The Essentials id of a side's Pokémon, as the pack names its pictures. */
let idOf: (entry: CensusEntry) => string = () => ''

/**
 * A row of `pack-forms.json` for a side to switch, where the conversion would not find its picture by itself: the
 * picture named by Essentials; for a side no source names one for (decision 498), its species' own, form 0.
 */
function rowOf(entry: CensusEntry, species: boolean): (PackForms['files'][string] & { why: string }) | undefined {
  if (species) {
    const id = idOf(entry)
    return { essentials: entry.num > 898 ? 'v22' : 'v21.1', name: id, form: 0, formName: formZeroName(id), picture: id, why: "Decision 498: no source places it or names the pack's picture of it, so its species' is shown." }
  }
  const chosen = entry.pack?.chosen
  if (!chosen?.essentials) return undefined
  const fallback = chosen.picture === chosen.name && chosen.form > 0 ? " The pack has no picture of its own for this form: Essentials shows form 0's, and so does this." : ''
  return { essentials: chosen.essentials.tag, name: chosen.name, form: chosen.form, formName: chosen.essentials.formName, picture: chosen.picture, why: `Decision 495: no source places Showdown's own drawing of it, so the pack's is shown.${fallback}` }
}

/** Essentials' name of a Pokémon's form 0, "" when it has none: read when the census is. */
let formZeroName: (id: string) => string = () => ''

const packForms = await readJson<PackForms>(FORMS_PATH)
const v22 = packForms.essentials.tags.v22?.commit ?? ''
const pokemonText = await readFile(join(ROOT, '.cache/essentials', v22, 'PBS/pokemon.txt'), 'utf8')
const essentialsIds = [...pokemonText.matchAll(/^\[([A-Za-z0-9_]+)\]\s*$/gm)].map((match) => match[1] ?? '')
const zeroNames = formNames(pokemonText, '')
idOf = (entry) => essentialsIds[entry.num - 1] ?? ''
formZeroName = (id) => zeroNames.get(id)?.[0]?.name ?? ''

/** The sprite lock's two sections, as this pin reads and writes them. */
type PinnedLock = { showdown: { files: Record<string, string>; battleBytes?: number }; pack: PackLock }

/**
 * One round: the census of what is pinned, and every side no source places switched to the pack's picture of it
 * (decisions 495 and 498). A side switched can make another of its Pokémon unplaced (a row names one picture for both
 * sides): rounds are run until one switches nothing.
 */
async function switchRound(): Promise<{ switched: number; unplaced: Map<string, string>; census: Census }> {
  const census = await runCensus()
  const { switching: placeable, unplaced } = sidesToSwitch(census)
  // Decision 498: a Pokémon one of whose sides no source places, nor names a picture of the pack for, is drawn with its
  // species' own pictures of the pack, from both sides.
  const byStem = new Map<string, CensusEntry[]>()
  for (const entry of census.entries) byStem.set(stemOf(entry.file), [...(byStem.get(stemOf(entry.file)) ?? []), entry])
  const toSpecies = [...new Set([...unplaced.keys()].map(stemOf))].flatMap((stem) => byStem.get(stem) ?? [])
  const switching = [...placeable, ...toSpecies]
  const lock = await readJson<PinnedLock>(LOCK_PATH)
  const forms = await readJson<PackForms>(FORMS_PATH)

  if (switching.length === 0) return { switched: 0, unplaced, census }
  {
    // The rows the conversion needs, checked by it against Essentials' own names; written as the file's own lines are,
    // once the conversion has made every picture.
    const added: string[] = []
    const species = new Set(toSpecies.map((entry) => entry.file))
    for (const entry of switching) {
      const made = rowOf(entry, species.has(entry.file))
      const stem = stemOf(entry.file)
      if (!made || stem in forms.files) continue
      const { why, ...row } = made
      forms.files[stem] = row
      added.push(`    ${JSON.stringify(stem)}: ${JSON.stringify({ ...row, note: why }).replace(/,"/g, ', "').replace(/":/g, '": ')}`)
    }
    const needs = [...new Map(switching.map((entry): [string, PackNeed] => {
      const stem = stemOf(entry.file)
      const forme = entry.form ? Dex.species.get(entry.form).forme : entry.female ? 'F' : Dex.species.get(entry.species).baseForme
      return [stem, { file: stem, num: entry.num, species: entry.species, forme, female: entry.female && !(stem in forms.files) }]
    })).values()]
    const converted = await convertPack(needs, forms, { ...lock.pack.archives, folder: join(ROOT, lock.pack.archives.folder) })
    // A picture that is no GIF to make is never switched to: the next round finds its sides unplaced, and decision 498 holds.
    if (converted.unconvertible.size > 0) {
      for (const [stem, why] of converted.unconvertible) {
        unconvertible.set(stem, why)
        console.log(`${stem}: the pack's picture is no GIF to make, so it is not switched to: ${why}`)
      }
      return { switched: converted.unconvertible.size, unplaced, census }
    }
    if (converted.problems.length) throw new Error(`The pack's pictures cannot be converted:\n  - ${converted.problems.join('\n  - ')}`)
    if (added.length > 0) {
      const text = await readFile(FORMS_PATH, 'utf8')
      const end = text.lastIndexOf('\n  }\n}')
      if (end < 0) throw new Error(`${FORMS_PATH} does not end as it did: its rows cannot be added`)
      await writeFile(FORMS_PATH, `${text.slice(0, end)},\n${added.join(',\n')}${text.slice(end)}`)
    }
    for (const entry of switching) {
      const stem = stemOf(entry.file)
      const animated = converted.files.get(`${entry.side === 'front' ? 'gen5ani' : 'gen5ani-back'}/${stem}.gif`)
      if (!animated) throw new Error(`The conversion gave no ${entry.side} picture of ${stem}`)
      // A still form stays a still (decision 421): the pack's first frame, cut to the same box, where Showdown's still was;
      // the game data, which says which set a form is drawn from, is then the same.
      const [first] = entry.set === 'gen5' ? shownFrames(readGif(animated, stem)) : []
      const bytes = first ? pngBytes(first) : animated
      const path = entry.set === 'gen5' ? entry.file : `${entry.side === 'front' ? 'gen5ani' : 'gen5ani-back'}/${stem}.gif`
      lock.pack.files[path] = sha256(bytes)
      await mkdir(dirname(join(OUT, path)), { recursive: true })
      await writeFile(join(OUT, path), bytes)
    }
    // Showdown's pictures of those sides are no longer what is shown.
    const moved = new Set(switching.map((entry) => entry.file))
    lock.showdown.files = Object.fromEntries(Object.entries(lock.showdown.files).filter(([path]) => !moved.has(path)))
    // What each section's battle sprites weigh, and the pack's archive, anew.
    const weigh = async (files: Record<string, string>): Promise<number> => {
      let total = 0
      for (const path of Object.keys(files).filter((one) => /^gen5(ani)?(-back)?\//.test(one))) total += (await readFile(join(OUT, path))).length
      return total
    }
    lock.showdown.battleBytes = await weigh(lock.showdown.files)
    lock.pack.battleBytes = await weigh(lock.pack.files)
    const all = new Map<string, Uint8Array>()
    for (const path of Object.keys(lock.pack.files)) all.set(path, await readFile(join(OUT, path)))
    lock.pack.release = await writeReleaseArchive(all)
    await writeJson(LOCK_PATH, lock)
    console.log(`${switching.length} sides now the pack's own picture (decision 495); the pack's archive is now ${lock.pack.release.asset}: attach it to the release ${lock.pack.release.tag} before the cloud builds this.`)
  }
  return { switched: switching.length, unplaced, census }
}

let round = await switchRound()
for (let rounds = 1; round.switched > 0; rounds++) {
  // A round that only finds pictures no GIF can be made of switches nothing: two more rounds than switching alone needs.
  if (rounds === 6) throw new Error('Six rounds of switching and still sides to switch: something switches back and forth')
  round = await switchRound()
}
const { census: final, unplaced } = round
const lock = await readJson<PinnedLock>(LOCK_PATH)

// The points, on the pictures as now pinned.
const sources = final.entries.map((entry): PointSource & { file: string } => {
  const offset = entry.side === 'front' ? entry.pack?.metrics?.front : entry.pack?.metrics?.back
  return {
    file: entry.file,
    side: entry.side,
    games: entry.games && 'origin' in entry.games ? entry.games.origin : undefined,
    pack: entry.pack?.hold && offset ? { hold: entry.pack.hold, offset } : undefined,
  }
})
const gap = packGap(sources)
const frames: SpriteFrames = { gap, points: {}, unplaced: {} }
const pinned = { ...lock.showdown.files, ...lock.pack.files }
for (const source of sources) {
  const point = pointOf(source, gap)
  const hash = pinned[source.file]
  if (point && hash) frames.points[source.file] = { x: Math.round(point.x * 100) / 100, y: Math.round(point.y * 100) / 100, from: point.from, sha256: hash }
  else frames.unplaced[source.file] = unplaced.get(source.file) ?? 'neither the games nor the pack place it'
}
await writeFile(FRAMES_PATH, `${stableJson(frames)}\n`)
const count = Object.keys(frames.points).length
console.log(`${count} pictures placed (${Object.values(frames.points).filter((one) => one.from === 'games').length} by the games' origin, the rest by the pack); ${Object.keys(frames.unplaced).length} not placed, listed in data-sources/sprite-frames.json.`)
console.log(`The gap a side, in DS pixels: front ${gap.front.x}, ${gap.front.y} over ${gap.front.count}; back ${gap.back.x}, ${gap.back.y} over ${gap.back.count}.`)
