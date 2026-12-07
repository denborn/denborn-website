/**
 * Puts the 2.5D scene's kits into public/scenes/, a folder a kit, which is never committed (decisions 513, 520 and 549).
 *
 *   node scripts/assets/sync-scenes.ts     put what is missing in place and check everything against the lock
 *
 * data-sources/scenes.lock.json names every file with its SHA-256. A file missing or different is taken from the archive
 * the pin wrote (scripts/assets/pin-scenes.ts), attached to the release `scenes-1` of this repository. Until the lock says
 * it is out, a build without the files draws no 2.5D scene, which this says. Once it is out, a file that differs from the
 * lock stops the build, as does one larger than a free site serves. A file the lock does not name is taken away.
 */
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { unzipSync } from 'fflate'
import { ROOT, ensureFile, readJson, sha256 } from '../data/lib/pinned.ts'
import { SCENE_RELEASES, type SceneLock } from './lib/scene-lock.ts'

const LOCK_PATH = join(ROOT, 'data-sources/scenes.lock.json')
const OUT = join(ROOT, 'public/scenes')
/** Cloudflare Free serves no file larger than this (checked 2026-11-25, DECISIONS.md section 5). */
const LARGEST_FILE = 25 * 1024 * 1024

/** Every file under a folder, by its path from public/scenes/. */
async function filesUnder(folder: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) found.push(...(await filesUnder(path)))
    else found.push(relative(OUT, path))
  }
  return found
}

async function sync(lock: SceneLock): Promise<string> {
  const pinned = lock.release.files
  await mkdir(OUT, { recursive: true })
  for (const name of await filesUnder(OUT)) if (!(name in pinned)) await rm(join(OUT, name))
  const missing: [string, string][] = []
  for (const [name, expected] of Object.entries(pinned)) {
    const there = await readFile(join(OUT, name)).catch(() => undefined)
    if (!there || sha256(there) !== expected) missing.push([name, expected])
  }
  if (missing.length > 0 && !lock.release.published) return `${String(missing.length)} of ${String(Object.keys(pinned).length)} files are not here, and the release ${lock.release.tag} is not out yet: no 2.5D scene is drawn`
  if (missing.length > 0) {
    const { repository, tag, asset, sha256: checksum } = lock.release
    const archivePath = join(SCENE_RELEASES, asset)
    await ensureFile({ url: `https://github.com/${repository}/releases/download/${tag}/${asset}`, path: archivePath, sha256: checksum })
    const wanted = new Set(missing.map(([name]) => name))
    const archive = unzipSync(await readFile(archivePath), { filter: (entry) => wanted.has(entry.name) })
    for (const [name, expected] of missing) {
      const bytes = archive[name]
      if (!bytes) throw new Error(`The scenes' archive ${asset} has no ${name}`)
      if (sha256(bytes) !== expected) throw new Error(`${name} in ${asset} is not the one the lock pins`)
      await mkdir(dirname(join(OUT, name)), { recursive: true })
      await writeFile(join(OUT, name), bytes)
    }
  }
  let bytes = 0
  for (const name of Object.keys(pinned)) {
    const { size } = await stat(join(OUT, name))
    if (size > LARGEST_FILE) throw new Error(`public/scenes/${name} is ${String(size)} bytes: Cloudflare Free serves no file over ${String(LARGEST_FILE)}`)
    bytes += size
  }
  return `${String(Object.keys(pinned).length)} files, ${(bytes / 1024 / 1024).toFixed(1)} MiB`
}

const lock = await readJson<SceneLock>(LOCK_PATH).catch(() => undefined)
console.log(`scenes: ${lock ? await sync(lock) : 'none pinned (data-sources/scenes.lock.json is not there): no 2.5D scene is drawn'}`)
