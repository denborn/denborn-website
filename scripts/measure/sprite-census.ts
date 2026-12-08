/**
 * The census of every battle sprite the app can show (decision 482): for each
 * file the lock pins, what it is, how large it is, and what the games and the
 * fan games say of where it is held. Nothing in the app is read or changed.
 *
 * Sources, all read as data:
 * - the sprites themselves, as pinned (`data-sources/sprites.lock.json`, files in `public/sprites/`);
 * - the fan pack "Animated Pokemon System" 1.1.3, its pictures and its metrics, from the archives pinned in the lock;
 * - Pokémon Essentials' own names of the Pokémon (`PBS/pokemon.txt` at the commits `data-sources/pack-forms.json` pins);
 * - Black 2 and White 2's own sprites, from their decompilation (fuddlesworth/pokebw2 at commit 0d9be105, GPL-3.0;
 *   figures only), fetched into `.cache/sprite-packs/pokebw2` as a sparse clone of the folders read.
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Dex } from '@pkmn/dex'
import { unzipSync } from 'fflate'
import { type BwSpriteFiles, bestFit, firstFrameMask, puppetBox } from '../assets/lib/bw-sprites.ts'
import { readGif, shownFrames } from '../assets/lib/gif-read.ts'
import { roundedAlpha } from '../assets/lib/pack.ts'
import type { PackForms } from '../assets/lib/pack-sprites.ts'
import { type Picture, type Rect, cut, pngIndices, pngPicture } from '../assets/lib/png.ts'
import { type EssentialsNames, type PackFrame, type PackMetrics, type PackPicture, drawnBox, formNames, gamesForm, layStrip, metricsFor, namePackPicture, packFrameOf, readMetrics, sameShare, squareLead } from '../assets/lib/sprite-frames.ts'
import { buildDataPack } from '../data/lib/build.ts'
import { CACHE, ROOT, readJson, sha256 } from '../data/lib/pinned.ts'

export const CENSUS_PATH = join(ROOT, 'tmp/sprite-placement/census.json')
/**
 * Where Essentials holds a side's Pokémon against the drawn ellipse of its own base pictures (`indoor1_base0` and
 * `indoor1_base1` of v22, the pack's Sprite Positioner's; 512×64 held by its bottom edge at (128, 304), 256×128 by its
 * middle at (384, 176), their ellipses drawn from (36, 14) 440×50 and (4, 36) 248×60): in DS pixels from the ellipse's
 * middle, down. The pack's offsets were set against these.
 */
export const ESSENTIALS_HOLD_BELOW_BASE = { far: -1, near: 12.5 } as const

/** What the board of calibration draws its outlines from, when the census has been taken (`src/app/SpritePlacement.stories.tsx`). */
export const HOLDS_PATH = join(ROOT, 'tmp/sprite-placement/holds.json')

/** Each picture's size, the games' origin in it and the pack's hold point and offset, by its address: little enough for the board. */
export interface Hold {
  width: number
  height: number
  games?: { x: number; y: number }
  pack?: { x: number; y: number; side: number; offset: { x: number; y: number } }
}

function holdsOf(entries: readonly CensusEntry[]): Record<string, Hold> {
  return Object.fromEntries(
    entries.map((entry): [string, Hold] => {
      const offset = entry.side === 'front' ? entry.pack?.metrics?.front : entry.pack?.metrics?.back
      const hold: Hold = { width: entry.size.width, height: entry.size.height }
      if (entry.games && 'origin' in entry.games) hold.games = entry.games.origin
      if (entry.pack?.hold && entry.pack.frame && offset) hold.pack = { ...entry.pack.hold, side: entry.pack.frame.side, offset: { x: offset.x, y: offset.y } }
      return [`/sprites/${entry.file}`, hold]
    }),
  )
}

const BW = {
  repository: 'https://github.com/fuddlesworth/pokebw2.git',
  commit: '0d9be105b563c48dbff260a1e8d2e127f91ae35b',
  folder: join(CACHE, 'sprite-packs', 'pokebw2'),
  paths: [
    'res/pokemon/*/front*',
    'res/pokemon/*/back*',
    'res/pokemon/*/form_*/front*',
    'res/pokemon/*/form_*/back*',
    'res/pokemon/*/data.json',
    '/docs/cells-and-animations.md',
    '/src/pml/pml_multi_cell_sprite.c',
    '/src/battle/view/view_multi_cell_sprite.c',
    '/src/battle/view/view_camera.c',
  ],
}
/** The last Pokémon Black 2 and White 2 have. */
const LAST_IN_BW = 649
const PACK_FOLDER = 'Animated Pokemon Sprites/Graphics/Pokemon'

type Side = 'front' | 'back'

/** What the census says of one sprite file. */
export interface CensusEntry {
  file: string
  side: Side
  source: 'showdown' | 'pack'
  set: 'gen5ani' | 'gen5'
  /** The Pokémon's National Pokédex number, its species' id, its form's id when it is one, and whether it is a female picture. */
  num: number
  species: string
  form?: string | undefined
  female: boolean
  size: { width: number; height: number }
  frames: number
  /** Where anything is drawn over all its frames, in its own pixels. */
  drawn: Rect | undefined
  /** Black and White's own origin, in this file's pixels, where the games' first frame lies on its own; or why not. */
  games?: { origin: { x: number; y: number }; share: number; folder: string; reach: Rect } | { problem: string }
  /** The fan pack's picture of it, its square frame, and its numbers. */
  pack?: {
    picture: string
    frame?: PackFrame
    lead?: ReturnType<typeof squareLead>
    /** Where the middle of the square's bottom edge is, in this file's pixels: proven only for the pack's own files, and for Showdown's where the twin is the same picture. */
    hold?: { x: number; y: number }
    /** The pack's picture against this one, when this one is Showdown's: the boxes' sizes, and how alike their first frames are. */
    twin?: { box: { width: number; height: number }; sameSize: boolean; withinOne: boolean; firstShare: number | undefined }
    metrics?: PackMetrics
    from?: string
    problem?: string
    /** How its picture was named, and the picture when one was. */
    named?: string
    chosen?: PackPicture
    /** For Showdown's picture: the pack's picture and frame laid on it exactly, and how many of the pack's pictures lie alike (recolours). */
    laid?: { picture: string; frame: number; alike: number }
  }
}

export interface Census {
  generated: string
  sources: Record<string, string>
  entries: CensusEntry[]
  /** Files in the sprites' folders that the lock does not pin. */
  unpinned: string[]
  metricsTwice: string[]
  metricsProblems: string[]
}

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

/** The decompilation's sprite folders, at the pinned commit. */
function decompilation(): string {
  const { folder, repository, commit, paths } = BW
  if (!existsSync(join(folder, '.git'))) git('clone', '--quiet', '--filter=blob:none', '--no-checkout', repository, folder)
  git('-C', folder, 'sparse-checkout', 'set', '--no-cone', ...paths)
  git('-C', folder, 'checkout', '--quiet', commit)
  if (git('-C', folder, 'rev-parse', 'HEAD') !== commit) throw new Error(`${folder} is not at commit ${commit}`)
  return folder
}

/** The decompilation's folder of a species, named after its English name ("Mr. Mime" → `mr_mime`). */
const bwFolderName = (name: string): string =>
  name
    .toLowerCase()
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')

interface Sprite {
  num: number
  species: string
  form?: string
  female: boolean
  /** The games' number of the form (`gamesForm`); none for a form the games do not have. */
  formIndex: number | undefined
  /** Showdown's name of the form shown ("Origin", "Meadow" for Vivillon's own); empty for a species of one look. */
  forme: string
}

/**
 * Each sprite file's name (no folder, no extension) and the Pokémon it shows, from the game data as the build makes it:
 * made here, not read from `src/data/generated/pack.json`, which cannot be written until every picture's point is pinned.
 */
async function spritesByFile(): Promise<Map<string, Sprite>> {
  const { pack, problems } = await buildDataPack()
  if (problems.length > 0) throw new Error(`The game data cannot be made, so neither can the census:\n  - ${problems.join('\n  - ')}`)
  const byFile = new Map<string, Sprite>()
  for (const species of Object.values(pack.species)) {
    const forme = Dex.species.get(species.id).baseForme
    byFile.set(species.id, { num: species.num, species: species.id, female: false, formIndex: 0, forme })
    // Only a Pokémon with a female picture: Unown's letter F is drawn as `unown-f`, which is a female's name.
    if (species.femaleSprite) byFile.set(`${species.id}-f`, { num: species.num, species: species.id, female: true, formIndex: 0, forme })
  }
  for (const form of Object.values(pack.forms)) {
    const formIndex = gamesForm(Dex.species.get(form.of).formeOrder ?? [], Dex.species.get(form.id).name)
    const file = form.spriteFile
    // A female form is drawn with its species' female pictures (decision 409): its file is the species', already listed.
    if (byFile.has(file)) continue
    const forme = Dex.species.get(form.id).forme
    byFile.set(file, { num: form.num, species: form.of, form: form.id, female: false, formIndex, forme })
    if (form.femaleSprite) byFile.set(`${file}-f`, { num: form.num, species: form.of, form: form.id, female: true, formIndex, forme })
  }
  return byFile
}

/** Essentials' own id of each Pokémon by its National Pokédex number: the order of the sections of its `pokemon.txt`. */
function essentialsIds(pokemon: string): string[] {
  return [...pokemon.matchAll(/^\[([A-Za-z0-9_]+)\]\s*$/gm)].map((match) => match[1] ?? '')
}

/** A side of a sprite's files in the decompilation, with the picture its quads are cut from. */
async function bwFiles(folder: string, side: Side, female: boolean): Promise<BwSpriteFiles | undefined> {
  const read = (name: string): Promise<Buffer> => readFile(join(folder, `${side}_${name}`))
  const sheet = join(folder, `${side}${female ? '_female' : ''}.png`)
  if (!existsSync(join(folder, `${side}_info.bin`)) || !existsSync(sheet)) return undefined
  return {
    info: await read('info.bin'),
    multiCells: await read('multi_cells.nmcr'),
    animations: await read('animations.nanr.lz11'),
    multiAnimations: await read('multi_animations.nmar'),
    sheet: pngIndices(await readFile(sheet), sheet),
  }
}

/** The pack's frames of a strip cut to the box they draw in: what the conversion writes, before it is a GIF. */
function croppedFirst(strip: Picture, frame: PackFrame): Picture {
  return cut(strip, { x: frame.box.x, y: frame.box.y, width: frame.box.width, height: frame.box.height })
}

/** The section a picture's numbers would come from if it had its own (`KINGAMBIT`, `CHARIZARD,1`, `PIKACHU,,female`). */
export function ownSection(entry: CensusEntry): string | undefined {
  const picture = entry.pack?.picture
  if (!picture) return undefined
  const female = picture.endsWith('_female')
  const base = picture.replace(/_female$/, '')
  const form = /^(.*)_(\d+)$/.exec(base)
  return form ? `${form[1]},${form[2]}${female ? ',female' : ''}` : female ? `${base},,female` : base
}

export async function runCensus(): Promise<Census> {
  const lock = await readJson<{
    showdown: { files: Record<string, string> }
    pack: { files: Record<string, string>; archives: { folder: string; sprites: { file: string; sha256: string }; plugin: { file: string; sha256: string } } }
  }>(join(ROOT, 'data-sources/sprites.lock.json'))
  const packForms = await readJson<PackForms>(join(ROOT, 'data-sources/pack-forms.json'))
  const sprites = await spritesByFile()
  const bwRoot = join(decompilation(), 'res/pokemon')

  // Essentials' ids: v21.1 to Calyrex, v22 after (as the pack's conversion reads them).
  const tags = packForms.essentials.tags
  const v22 = tags.v22?.commit
  if (!v22) throw new Error('data-sources/pack-forms.json pins no Essentials v22')
  const ids = essentialsIds(await readFile(join(CACHE, 'essentials', v22, 'PBS/pokemon.txt'), 'utf8'))

  // The pack's two archives, checked against the lock.
  const archive = async (which: 'sprites' | 'plugin', wanted: (name: string) => boolean): Promise<Record<string, Uint8Array>> => {
    const { file, sha256: expected } = lock.pack.archives[which]
    const bytes = await readFile(join(ROOT, lock.pack.archives.folder, file))
    if (sha256(bytes) !== expected) throw new Error(`${file} is not the archive pinned`)
    return unzipSync(bytes, { filter: (entry) => wanted(entry.name) })
  }
  const strips = await archive('sprites', (name) => /\/(Front|Back)\/[^/]+\.png$/.test(name) && name.startsWith(PACK_FOLDER))
  const metricsFiles = await archive('plugin', (name) => /^PBS\/pokemon_metrics.*\.txt$/.test(name))
  /** A strip of the pack, its half transparent pixels made clear or solid as the conversion makes them; read once. */
  const stripsRead = new Map<string, Picture | undefined>()
  const stripOf = (side: Side, picture: string): Picture | undefined => {
    const key = `${PACK_FOLDER}/${side === 'front' ? 'Front' : 'Back'}/${picture}.png`
    if (!stripsRead.has(key)) {
      const bytes = strips[key]
      stripsRead.set(key, bytes && roundedAlpha(pngPicture(bytes, picture)).picture)
    }
    return stripsRead.get(key)
  }
  const essentials: EssentialsNames = {
    v21: formNames(await readFile(join(CACHE, 'essentials', tags['v21.1']?.commit ?? '', 'PBS/pokemon.txt'), 'utf8'), await readFile(join(CACHE, 'essentials', tags['v21.1']?.commit ?? '', 'PBS/pokemon_forms.txt'), 'utf8')),
    v22: formNames(await readFile(join(CACHE, 'essentials', v22, 'PBS/pokemon.txt'), 'utf8'), await readFile(join(CACHE, 'essentials', v22, 'PBS/pokemon_forms.txt'), 'utf8')),
  }
  const metrics = readMetrics(Object.entries(metricsFiles).map(([name, bytes]) => ({ name, text: new TextDecoder().decode(bytes) })))

  const pinned = [
    ...Object.keys(lock.showdown.files).map((file) => ({ file, source: 'showdown' as const })),
    ...Object.keys(lock.pack.files).map((file) => ({ file, source: 'pack' as const })),
  ].filter(({ file }) => /^gen5(ani)?(-back)?\//.test(file))

  const entries: CensusEntry[] = []
  for (const { file, source } of pinned.sort((a, b) => a.file.localeCompare(b.file))) {
    const [folder = '', name = ''] = file.split('/')
    const stem = name.replace(/\.(gif|png)$/, '')
    const side: Side = folder.endsWith('-back') ? 'back' : 'front'
    const set = folder.startsWith('gen5ani') ? 'gen5ani' : 'gen5'
    const sprite = sprites.get(stem)
    if (!sprite) throw new Error(`${file}: the game data has no Pokémon whose sprite this is`)
    const bytes = await readFile(join(ROOT, 'public/sprites', file))
    let size: { width: number; height: number }
    let frames: number
    let drawn: Rect | undefined
    let first: Picture
    if (set === 'gen5ani') {
      const gif = readGif(bytes, file)
      size = { width: gif.width, height: gif.height }
      frames = gif.frames.length
      drawn = drawnBox(gif)
      const [shown] = shownFrames(gif)
      if (!shown) throw new Error(`${file}: no frame`)
      first = shown
    } else {
      first = pngPicture(bytes, file)
      size = { width: first.width, height: first.height }
      frames = 1
      drawn = drawnBox({ width: first.width, height: first.height, frames: [{ rect: { x: 0, y: 0, width: first.width, height: first.height }, pixels: first.pixels, delay: 0, disposal: 'keep' }] })
    }
    const entry: CensusEntry = { file, side, source, set, num: sprite.num, species: sprite.species, form: sprite.form, female: sprite.female, size, frames, drawn }

    // The games' own origin (Generations 1 to 5): their first frame laid on this file's.
    const inBw = sprite.num <= LAST_IN_BW && set === 'gen5ani'
    if (inBw && sprite.formIndex === undefined) entry.games = { problem: `a form outside ${sprite.species}'s forms (${sprite.forme}): Black and White 2 do not have it` }
    else if (inBw && sprite.formIndex !== undefined) {
      const species = join(bwRoot, bwFolderName(Dex.species.get(sprite.species).name))
      const forms = (JSON.parse(await readFile(join(species, 'data.json'), 'utf8')) as { forms?: { count?: number; sprite_offset?: number } }).forms
      // A form the games have no sprite of its own for is drawn with the species' puppet in other colours (Arceus's types).
      const ownSprite = sprite.formIndex > 0 && existsSync(join(species, `form_${sprite.formIndex}`))
      const recoloured = sprite.formIndex > 0 && !ownSprite && sprite.formIndex < (forms?.count ?? 1) && forms?.sprite_offset === 0
      const folderPath = ownSprite ? join(species, `form_${sprite.formIndex}`) : species
      const files = sprite.formIndex > 0 && !ownSprite && !recoloured ? undefined : await bwFiles(folderPath, side, sprite.female)
      if (!files)
        entry.games = { problem: sprite.formIndex >= (forms?.count ?? 1) ? `a form Black and White 2 do not have (form ${sprite.formIndex} of ${forms?.count ?? 1})` : `no ${side}${sprite.female ? ' female' : ''} sprite in ${folderPath.replace(ROOT, '')}` }
      else {
        try {
          const mask = firstFrameMask(files, file)
          const fit = bestFit(mask, first)
          const reach = puppetBox(files, file)
          const origin = { x: fit.x - mask.left, y: fit.y - mask.top }
          entry.games = {
            origin,
            share: fit.share,
            folder: folderPath.replace(ROOT, ''),
            reach: { x: reach.left + origin.x, y: reach.top + origin.y, width: reach.right - reach.left, height: reach.bottom - reach.top },
          }
        } catch (error) {
          entry.games = { problem: error instanceof Error ? error.message : String(error) }
        }
      }
    }

    // The pack's picture of it, by name, and where its frame lies on this file.
    const named = namePackPicture({ stem, sprite: { female: sprite.female, forme: sprite.forme }, row: packForms.files[stem], id: ids[sprite.num - 1] ?? '', essentials, has: (picture) => stripOf(side, picture) !== undefined })
    const [chosen] = named.pictures
    const packEntry: NonNullable<CensusEntry['pack']> = { picture: chosen?.picture ?? named.pictures.map((one) => one.picture).join(' or '), named: named.how, ...(named.pictures.length === 1 && chosen ? { chosen } : {}) }
    const metricsOf = (one: PackPicture): ReturnType<typeof metricsFor> => metricsFor(metrics.sections, one.name, one.form, one.female)
    if (named.pictures.length === 1 && chosen) {
      const found = metricsOf(chosen)
      if (found.metrics) packEntry.metrics = found.metrics
      if (found.from) packEntry.from = found.from
    }
    const strip = chosen ? stripOf(side, chosen.picture) : undefined
    /** The pack's frame of a strip, or why it has none: a strip that is no row of square frames is drawn nowhere (Gigantamax Corviknight's). */
    const frameOrWhy = (picture: Picture, name: string): ReturnType<typeof packFrameOf> | string => {
      try {
        return packFrameOf(picture, name)
      } catch (error) {
        return error instanceof Error ? error.message : String(error)
      }
    }
    const chosenFrame = chosen && strip ? frameOrWhy(strip, chosen.picture) : undefined
    if (!chosen || !strip) packEntry.problem = named.pictures.length === 0 ? 'the pack has no picture of it' : `the pack has no ${side} picture ${packEntry.picture}`
    else if (typeof chosenFrame === 'string') packEntry.problem = chosenFrame
    else if (chosenFrame) {
      const frame = chosenFrame
      packEntry.frame = frame
      packEntry.lead = squareLead(frame)
      if (source === 'pack') {
        // The conversion cuts the strip to its box: the square's bottom middle is where the box was.
        if (frame.box.width !== size.width || frame.box.height !== size.height) packEntry.problem = `the pack's box ${frame.box.width}×${frame.box.height} is not this file's ${size.width}×${size.height}`
        else packEntry.hold = { x: frame.side / 2 - frame.box.x, y: frame.side - frame.box.y }
      } else {
        const sameSize = frame.box.width === size.width && frame.box.height === size.height
        packEntry.twin = {
          box: { width: frame.box.width, height: frame.box.height },
          sameSize,
          withinOne: Math.abs(frame.box.width - size.width) <= 1 && Math.abs(frame.box.height - size.height) <= 1,
          firstShare: sameShare(croppedFirst(strip, frame), first),
        }
        // Showdown's picture borrows the pack's frame only where one of the pack's frames lies on its first frame exactly.
        const unreadable: string[] = []
        const candidates = named.pictures.flatMap((one) => {
          const own = stripOf(side, one.picture)
          if (!own) return []
          try {
            const laid = layStrip(first, own, one.picture)
            return laid ? [{ one, laid }] : []
          } catch (error) {
            unreadable.push(error instanceof Error ? error.message : String(error))
            return []
          }
        })
        const holds = new Set(candidates.map(({ laid }) => `${laid.hold.x},${laid.hold.y}`))
        const offsets = new Set(candidates.map(({ one }) => JSON.stringify(side === 'front' ? metricsOf(one).metrics?.front : metricsOf(one).metrics?.back)))
        const [laidOne] = candidates
        if (laidOne && holds.size === 1 && offsets.size === 1) {
          packEntry.hold = laidOne.laid.hold
          packEntry.laid = { picture: laidOne.one.picture, frame: laidOne.laid.frame, alike: candidates.length }
          const found = metricsOf(laidOne.one)
          if (found.metrics) packEntry.metrics = found.metrics
          if (found.from) packEntry.from = found.from
        } else if (candidates.length > 1) packEntry.problem = `${candidates.length} of the pack's pictures lie on it, with other holds or offsets: which one is not known`
        else if (unreadable.length > 0) packEntry.problem = `none of the pack's pictures lies on it; unreadable: ${unreadable.join('; ')}`
      }
    }
    entry.pack = packEntry
    entries.push(entry)
  }

  // Files in the sprites' folders the lock does not pin.
  const unpinned: string[] = []
  for (const folder of ['gen5ani', 'gen5ani-back', 'gen5', 'gen5-back']) {
    for (const name of await readdir(join(ROOT, 'public/sprites', folder)).catch(() => [])) {
      const file = `${folder}/${name}`
      if (!(file in lock.showdown.files) && !(file in lock.pack.files)) unpinned.push(file)
    }
  }

  const census: Census = {
    generated: new Date().toISOString(),
    sources: {
      decompilation: `${BW.repository} at ${BW.commit}`,
      pack: `${lock.pack.archives.sprites.file} (${lock.pack.archives.sprites.sha256.slice(0, 12)}), ${lock.pack.archives.plugin.file} (${lock.pack.archives.plugin.sha256.slice(0, 12)})`,
      essentials: `PBS/pokemon.txt at ${v22}`,
    },
    entries,
    unpinned,
    metricsTwice: metrics.twice,
    metricsProblems: metrics.problems,
  }
  await mkdir(join(ROOT, 'tmp/sprite-placement'), { recursive: true })
  await writeFile(CENSUS_PATH, JSON.stringify(census, null, 1))
  await writeFile(HOLDS_PATH, JSON.stringify({ essentialsBelowBase: ESSENTIALS_HOLD_BELOW_BASE, pictures: holdsOf(entries) }))
  return census
}
