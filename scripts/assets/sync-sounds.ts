/**
 * Puts the sounds the app plays into public/sounds/, which is never
 * committed: the sounds belong to their rights holders (CREDITS.md), and
 * writes the list the app reads of them beside them, public/sounds/list.json.
 *
 *   node scripts/assets/sync-sounds.ts     download what is missing and check everything against the lock
 *
 * data-sources/sounds.lock.json names every file with its SHA-256: Pokémon
 * Showdown's battle themes and cries, fetched from its site, and what was
 * made here when the sounds were pinned (scripts/assets/pin-sounds.ts),
 * taken from the archive attached to a release of this repository
 * (decisions 452 and 460). A file that differs from the lock stops the build.
 */
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { unzipSync } from 'fflate'
import { SOUND_FILES } from '../../src/sound/table.ts'
import { CACHE, ROOT, ensureFile, inBatches, readJson, sha256, stableJson, writeJson } from '../data/lib/pinned.ts'
import { releaseUrl } from './lib/pack-release.ts'
import { type ListedTrack, type SoundList, type SoundLock, cryPath, loopSeconds, soundFilePath, trackPath } from './lib/sound-lock.ts'
import type { TrackList } from './lib/sound-tracks.ts'

const LOCK_PATH = join(ROOT, 'data-sources/sounds.lock.json')
const TRACKS_PATH = join(ROOT, 'data-sources/sound-tracks.json')
const OUT = join(ROOT, 'public/sounds')
const LIST_PATH = join(OUT, 'list.json')
const RELEASES = join(CACHE, 'sound-packs', 'release')
/** Cloudflare Free serves no file larger than this (checked 2026-11-25, DECISIONS.md section 5). */
const LARGEST_FILE = 25 * 1024 * 1024

const lock = await readJson<SoundLock>(LOCK_PATH)
const list = await readJson<TrackList>(TRACKS_PATH)

// Showdown's battle themes and cries, from its site.
const fromShowdown: { url: string; path: string; sha256: string }[] = [
  ...Object.entries(lock.showdown.themes).map(([id, theme]) => ({ url: `${lock.showdown.base}/${theme.file}`, path: join(OUT, trackPath(id, 'battle')), sha256: theme.sha256 })),
  ...Object.entries(lock.showdown.cries).map(([file, checksum]) => ({ url: `${lock.showdown.base}/cries/${file}`, path: join(OUT, cryPath(file)), sha256: checksum })),
]
await inBatches(fromShowdown, 8, ensureFile)

// What was made here, from the release's archive when any is missing or differs.
const made = Object.entries(lock.release.files)
const missing: [string, string][] = []
for (const [path, file] of made) {
  const there = await readFile(join(OUT, path)).catch(() => undefined)
  if (!there || sha256(there) !== file.sha256) missing.push([path, file.sha256])
}
if (missing.length > 0) {
  const { asset, sha256: checksum } = lock.release
  if (!asset || !checksum) throw new Error('data-sources/sounds.lock.json names sounds made here but no archive of them: pin the sounds (scripts/assets/pin-sounds.ts)')
  const archivePath = join(RELEASES, asset)
  await ensureFile({ url: releaseUrl({ repository: lock.release.repository, tag: lock.release.tag, asset, sha256: checksum }), path: archivePath, sha256: checksum })
  const wanted = new Set(missing.map(([path]) => path))
  const archive = unzipSync(await readFile(archivePath), { filter: (entry) => wanted.has(entry.name) })
  for (const [path, expected] of missing) {
    const bytes = archive[path]
    if (!bytes) throw new Error(`The sound release's archive ${asset} has no ${path}`)
    if (sha256(bytes) !== expected) throw new Error(`${path} in ${asset} is not the one the lock pins`)
    await mkdir(dirname(join(OUT, path)), { recursive: true })
    await writeFile(join(OUT, path), bytes)
  }
}

// No file larger than a free site serves.
for (const path of [...fromShowdown.map((file) => file.path), ...made.map(([path]) => join(OUT, path))]) {
  const { size } = await stat(path)
  if (size > LARGEST_FILE) throw new Error(`${path} is ${size} bytes: Cloudflare Free serves no file over ${LARGEST_FILE}`)
}

// The list the app reads.
const url = (path: string): string => `/sounds/${path}`
const files = Object.fromEntries(
  SOUND_FILES.map((file) => {
    const path = soundFilePath(file)
    if (!lock.release.files[path]) throw new Error(`The table names ${file}, which data-sources/sounds.lock.json does not pin (${path})`)
    return [file, url(path)]
  }),
) as SoundList['files']
const tracks: Record<string, ListedTrack> = {}
for (const track of list.tracks) {
  if (track.role === 'jingle') continue
  const path = trackPath(track.id, track.role)
  const pinned = lock.release.files[path]
  if (!pinned) throw new Error(`${track.id} is listed in data-sources/sound-tracks.json but not pinned`)
  tracks[track.id] = { name: track.name, url: url(path), role: track.role, ...(pinned.loop ? { loop: loopSeconds(pinned.loop) } : {}) }
}
for (const theme of list.showdown) {
  const pinned = lock.showdown.themes[theme.id]
  if (!pinned) throw new Error(`${theme.id} is listed in data-sources/sound-tracks.json but not pinned`)
  tracks[theme.id] = { name: `${theme.name} (${theme.game})`, url: url(trackPath(theme.id, 'battle')), role: 'battle', loop: loopSeconds(pinned.loop) }
}
const menuPath = trackPath(list.defaults.menu, 'menu')
const menu = lock.release.files[menuPath]
if (menu) tracks[list.defaults.menu] = { name: list.menuName, url: url(menuPath), role: 'menu', ...(menu.loop ? { loop: loopSeconds(menu.loop) } : {}) }
for (const role of ['session', 'wild', 'victory', 'evolution'] as const) {
  if (!tracks[list.defaults[role]]) throw new Error(`The ${role}'s track, ${list.defaults[role]}, is not among the tracks pinned`)
}

const cries = Object.fromEntries(Object.entries(lock.showdown.cryOf).map(([id, file]) => [id, url(cryPath(file))]))
const version = (value: unknown): string => sha256(new TextEncoder().encode(stableJson(value))).slice(0, 12)
const musicFiles = [...Object.values(lock.showdown.themes).map((theme) => theme.sha256), ...made.filter(([path]) => path.startsWith('music/')).map(([, file]) => file.sha256)]
const soundList: SoundList = {
  versions: { cries: version(lock.showdown.cries), music: version(musicFiles) },
  files,
  tracks,
  defaults: { ...(menu ? { menu: list.defaults.menu } : {}), session: list.defaults.session, wild: list.defaults.wild, victory: list.defaults.victory, evolution: list.defaults.evolution },
  cries,
}
await writeJson(LIST_PATH, soundList)
const bytes = (await Promise.all([...fromShowdown.map((file) => file.path), ...made.map(([path]) => join(OUT, path))].map(async (path) => (await stat(path)).size))).reduce((sum, size) => sum + size, 0)
console.log(`sounds: ${fromShowdown.length + made.length} files, ${(bytes / 1024 / 1024).toFixed(1)} MiB, ${Object.keys(tracks).length} tracks${menu ? '' : ' (no menu music pinned yet)'}`)
