/**
 * Puts a fight's animations into public/animations/, which is never
 * committed: they belong to the fan project and to Pokémon Showdown's
 * sources (CREDITS.md, decision 467).
 *
 *   node scripts/assets/sync-animations.ts     put what is missing in place and check everything against the lock
 *
 * data-sources/animations.lock.json names every file with its SHA-256,
 * list.json among them, which the app reads. A file missing or different is
 * taken from the archive the pin wrote (scripts/assets/pin-animations.ts),
 * attached to a release of this repository once the owner has written to the
 * fan project's leaders (decision 477). Until the lock says it is out, a
 * build without the files ships no list and the app plays no animation,
 * which this says. Once it is out, a file that differs from the lock stops
 * the build, as does one larger than a free site serves. A file the lock does
 * not name is taken away: an older pin's, or a build cache's.
 */
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { unzipSync } from 'fflate'
import { ROOT, ensureFile, readJson, sha256 } from '../data/lib/pinned.ts'
import { ANIMATION_RELEASES, type AnimationLock } from './lib/animation-lock.ts'
import { releaseUrl } from './lib/pack-release.ts'

const LOCK_PATH = join(ROOT, 'data-sources/animations.lock.json')
const OUT = join(ROOT, 'public/animations')
const LIST = 'list.json'
/** Cloudflare Free serves no file larger than this (checked 2026-11-25, DECISIONS.md section 5). */
const LARGEST_FILE = 25 * 1024 * 1024

/** Every file under a folder, by its path from it; none when it is not there. */
async function filesUnder(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true }).catch(() => [])
  return entries.filter((entry) => entry.isFile()).map((entry) => relative(folder, join(entry.parentPath, entry.name)))
}

async function sync(lock: AnimationLock): Promise<string> {
  const pinned = lock.release.files
  for (const path of await filesUnder(OUT)) if (!(path in pinned)) await rm(join(OUT, path))

  const missing: [string, string][] = []
  for (const [path, expected] of Object.entries(pinned)) {
    const there = await readFile(join(OUT, path)).catch(() => undefined)
    if (!there || sha256(there) !== expected) missing.push([path, expected])
  }
  if (missing.length > 0 && !lock.release.published) {
    // A list that names files not there would play some animations and not others: without all of them, none.
    await rm(join(OUT, LIST), { force: true })
    return `${missing.length} of ${Object.keys(pinned).length} files are not here, and the release ${lock.release.tag} is not out yet (decision 477): the app plays no animation`
  }
  if (missing.length > 0) {
    const { repository, tag, asset, sha256: checksum } = lock.release
    const archivePath = join(ANIMATION_RELEASES, asset)
    await ensureFile({ url: releaseUrl({ repository, tag, asset, sha256: checksum }), path: archivePath, sha256: checksum })
    const wanted = new Set(missing.map(([path]) => path))
    const archive = unzipSync(await readFile(archivePath), { filter: (entry) => wanted.has(entry.name) })
    for (const [path, expected] of missing) {
      const bytes = archive[path]
      if (!bytes) throw new Error(`The animations' archive ${asset} has no ${path}`)
      if (sha256(bytes) !== expected) throw new Error(`${path} in ${asset} is not the one the lock pins`)
      await mkdir(dirname(join(OUT, path)), { recursive: true })
      await writeFile(join(OUT, path), bytes)
    }
  }

  let bytes = 0
  for (const path of Object.keys(pinned)) {
    const { size } = await stat(join(OUT, path))
    if (size > LARGEST_FILE) throw new Error(`public/animations/${path} is ${size} bytes: Cloudflare Free serves no file over ${LARGEST_FILE}`)
    bytes += size
  }
  return `${Object.keys(pinned).length} files, ${(bytes / 1024 / 1024).toFixed(1)} MiB`
}

const lock = await readJson<AnimationLock>(LOCK_PATH).catch(() => undefined)
console.log(`animations: ${lock ? await sync(lock) : 'none pinned (data-sources/animations.lock.json is not there): the app plays none'}`)
