/**
 * The fan project's animations made into the app's own files (decisions 438,
 * 466, 467, 478 to 480), on the owner's machine (ffmpeg makes the sounds WAV,
 * as decision 450's two are):
 *
 *   node scripts/assets/pin-animations.ts
 *
 * It takes what a fight may play: every move's animation with its foe's
 * version and their later parts, and the shared ones. Each is read strictly
 * (scripts/assets/lib/essentials-animations.ts): what the reader does not know
 * stops it. A file named as RPG Maker's stock, or one the archive lacks, takes
 * the stand-in data-sources/animation-stand-ins.json names; an animation drawn
 * on a sheet left out takes a whole stand-in animation. It writes
 * public/animations/ (git-ignored, served beside the app) with its list, the
 * archive of all of it for a release of this repository, the lock that pins
 * each file (data-sources/animations.lock.json, which the build's
 * scripts/assets/sync-animations.ts follows), and a report in
 * data-sources/reports/animations.md. Nothing in the archive is run.
 */
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, extname, join, relative } from 'node:path'
import { Dex } from '@pkmn/dex'
import { unzipSync } from 'fflate'
import { ANIMATION_FPS, type AnimationData, type AnimationFile, animationFile } from '../../src/animations/animation.ts'
import { CACHE, ROOT, ensureFile, inBatches, readJson, sha256, stableJson, writeJson } from '../data/lib/pinned.ts'
import type { BwList } from '../../src/animations/list.ts'
import { ANIMATION_RELEASE, ANIMATION_RELEASES, type AnimationLock, writeAnimationArchive } from './lib/animation-lock.ts'
import { BW_DECOMPILATION, bwDecompilation, pinBlackAndWhite } from './lib/bw-pin.ts'
import { convertAnimation } from './lib/animation-convert.ts'
import { type EssentialsAnimation, animationName, animationPlaces, essentialsAnimation, flashesInASecond, isLaterPart } from './lib/essentials-animations.ts'
import { FAN_ARCHIVE, fanArchiveBytes } from './lib/fan-project.ts'
import { encodeWav } from './lib/ffmpeg.ts'
import { hueShifted } from './lib/hue.ts'
import { readMarshal } from './lib/marshal.ts'
import { blank, paste, pngBytes, pngPicture, readPng, resized, trimmed } from './lib/png.ts'
import { DRAWING_SOUNDS, drawnAs } from './lib/showdown-max-moves.ts'
import { type Background, cellFit, filteredPixels, gradientPicture } from './lib/showdown-scene.ts'
import { SHOWDOWN_FX, standInVariants } from './lib/showdown-stand-ins.ts'

const OUT = join(ROOT, 'public', 'animations')
const WORK = join(CACHE, 'effects-packs', 'work', 'animations')
const PACK = join(ROOT, 'src/data/generated/pack.json')
const STAND_INS = join(ROOT, 'data-sources/animation-stand-ins.json')
const REPORT = join(ROOT, 'data-sources/reports/animations.md')
const LOCK = join(ROOT, 'data-sources/animations.lock.json')
/** WCAG 2.3.1's limit, decision 479. */
const FLASHES_A_SECOND = 3

interface StandIns {
  leftOut: { sheets: string[]; sounds: string[] }
  sounds: Record<string, string>
  sheets: Record<string, string>
  animations: Record<string, string>
}

/** What the app reads beside the animations: where each of them, each sheet with its size, and each sound is. */
export interface AnimationList {
  /** Which version of the files this is: a device keeps them in a cache named after it. */
  version: string
  animations: Record<string, string>
  sheets: Record<string, { url: string; width: number; height: number }>
  sounds: Record<string, string>
  /** Showdown's pictures laid on the scene: a weather and a terrain while it lasts (decision 473), the doll while it stands (471). */
  pictures: Record<string, string>
  /** Black and White 2's own move animations (decision 483). */
  bw: BwList
  /** The move whose animation each Max Move and G-Max Move plays (decisions 559 to 571), where it is another's. */
  aliases: Record<string, string>
}

/**
 * Showdown's pictures laid on the scene, by their id in the list, with where it serves each and their checksums as
 * served on 2026-12-05: a weather's and a terrain's (its `fx/`, CC0, decision 473), and Substitute's doll from the
 * front and the back (its `sprites/substitutes/`, Black and White's own, decisions 471 and 472).
 */
const SHOWDOWN_PICTURES: Record<string, { served: string; sha256: string; trim?: true }> = {
  'weather-raindance': { served: 'fx/weather-raindance.jpg', sha256: '3428b21efff6e4952e95f224a70bdf8581435d598f31be629182a41206ff7351' },
  'weather-sunnyday': { served: 'fx/weather-sunnyday.jpg', sha256: '0e9a3d94d3c13148c16566b75bfbf8734cdca0ef9981c04c77df73d2c2a4c641' },
  'weather-sandstorm': { served: 'fx/weather-sandstorm.png', sha256: '3f0bb560e27af267e6279ec557604803a1613873d3fca2ce969ea385128bf996' },
  'weather-hail': { served: 'fx/weather-hail.png', sha256: 'b7a7b05293072b0b0bc6b572118c3fde7952562582a0c3acd65399567cfbc543' },
  'weather-strongwind': { served: 'fx/weather-strongwind.png', sha256: '99bd7782e737cf5249b5d33d19e6d43a6782884fdfb3f48c1a42839267cb560b' },
  'weather-electricterrain': { served: 'fx/weather-electricterrain.png', sha256: 'b11bdd8be2b2fcb6cd9381a7fa0f34ba92a0ddb4b7c81b151a245d1c532d9b4e' },
  'weather-grassyterrain': { served: 'fx/weather-grassyterrain.png', sha256: '8b43dfeeb82796ecb7954e08f073245471895178caa888d3fd0e911fb424e9af' },
  'weather-mistyterrain': { served: 'fx/weather-mistyterrain.png', sha256: '756c1ce1b0509d89de92af076debfd7e90282e79eb7acda89f82a1fcb723c902' },
  'weather-psychicterrain': { served: 'fx/weather-psychicterrain.png', sha256: '965e78483e5b2e8b334b47d4efbf1cc514a7557367a8fa26f086b7499c6f4d62' },
  // Cut down to the doll, as Showdown's animated Gen 5 sprites of the Pokémon are: the scene stands a picture on its
  // bottom. Once Pokémon are put by their whole frame (decision 482, tasks/SPRITE_PLACEMENT_PLAN.md), the doll is too:
  // these pictures are that frame, and the cut goes.
  'doll-front': { served: 'sprites/substitutes/gen5/substitute.png', sha256: '321908092fde242e3b329b79b8790e401a0c41a123e4aa55b5ccfa15d170203c', trim: true },
  'doll-back': { served: 'sprites/substitutes/gen5-back/substitute.png', sha256: '00b896f8a269f24dfa587dfbc06b89708aac3b056aaded062470f742f3b984ca', trim: true },
}

/** A PNG's size, from its header. */
function pngSize(png: Uint8Array): { width: number; height: number } {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

const standIns = await readJson<StandIns>(STAND_INS)
const pack = await readJson<{ moves: Record<string, unknown> }>(PACK).catch(() => {
  throw new Error(`${PACK} is missing: run pnpm data first`)
})
const moves = Object.keys(pack.moves).map((id) => id.toUpperCase())
const problems: string[] = []
const applied: string[] = []

// --- The archive ---------------------------------------------------------------

const bytes = await fanArchiveBytes()
const entries = new Map<string, number>()
const data = unzipSync(bytes, {
  filter: (file) => {
    entries.set(file.name, file.originalSize)
    return file.name === FAN_ARCHIVE.data
  },
})[FAN_ARCHIVE.data]
if (!data) throw new Error(`the archive has no ${FAN_ARCHIVE.data}`)
const places = animationPlaces(readMarshal(data))
const names = places.map(animationName)
const firstPlace = new Map<string, number>()
names.forEach((name, index) => {
  if (!firstPlace.has(name)) firstPlace.set(name, index)
})

const stem = (name: string): string => name.replace(/\.(png|wav|ogg|mp3)$/i, '').toLowerCase()
const slug = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
/** Each file's id, from its name; a name with no letter or digit, or one another file's already has, takes a part of its checksum. */
const ids = new Map<string, string>()
function idOf(entry: string, prefix: string): string {
  const named = slug(stem(entry.slice(prefix.length)))
  let id = named === '' ? `file-${sha256(new TextEncoder().encode(entry)).slice(0, 8)}` : named
  if (ids.has(id) && ids.get(id) !== entry) id = `${id}-${sha256(new TextEncoder().encode(entry)).slice(0, 8)}`
  ids.set(id, entry)
  return id
}
/** A folder's files by name without extension, lower case: Essentials looks a file up so, and takes the first of a sorted listing. */
function folder(prefix: string): Map<string, string> {
  const files = new Map<string, string>()
  for (const name of [...entries.keys()].filter((entry) => entry.startsWith(prefix) && !entry.endsWith('/')).sort()) {
    const key = stem(name.slice(prefix.length))
    if (!files.has(key)) files.set(key, name)
  }
  return files
}
const sheetFiles = folder(FAN_ARCHIVE.sheets)
const soundFiles = folder(FAN_ARCHIVE.sounds)
const leftOut = { sheets: new Set(standIns.leftOut.sheets.map(stem)), sounds: new Set(standIns.leftOut.sounds.map(stem)) }
const standInOf = (table: Record<string, string>, name: string): string | undefined =>
  Object.entries(table).find(([from]) => stem(from) === stem(name))?.[1]

/** The archive's entry a name of the animations comes to, after the stand-ins; `undefined` when nothing is played. */
function resolve(kind: 'sheets' | 'sounds', name: string, by: string, depth = 0): string | undefined {
  const files = kind === 'sheets' ? sheetFiles : soundFiles
  const table = kind === 'sheets' ? standIns.sheets : standIns.sounds
  const missing = !files.has(stem(name))
  if (!leftOut[kind].has(stem(name)) && !missing) return files.get(stem(name))
  const standIn = depth === 0 ? standInOf(table, name) : undefined
  if (standIn === undefined) {
    problems.push(`${by}: ${kind === 'sheets' ? 'sheet' : 'sound'} "${name}" is ${missing ? 'missing from the archive' : 'left out'} and has no stand-in`)
    return undefined
  }
  const found = resolve(kind, standIn, by, depth + 1)
  if (found !== undefined) applied.push(`${by}: "${name}" ${missing ? '(missing)' : '(RPG Maker)'} → "${standIn}"`)
  return found
}

// --- What a fight may play ---------------------------------------------------------

/**
 * Every place of an animation and its later parts, read strictly. A place named a placeholder is a part when it draws
 * something (Present's heal); an empty one is not.
 */
function readWithParts(name: string): EssentialsAnimation[] | undefined {
  const first = firstPlace.get(name)
  if (first === undefined) return undefined
  const read = [essentialsAnimation(places[first] ?? null, first)]
  for (let next = first + 1; next < places.length; next++) {
    const placeName = names[next] ?? ''
    if (isLaterPart(placeName)) read.push(essentialsAnimation(places[next] ?? null, next))
    else if (/placeholder/i.test(placeName)) {
      const placeholder = essentialsAnimation(places[next] ?? null, next)
      if (placeholder.frames.length <= 1 && placeholder.graphic === '') break
      read.push(placeholder)
    } else break
  }
  return read
}

/** Animations the fan project draws apart from a move's own name: Weather Ball in each weather, Struggle, and the blows that land turns after Future Sight and Doom Desire. */
const ALSO = ['Move:WEATHERBALLSUN', 'Move:WEATHERBALLRAIN', 'Move:WEATHERBALLSAND', 'Move:WEATHERBALLHAIL', 'Move:STRUGGLE', 'Move:FUTUREDUMMY', 'Move:DOOMDUMMY']
const wanted = [...moves.flatMap((move) => [`Move:${move}`, `OppMove:${move}`]), ...ALSO.flatMap((name) => [name, name.replace('Move:', 'OppMove:')]), ...names.filter((name) => name.startsWith('Common:'))]
const sheetsUsed = new Map<string, { entry: string; hue: number }>()
const soundsUsed = new Map<string, string>()
const files = new Map<string, AnimationFile>()
const flashing: string[] = []

for (const name of [...new Set(wanted)]) {
  const standIn = standIns.animations[name]
  const sources = readWithParts(standIn ?? name)
  if (!sources) {
    if (standIn) problems.push(`${name}: its stand-in "${standIn}" is not in the file`)
    continue
  }
  if (standIn) applied.push(`${name} → the animation "${standIn}"`)
  const drawnOnLeftOut = sources.find((source) => leftOut.sheets.has(stem(source.graphic)))
  if (drawnOnLeftOut) {
    problems.push(`${name}: drawn on "${drawnOnLeftOut.graphic}", left out, and has no stand-in animation`)
    continue
  }
  for (const source of sources) if (flashesInASecond(source) > FLASHES_A_SECOND) flashing.push(`${name} (${source.name})`)
  const parts: AnimationData[] = sources.map((source) =>
    convertAnimation(source, {
      sheet: (sheet, hue) => {
        const entry = resolve('sheets', sheet, name)
        if (entry === undefined) return undefined
        const id = `${idOf(entry, FAN_ARCHIVE.sheets)}${hue % 360 === 0 ? '' : `~h${((hue % 360) + 360) % 360}`}`
        sheetsUsed.set(id, { entry, hue })
        return id
      },
      sound: (sound) => {
        const entry = resolve('sounds', sound, name)
        if (entry === undefined) return undefined
        const id = idOf(entry, FAN_ARCHIVE.sounds)
        soundsUsed.set(id, entry)
        return id
      },
    }),
  )
  const checked = animationFile.safeParse({ parts })
  if (!checked.success) {
    problems.push(`${name}: converted, it does not pass the app's check: ${checked.error.message.slice(0, 300)}`)
    continue
  }
  files.set(name, checked.data)
}
// --- The moves the fan project lacks, as Showdown draws them (decision 475) -----------------

const SHOWDOWN_SHEET = 'showdown-stand-ins'
const SHEET_CELL = 192
const SHEET_COLUMNS = 5
const { variants, byMove, byDrawing } = standInVariants()
for (const [move, { scene, sounds }] of byMove) {
  const name = `Move:${move}`
  if (!moves.includes(move) || files.has(name)) continue
  const soundIds = sounds.flatMap((sound) => {
    const entry = resolve('sounds', sound.sound, name)
    if (entry === undefined) return []
    const id = idOf(entry, FAN_ARCHIVE.sounds)
    soundsUsed.set(id, entry)
    return [{ at: sound.at, sound: id, volume: 100, pitch: 100 }]
  })
  const checked = animationFile.safeParse({ parts: [scene.sample(variants, SHOWDOWN_SHEET, soundIds)] })
  if (!checked.success) problems.push(`${name} (Showdown's): it does not pass the app's check: ${checked.error.message.slice(0, 300)}`)
  else {
    files.set(name, checked.data)
    applied.push(`${name} → Showdown's drawing (decision 475), with ${sounds.map((sound) => `"${sound.sound}" at ${sound.at} ms`).join(' and ')}`)
  }
}
// --- The Max Moves, as Showdown draws them (decisions 559 to 571) ----------------------------

/** Showdown's gradients the Max Moves lay behind the Pokémon, by their id among the sheets. */
const gradients = new Map<string, Extract<Background, { from: unknown }>>()
const hex = (rgb: readonly number[]): string => rgb.map((value) => value.toString(16).padStart(2, '0')).join('')
const gradientOf = (gradient: Extract<Background, { from: unknown }>): string => {
  const id = `showdown-bg-${hex(gradient.from)}-${String(Math.round(gradient.until * 100))}-${hex(gradient.to)}`
  gradients.set(id, gradient)
  return id
}
for (const [drawing, scene] of byDrawing) {
  const name = `Move:${drawing.toUpperCase()}`
  const borrowed = DRAWING_SOUNDS[drawing]
  const from = borrowed === undefined ? undefined : files.get(`Move:${borrowed}`)?.parts[0]
  if (!from) problems.push(`${name} (Showdown's): the sounds of Move:${borrowed ?? '?'} are not there`)
  const sounds = (from?.timings ?? []).flatMap((timing) => (timing.kind === 'sound' && timing.sound !== null ? [{ at: (timing.frame * 1000) / ANIMATION_FPS, sound: timing.sound, volume: timing.volume, pitch: timing.pitch }] : []))
  const checked = animationFile.safeParse({ parts: [scene.sample(variants, SHOWDOWN_SHEET, sounds, gradientOf)] })
  if (!checked.success) problems.push(`${name} (Showdown's): it does not pass the app's check: ${checked.error.message.slice(0, 300)}`)
  else {
    files.set(name, checked.data)
    applied.push(`${name} → Showdown's drawing (decisions 559 to 571), with the sounds of Move:${borrowed ?? '?'}`)
  }
}
const maxMoves = Dex.moves
  .all()
  .filter((each) => each.isMax)
  .map((each) => ({ id: each.id, type: each.type, gmax: typeof each.isMax === 'string', status: each.category === 'Status' }))
const played = drawnAs(maxMoves, (id) => files.has(`Move:${id.toUpperCase()}`))
for (const id of played.missing) problems.push(`${id}: no animation to play for this Max Move`)
for (const [id, as] of Object.entries(played.aliases).sort()) applied.push(`${id} plays ${as}'s animation`)

/** Showdown's pictures, each with its filter laid on once, in squares of a sheet as Essentials cuts its own. */
async function showdownSheet(): Promise<Uint8Array> {
  const sheet = blank(SHEET_CELL * SHEET_COLUMNS, SHEET_CELL * Math.ceil(variants.length / SHEET_COLUMNS))
  for (const [index, variant] of variants.entries()) {
    const fx = SHOWDOWN_FX[variant.picture.id as keyof typeof SHOWDOWN_FX]
    const path = join(CACHE, 'effects-packs', 'showdown-fx', `${variant.picture.id}.png`)
    await ensureFile({ url: `https://play.pokemonshowdown.com/fx/${variant.picture.id}.png`, path, sha256: fx.sha256 })
    // At the size Showdown stretches it to, made smaller where that is more than a square.
    const fit = cellFit(variant.picture)
    const read = await readPng(path)
    const [width, height] = [Math.round(variant.picture.w * fit), Math.round(variant.picture.h * fit)]
    const picture = read.width === width && read.height === height ? read : resized(read, width, height)
    const filtered = variant.filter === '' ? picture : { ...picture, pixels: filteredPixels(picture.pixels, variant.filter) }
    const x = (index % SHEET_COLUMNS) * SHEET_CELL + Math.floor((SHEET_CELL - picture.width) / 2)
    const y = Math.floor(index / SHEET_COLUMNS) * SHEET_CELL + Math.floor((SHEET_CELL - picture.height) / 2)
    paste(sheet, filtered, x, y)
  }
  return pngBytes(sheet)
}

for (const animation of flashing) problems.push(`${animation}: more than ${FLASHES_A_SECOND} flashes in a second (decision 479)`)
if (problems.length > 0) throw new Error(`Stopped:\n- ${problems.join('\n- ')}`)

// --- Writing -----------------------------------------------------------------------

await rm(OUT, { recursive: true, force: true })
await mkdir(WORK, { recursive: true })
const media = unzipSync(bytes, { filter: (file) => [...sheetsUsed.values()].some((sheet) => sheet.entry === file.name) || [...soundsUsed.values()].includes(file.name) })
const written = new Map<string, Uint8Array>()
async function write(path: string, content: Uint8Array): Promise<void> {
  await mkdir(dirname(join(OUT, path)), { recursive: true })
  await writeFile(join(OUT, path), content)
  written.set(path, content)
}
const list: AnimationList = { version: '', animations: {}, sheets: {}, sounds: {}, pictures: {}, bw: { moves: {}, particles: {}, backgrounds: {}, paletteAnimations: {} }, aliases: played.aliases }
for (const [id, { entry, hue }] of [...sheetsUsed].sort()) {
  const raw = media[entry]
  if (!raw) throw new Error(`the archive has no ${entry}`)
  const path = `sheets/${id}.png`
  const png = hue % 360 === 0 ? raw : pngBytes(hueShifted(pngPicture(raw, entry), hue))
  await write(path, png)
  list.sheets[id] = { url: `/animations/${path}`, ...pngSize(png) }
}
await inBatches([...soundsUsed].sort(), 8, async ([id, entry]) => {
  const raw = media[entry]
  if (!raw) throw new Error(`the archive has no ${entry}`)
  const input = join(WORK, entry.slice(FAN_ARCHIVE.sounds.length))
  await writeFile(input, raw)
  const path = `sounds/${id}.wav`
  await mkdir(dirname(join(OUT, path)), { recursive: true })
  await encodeWav(input, join(OUT, path))
  written.set(path, await readFile(join(OUT, path)))
  list.sounds[id] = `/animations/${path}`
})
for (const [id, picture] of Object.entries(SHOWDOWN_PICTURES)) {
  const cached = join(CACHE, 'effects-packs', 'showdown', picture.served)
  await ensureFile({ url: `https://play.pokemonshowdown.com/${picture.served}`, path: cached, sha256: picture.sha256 })
  const path = `pictures/${id}${extname(picture.served)}`
  const bytes = await readFile(cached)
  await write(path, picture.trim ? pngBytes(trimmed(pngPicture(bytes, cached))) : bytes)
  list.pictures[id] = `/animations/${path}`
}
{
  const png = await showdownSheet()
  const path = `sheets/${SHOWDOWN_SHEET}.png`
  await write(path, png)
  list.sheets[SHOWDOWN_SHEET] = { url: `/animations/${path}`, ...pngSize(png) }
}
// A gradient covers the back plane's height once: the plane draws 384 of a sheet's pixels down the screen.
for (const [id, gradient] of [...gradients].sort(([a], [b]) => (a < b ? -1 : 1))) {
  const png = pngBytes(gradientPicture(gradient, 384))
  const path = `sheets/${id}.png`
  await write(path, png)
  list.sheets[id] = { url: `/animations/${path}`, ...pngSize(png) }
}
for (const [name, file] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
  const path = `data/${slug(name)}.json`
  await write(path, new TextEncoder().encode(JSON.stringify(file)))
  list.animations[name] = `/animations/${path}`
}
const blackAndWhite = await pinBlackAndWhite(bwDecompilation(), new Set(Object.keys(pack.moves)), write)
list.bw = blackAndWhite.list
list.version = sha256(new TextEncoder().encode(stableJson(Object.fromEntries([...written].map(([path, content]) => [path, sha256(content)]))))).slice(0, 12)
await write('list.json', new TextEncoder().encode(stableJson(list)))

// --- The archive and the lock --------------------------------------------------------

const archive = await writeAnimationArchive(written)
const before = await readJson<AnimationLock>(LOCK).catch(() => undefined)
const lock: AnimationLock = {
  sources: {
    fan: {
      name: 'Gen 9 Move Animation Project',
      page: 'https://eeveeexpo.com/resources/1480',
      archive: '"Gen 9 Move Animation Project.zip", downloaded by hand from the page (2024-08-09 release)',
      sha256: FAN_ARCHIVE.sha256,
      credit:
        "the Pokémon Reborn team's animations and sounds; the Gen 8 Animation Project led by StCooler, with DarrylBD99, WolfPP, ardicoozer, riddlemeree and Drake Baku; BellBlitzKing's Pokemon Sound Effects Pack (Gen 1 to Gen 7, all attacks), thanked; the Gen 9 Animation Project led by KRLW890 and Nut0066, with Toxillian, QuahogTheCreator, Lcorp and Shashu-Greninja (its page, read 2026-12-05)",
      rights: 'no licence stated: used as the owner ruled (decisions 438 and 466), files named as RPG Maker\'s own left out; the release waits on the owner\'s word to the project\'s leaders (decision 477)',
    },
    showdown: {
      base: 'https://play.pokemonshowdown.com',
      credit: 'Pokémon Showdown (play.pokemonshowdown.com)',
      rights: 'its fx/ pictures CC0 (shine.png by Jajoken); the doll is Black and White\'s own picture, owned by Nintendo, Creatures and GAME FREAK',
      pictures: Object.fromEntries(Object.entries(SHOWDOWN_PICTURES).map(([id, picture]) => [id, { served: picture.served, sha256: picture.sha256, ...(picture.trim ? { trimmed: true as const } : {}) }])),
    },
    bw: {
      repository: BW_DECOMPILATION.repository,
      commit: BW_DECOMPILATION.commit,
      credit: 'the decompilation of Pokémon Black 2 and White 2 (fuddlesworth/pokebw2): its move scripts, particle sets and backgrounds, the games\' own',
      rights: 'the animations are Black and White 2\'s, owned by Nintendo, Creatures and GAME FREAK; the decompilation is GPL-3.0, read as data, none of its code taken (decision 483)',
    },
  },
  made: {
    'list.json': 'where each animation, sheet, sound and picture is, and each sheet\'s size: what the app reads',
    'data/': `each animation of the fan project's ${FAN_ARCHIVE.data} (a stand-in's where data-sources/animation-stand-ins.json names one), read as data and converted to the app's own; the seven moves of decision 475 sampled from Showdown's drawing of them, translated by hand from its CC0 table; Showdown's own drawings of the Max Moves (decisions 559 to 571), taken from that table`,
    'sheets/': `the fan project's ${FAN_ARCHIVE.sheets}<name>.png, its hue turned where the name ends ~h<degrees>; ${SHOWDOWN_SHEET}.png laid out from Showdown's fx/ pictures with their filters; showdown-bg-<colour>-<stop>-<colour>.png, the gradients Showdown lays behind the Pokémon, drawn here`,
    'sounds/': `the fan project's ${FAN_ARCHIVE.sounds}<name>, made WAV`,
    'pictures/': "Showdown's pictures of sources.showdown.pictures, a doll cut down to what is seen of it",
    'bw/': "Black and White 2's own (decision 483), from sources.bw: each move's script compiled to the app's program (bw/moves/), each particle set it loads with its textures laid side by side (bw/particles/), each background it lays drawn with its palettes (bw/backgrounds/)",
  },
  release: {
    ...ANIMATION_RELEASE,
    ...archive,
    published: before?.release.asset === archive.asset && before.release.published,
    files: Object.fromEntries([...written].map(([path, content]): [string, string] => [path, sha256(content)]).sort(([a], [b]) => (a < b ? -1 : 1))),
  },
}
await writeJson(LOCK, lock)

// --- The report ----------------------------------------------------------------------

const size = async (path: string): Promise<number> => (existsSync(join(OUT, path)) ? (await stat(join(OUT, path))).size : 0)
const kib = (bytesOf: number): string => `${(bytesOf / 1024).toFixed(0)} KiB`
const totalOf = async (prefix: string): Promise<number> => (await Promise.all([...written.keys()].filter((path) => path.startsWith(prefix)).map(size))).reduce((a, b) => a + b, 0)
/** What one animation needs: its data, the sheets and pictures it draws, the sounds it plays. */
async function weightOf(name: string): Promise<number> {
  const file = files.get(name)
  if (!file) return 0
  const sheetIds = new Set(file.parts.flatMap((part) => [part.sheet, ...part.timings.map((timing) => (timing.kind === 'set' ? timing.picture : null))]).filter((id): id is string => id !== null))
  const soundIds = new Set(file.parts.flatMap((part) => part.timings.map((timing) => (timing.kind === 'sound' ? timing.sound : null))).filter((id): id is string => id !== null))
  const paths = [`data/${slug(name)}.json`, ...[...sheetIds].map((id) => `sheets/${id}.png`), ...[...soundIds].map((id) => `sounds/${id}.wav`)]
  return (await Promise.all(paths.map(size))).reduce((a, b) => a + b, 0)
}
const moveWeights = await Promise.all(moves.filter((move) => files.has(`Move:${move}`)).map(async (move) => ({ move, bytes: (await weightOf(`Move:${move}`)) + (await weightOf(`OppMove:${move}`)) })))
moveWeights.sort((a, b) => a.bytes - b.bytes)
const middle = moveWeights[Math.floor(moveWeights.length / 2)]
const heaviest = moveWeights.slice(-5).reverse()
const report = [
  "# The fan project's animations, as pinned",
  '',
  'Written by scripts/assets/pin-animations.ts. Nothing here is committed but this report; the files are in `public/animations/`, git-ignored.',
  '',
  `- Animations: ${files.size} files (every move the fan project animates with its foe's version and later parts, and the shared ones), ${kib(await totalOf('data/'))}.`,
  `- Sheets and plane pictures: ${sheetsUsed.size}, ${kib(await totalOf('sheets/'))}; ${[...sheetsUsed.values()].filter((sheet) => sheet.hue % 360 !== 0).length} of them shifted in hue.`,
  `- Sounds: ${soundsUsed.size}, made WAV, ${kib(await totalOf('sounds/'))}.`,
  `- All of it: ${kib([...written.values()].reduce((total, content) => total + content.length, 0))}. Version \`${list.version}\`.`,
  ...blackAndWhite.report,
  `- One move with its foe's version, data, sheets and sounds: middle ${kib(middle?.bytes ?? 0)} (${middle?.move ?? ''}); heaviest ${heaviest.map((entry) => `${entry.move} ${kib(entry.bytes)}`).join(', ')}.`,
  '',
  '## Stand-ins applied (decisions 466, 475, 478, 480), to be seen and heard on the board',
  '',
  ...[...new Set(applied)].sort().map((line) => `- ${line}`),
  '',
].join('\n')
await writeFile(REPORT, report)
console.log(`Written: public/animations/ (${files.size} animations, ${sheetsUsed.size} sheets, ${soundsUsed.size} sounds), ${relative(ROOT, LOCK)} and ${relative(ROOT, REPORT)}`)
if (!lock.release.published) {
  const local = relative(ROOT, join(ANIMATION_RELEASES, archive.asset))
  console.log(`The archive is ${local}. Once the owner has written to the fan project's leaders (decision 477), they attach it to the release:`)
  console.log(`  gh release create ${lock.release.tag} --repo ${lock.release.repository} --title "A fight's animations" ${local}`)
  console.log(`  (or, if the release exists: gh release upload ${lock.release.tag} --repo ${lock.release.repository} ${local})`)
  console.log('and set release.published to true in the lock: until then the cloud build plays no animation.')
}
