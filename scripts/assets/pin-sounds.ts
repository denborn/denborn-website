/**
 * Pins the sounds (decisions 445 to 460): writes data-sources/sounds.lock.json
 * and the archive of what is made here, which the owner attaches to a release
 * of this repository for the cloud build to fetch. Run on this machine only:
 * it needs ffmpeg, and the packs kept in .cache/.
 *
 *   node scripts/assets/pin-sounds.ts
 *
 * - The soundtracks' tracks listed in data-sources/sound-tracks.json are
 *   taken from their originals on archive.org at the SHA-1 its metadata
 *   gives, each loop found (scripts/assets/lib/loop-finder.ts) or taken as
 *   set by ear in the list, then cut a little after the loop's end and made
 *   MP3 (decision 460). The jingles are made MP3 whole.
 * - Pokémon Showdown's battle themes are fetched as they are, their loops
 *   measured again around Showdown's own figures; its cries are pinned, each
 *   species and form given its own where Showdown has one, else its
 *   species' (decision 448).
 * - Pokémon Essentials' interface, hit and fall sounds (decisions 449 and
 *   450) and the fan project's stat sounds are made WAV, which every browser
 *   reads: Ogg is not read by many iPhones.
 * - The menu's music (decision 458) is its pack's track, which loops whole,
 *   with a little of its end before it and of its start after it, when the
 *   pack is in .cache/sound-packs/xdeviruchi-8bit/.
 *
 * Every archive from elsewhere is read as data: nothing in it is run.
 * A report of the loops is written to data-sources/reports/sounds.md.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Dex } from '@pkmn/dex'
import { type Zippable, unzipSync, zipSync } from 'fflate'
import { LOOP_CROSSFADE } from '../../src/sound/music.ts'
import { SOUND_FILES, type SoundFile } from '../../src/sound/table.ts'
import { CACHE, ROOT, ensureFile, inBatches, readJson, sha256, writeJson } from '../data/lib/pinned.ts'
import { decodeMono, encodeMp3, encodeWav, wrapAround } from './lib/ffmpeg.ts'
import { type FoundLoop, findLoop } from './lib/loop-finder.ts'
import { type SampleLoop, type SoundLock, cryPath, soundFilePath, trackPath } from './lib/sound-lock.ts'
import type { TrackEntry, TrackList } from './lib/sound-tracks.ts'

const LOCK_PATH = join(ROOT, 'data-sources/sounds.lock.json')
const TRACKS_PATH = join(ROOT, 'data-sources/sound-tracks.json')
const REPORT_PATH = join(ROOT, 'data-sources/reports/sounds.md')
const PACKS = join(CACHE, 'sound-packs')
const MADE = join(PACKS, 'made')
const WORK = join(PACKS, 'work')
const SHOWDOWN = 'https://play.pokemonshowdown.com/audio'
const RELEASE = { repository: 'denborn/denborn-website', tag: 'sounds-1' }
/** Every file of the archive bears this date, so that the same sounds make the same archive. */
const FIXED_DATE = new Date('2026-12-04T00:00:00Z')
/** How much music is kept after a loop's end, in seconds: a browser that does not take away an MP3's opening silence plays it a little later. */
const TAIL_SECONDS = 0.5
/** How long an original may take to come, in milliseconds, and how many times it is asked for. */
const ORIGINAL_TIMEOUT_MS = 10 * 60 * 1000
const ORIGINAL_TRIES = 4

/** Pokémon Essentials v22, as downloaded from its page (https://eeveeexpo.com/essentials/) on 2026-12-04. */
const ESSENTIALS = {
  archive: join(PACKS, 'essentials-v22', 'Pokemon_Essentials_v22_2026-11-21.zip'),
  sha256: '95a825f80143ccaec184f1bf99fc4d8a88ca286a6e945750e010dc10d44d43cd',
  folder: 'Pokemon Essentials v22 2026-11-21/Audio/SE/',
  files: {
    'interface.cursor': 'GUI sel cursor.ogg',
    'interface.decision': 'GUI sel decision.ogg',
    'interface.cancel': 'GUI sel cancel.ogg',
    'interface.buzzer': 'GUI sel buzzer.ogg',
    'interface.open': 'GUI menu open.ogg',
    'interface.close': 'GUI menu close.ogg',
    'effects.hitNormal': 'Battle damage normal.ogg',
    'effects.hitSuper': 'Battle damage super.ogg',
    'effects.hitWeak': 'Battle damage weak.ogg',
    'effects.faint': 'Pkmn faint.ogg',
  } satisfies Partial<Record<SoundFile, string>>,
}
/** The fan "Gen 9 Move Animation Project" (decision 438), as measured on 2026-12-04: its StatUp and StatDown animations play these. */
const FAN_PROJECT = {
  archive: join(CACHE, 'effects-packs', 'gen9-move-animation-project-2024-08-09', 'Gen 9 Move Animation Project.zip'),
  sha256: '931691c2e0b4b7817aa891aaa6653febdd7c7d0870dc657dad331f16752af24b',
  folder: 'Audio/SE/Anim/',
  files: { 'effects.statUp': 'PRSFX- Stat Up.wav', 'effects.statDown': 'PRSFX- Stat Down.wav' } satisfies Partial<Record<SoundFile, string>>,
}
/** xDeviruchi's "8-Bit Fantasy & Adventure Music Pack" (decision 458), which the owner downloads from https://xdeviruchi.itch.io/8-bit-fantasy-adventure-music-pack into this folder. */
const MENU_PACK = join(PACKS, 'xdeviruchi-8bit')

const list = await readJson<TrackList>(TRACKS_PATH)
const lock: SoundLock = {
  showdown: { base: SHOWDOWN, credit: 'Pokémon Showdown (play.pokemonshowdown.com); the sounds are the games\' own, owned by Nintendo, Creatures and GAME FREAK', themes: {}, cries: {}, cryOf: {} },
  release: { ...RELEASE, files: {} },
}
/** What each track's loop was found to be, for the report. */
const found: { id: string; name: string; loop?: FoundLoop; rate: number; by: 'found' | 'ear' | 'showdown' | 'pack' | 'none' }[] = []
const problems: string[] = []

await rm(MADE, { recursive: true, force: true })
await mkdir(WORK, { recursive: true })

/** Puts a made file into the archive's folder and the lock. */
async function made(path: string, from: string, loop?: SampleLoop): Promise<void> {
  const bytes = await readFile(join(MADE, path))
  lock.release.files[path] = { sha256: sha256(bytes), from, ...(loop ? { loop } : {}) }
}

/** The loop a track plays: the one set by ear, else the one found, its start moved on by the crossfade so that the blend lies in the loop. */
function loopOf(entry: { loop?: { start: number; end: number } }, samples: Float32Array, rate: number, search: Parameters<typeof findLoop>[1]): { loop: SampleLoop; found?: FoundLoop; by: 'ear' | 'found' } | undefined {
  if (entry.loop) return { loop: { start: Math.round(entry.loop.start * rate), end: Math.round(entry.loop.end * rate), rate, crossfade: LOOP_CROSSFADE }, by: 'ear' }
  const loop = findLoop(samples, search)
  if (!loop) return undefined
  const margin = Math.round(LOOP_CROSSFADE * rate)
  if (loop.checked < 2 * margin || loop.end + margin > samples.length) return undefined
  return { loop: { start: loop.start + margin, end: loop.end + margin, rate, crossfade: LOOP_CROSSFADE }, found: loop, by: 'found' }
}

// --- The soundtracks' originals (decision 460) --------------------------------

interface ArchiveFile {
  name: string
  format?: string
  source?: string
  sha1?: string
}

/** A page's text, asked for again a few times when the server drops the line, as archive.org did on 2026-12-04. */
async function textOf(url: string): Promise<string> {
  let lastError: unknown
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60_000) })
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
      return await response.text()
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 3000 * attempt))
    }
  }
  throw new Error(`Could not read ${url}: ${String(lastError)}`)
}

async function originalsOf(item: string): Promise<Map<string, string>> {
  const { files } = JSON.parse(await textOf(`https://archive.org/metadata/${item}`)) as { files: ArchiveFile[] }
  return new Map(files.flatMap((file) => (file.source === 'original' && file.format === 'Flac' && file.sha1 ? [[file.name, file.sha1]] : [])))
}

const sha1 = (bytes: Uint8Array): string => createHash('sha1').update(bytes).digest('hex')

/** The original in the cache, downloaded once and checked against the SHA-1 archive.org gives. */
async function original(item: string, file: string, expected: string): Promise<string> {
  const path = join(PACKS, 'soundtracks', item, file)
  if (existsSync(path) && sha1(await readFile(path)) === expected) return path
  const url = `https://archive.org/download/${item}/${file.split('/').map(encodeURIComponent).join('/')}`
  let lastError: unknown
  for (let attempt = 1; attempt <= ORIGINAL_TRIES; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(ORIGINAL_TIMEOUT_MS) })
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
      const bytes = new Uint8Array(await response.arrayBuffer())
      if (sha1(bytes) !== expected) throw new Error(`${url} does not have the SHA-1 archive.org gives (${expected})`)
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, bytes)
      return path
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 5000 * attempt))
    }
  }
  throw new Error(`Could not download ${url}: ${String(lastError)}`)
}

/** The soundtracks whose server could not be reached: their other tracks are not tried, each try taking minutes. */
const unreachable = new Set<string>()
const originals = new Map<string, Map<string, string>>()
for (const [from, soundtrack] of Object.entries(list.soundtracks)) originals.set(from, await originalsOf(soundtrack.item))

/** One track of the soundtracks, taken from its original and made what the app plays. */
async function pinTrack(track: TrackEntry): Promise<void> {
  const { item } = list.soundtracks[track.from]
  const expected = originals.get(track.from)?.get(track.file)
  if (!expected) {
    problems.push(`${track.id}: ${track.file} is not an original FLAC of ${item}`)
    return
  }
  if (unreachable.has(item)) {
    problems.push(`${track.id}: ${item}'s server could not be reached; pin again later`)
    return
  }
  let path: string
  try {
    path = await original(item, track.file, expected)
  } catch (error) {
    // A server that cannot be reached is not tried again for this soundtrack; one that answered badly is, for the next track.
    if (/fetch failed|timed? ?out|ECONN|EAI_AGAIN/i.test(String(error))) unreachable.add(item)
    problems.push(`${track.id}: ${String(error)}`)
    return
  }
  const from = `archive.org ${item}: ${track.file} (SHA-1 ${expected})`
  if (track.role === 'jingle') {
    if (!track.jingle) throw new Error(`${track.id} is a jingle with no jingle named`)
    const out = soundFilePath(`jingle.${track.jingle}`)
    await mkdir(dirname(join(MADE, out)), { recursive: true })
    await encodeMp3(path, join(MADE, out))
    await made(out, from)
    return
  }
  const { samples, rate } = await decodeMono(path)
  const loop = loopOf(track, samples, rate, { rate })
  if (!loop) {
    // Kept whole, to be heard: it plays to its end and starts over, until a loop is set by ear or it leaves the list.
    problems.push(`${track.id}: no loop found; it plays whole and starts over until one is set by ear in data-sources/sound-tracks.json`)
    found.push({ id: track.id, name: track.name, rate, by: 'none' })
    const out = trackPath(track.id, track.role)
    await mkdir(dirname(join(MADE, out)), { recursive: true })
    await encodeMp3(path, join(MADE, out))
    await made(out, from)
    return
  }
  found.push({ id: track.id, name: track.name, rate, by: loop.by, ...(loop.found ? { loop: loop.found } : {}) })
  const out = trackPath(track.id, track.role)
  await mkdir(dirname(join(MADE, out)), { recursive: true })
  await encodeMp3(path, join(MADE, out), Math.min(samples.length, loop.loop.end + Math.round(TAIL_SECONDS * rate)))
  await made(out, from, loop.loop)
}

// A track that fails is left to do, said in the report; the others are pinned all the same.
await inBatches(list.tracks, 2, (track) => pinTrack(track).catch((error: unknown) => void problems.push(`${track.id}: ${String(error).split('\n')[0]}`)))

// --- Pokémon Showdown's battle themes and cries ------------------------------

for (const theme of list.showdown) {
  const path = join(PACKS, 'showdown', theme.file)
  const checksum = await ensureFile({ url: `${SHOWDOWN}/${theme.file}`, path, sha256: undefined })
  const { samples, rate } = await decodeMono(path)
  const length = (theme.loopMs.end - theme.loopMs.start) / 1000
  const measured = loopOf({}, samples, rate, { rate, near: { length, within: 0.05 } })
  // Showdown's own figures stand where the music does not come back alike enough to measure.
  const loop = measured?.loop ?? { start: Math.round((theme.loopMs.start / 1000) * rate), end: Math.round((theme.loopMs.end / 1000) * rate), rate, crossfade: LOOP_CROSSFADE }
  found.push({ id: theme.id, name: theme.name, rate, by: measured ? 'found' : 'showdown', ...(measured?.found ? { loop: measured.found } : {}) })
  lock.showdown.themes[theme.id] = { file: theme.file, sha256: checksum, loop }
}

// Its listing links each file as `href="./abra.mp3"`.
const served = new Set([...(await textOf(`${SHOWDOWN}/cries/`)).matchAll(/href="(?:\.\/)?([^"/]+\.mp3)"/g)].map((match) => decodeURIComponent(match[1] ?? '')))
const pack = await readJson<{ species: Record<string, unknown>; forms: Record<string, { of: string }> }>(join(ROOT, 'src/data/generated/pack.json'))
for (const id of Object.keys(pack.species)) {
  if (served.has(`${id}.mp3`)) lock.showdown.cryOf[id] = `${id}.mp3`
  else problems.push(`${id}: Showdown serves no cry`)
}
for (const [id, form] of Object.entries(pack.forms)) {
  const entry = Dex.species.get(id)
  const own = entry.exists && entry.forme ? `${toId(entry.baseSpecies)}-${toId(entry.forme)}.mp3` : undefined
  const file = own && served.has(own) ? own : `${form.of}.mp3`
  if (served.has(file)) lock.showdown.cryOf[id] = file
  else problems.push(`${id}: Showdown serves no cry, nor its species'`)
}
const cryFiles = [...new Set(Object.values(lock.showdown.cryOf))].sort()
await inBatches(cryFiles, 8, async (file) => {
  lock.showdown.cries[file] = await ensureFile({ url: `${SHOWDOWN}/cries/${file}`, path: join(PACKS, 'showdown', cryPath(file)), sha256: undefined })
})

function toId(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '')
}

// --- Pokémon Essentials' and the fan project's sounds ------------------------

async function stockSounds(source: { archive: string; sha256: string; folder: string; files: Partial<Record<SoundFile, string>> }, credit: string): Promise<void> {
  const bytes = await readFile(source.archive).catch(() => undefined)
  if (!bytes) {
    problems.push(`${source.archive} is missing`)
    return
  }
  if (sha256(bytes) !== source.sha256) throw new Error(`${source.archive} is not the archive measured on 2026-12-04`)
  const wanted = new Map(Object.entries(source.files).map(([file, name]) => [`${source.folder}${name}`, file as SoundFile]))
  const entries = unzipSync(bytes, { filter: (entry) => wanted.has(entry.name) })
  for (const [name, file] of wanted) {
    const content = entries[name]
    if (!content) throw new Error(`${source.archive} has no ${name}`)
    const input = join(WORK, name.split('/').pop() ?? file)
    await writeFile(input, content)
    const out = soundFilePath(file)
    await mkdir(dirname(join(MADE, out)), { recursive: true })
    await encodeWav(input, join(MADE, out))
    await made(out, `${credit}: ${name}`)
  }
}
await stockSounds(ESSENTIALS, 'Pokémon Essentials v22 (2026-11-21)')
await stockSounds(FAN_PROJECT, 'Gen 9 Move Animation Project (2024-08-09)')

// --- The menu's music (decision 458) -----------------------------------------

const menuArchive = (await readdir(MENU_PACK).catch(() => [])).find((name) => name.endsWith('.zip'))
if (!menuArchive) {
  problems.push(`the menu's music: put xDeviruchi's pack (.zip) in ${MENU_PACK}`)
} else {
  const bytes = await readFile(join(MENU_PACK, menuArchive))
  // The track whole, which its manual ("READ THIS FIRST.pdf", Table 1) gives as a loop and nothing else: it repeats exactly.
  const entries = unzipSync(bytes, { filter: (entry) => entry.name.endsWith('xDeviruchi - Mysterious Dungeon.wav') })
  const [name, content] = Object.entries(entries)[0] ?? []
  if (!name || !content) {
    problems.push(`the menu's music: ${menuArchive} has no "xDeviruchi - Mysterious Dungeon.wav"`)
  } else {
    const loopPath = join(WORK, 'menu-loop.wav')
    await writeFile(loopPath, content)
    const { samples, rate } = await decodeMono(loopPath)
    const around = Math.round(TAIL_SECONDS * rate)
    const out = trackPath(list.defaults.menu, 'menu')
    await mkdir(dirname(join(MADE, out)), { recursive: true })
    await wrapAround(loopPath, join(WORK, 'menu-wrapped.wav'), samples.length, around)
    await encodeMp3(join(WORK, 'menu-wrapped.wav'), join(MADE, out))
    await made(out, `xDeviruchi, "Mysterious Dungeon", ${menuArchive}: ${name}, half a second of its end put before it and of its start after it, made MP3 (CC BY-SA 4.0)`, { start: around, end: around + samples.length, rate })
    found.push({ id: list.defaults.menu, name: list.menuName, rate, by: 'pack' })
  }
}

// --- The archive, the lock, the report ---------------------------------------

const entries: Zippable = {}
for (const path of Object.keys(lock.release.files).sort()) entries[path] = [new Uint8Array(await readFile(join(MADE, path))), { level: 0, mtime: FIXED_DATE }]
const zip = zipSync(entries)
const checksum = sha256(zip)
const asset = `denborn-sounds-${checksum.slice(0, 12)}.zip`
await mkdir(join(PACKS, 'release'), { recursive: true })
await writeFile(join(PACKS, 'release', asset), zip)
lock.release = { ...lock.release, asset, sha256: checksum }
for (const file of SOUND_FILES) if (!lock.release.files[soundFilePath(file)]) problems.push(`${file}: not made`)
await writeJson(LOCK_PATH, lock)

const seconds = (samples: number, rate: number): string => (samples / rate).toFixed(3)
const rows = found
  .sort((a, b) => (a.id < b.id ? -1 : 1))
  .map(({ id, name, loop, rate, by }) => `| ${id} | ${name} | ${by} | ${loop ? seconds(loop.start, rate) : ''} | ${loop ? seconds(loop.end - loop.start, rate) : ''} | ${loop ? seconds(loop.checked, rate) : ''} | ${loop ? loop.residual.toFixed(3) : ''} |`)
await mkdir(dirname(REPORT_PATH), { recursive: true })
await writeFile(
  REPORT_PATH,
  [
    '# Sounds, as pinned',
    '',
    `Written by scripts/assets/pin-sounds.ts. The archive: ${asset}, ${(zip.length / 1024 / 1024).toFixed(1)} MiB, ${Object.keys(lock.release.files).length} files. Cries: ${cryFiles.length} files for ${Object.keys(lock.showdown.cryOf).length} species and forms.`,
    '',
    "Each loop as found: where the likeness starts and how long the loop is, in seconds, before its start is moved on by the crossfade; for how long it was found alike, and how much the two times round differ (0 for the same samples). `ear`: set by ear in the list; `showdown`: Showdown's own figures, the music not coming back alike enough to measure. Every loop is heard on the board before it ships.",
    '',
    '| Track | Name | Loop | Starts | Lasts | Alike for | Differs by |',
    '|---|---|---|---|---|---|---|',
    ...rows,
    '',
    ...(problems.length > 0 ? ['## Left to do', '', ...problems.map((problem) => `- ${problem}`), ''] : []),
  ].join('\n'),
)
console.log(`sounds pinned: ${asset}, ${Object.keys(lock.release.files).length} files made, ${Object.keys(lock.showdown.themes).length} themes and ${cryFiles.length} cries from Showdown`)
if (problems.length > 0) console.log(`left to do:\n  ${problems.join('\n  ')}`)
