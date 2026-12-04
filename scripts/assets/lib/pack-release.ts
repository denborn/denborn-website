/**
 * Where the cloud build gets the pack's converted sprites (decision 417): one
 * archive of them, attached to a release of this repository, pinned by its
 * SHA-256 and each file's. The archive is written when the sprites are pinned;
 * the owner attaches it to the release, under the name and tag the lock gives.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { type Zippable, unzipSync, zipSync } from 'fflate'
import { CACHE, ensureFile, sha256 } from '../../data/lib/pinned.ts'
import type { PackArchives } from './pack-sprites.ts'

/** The sprite lock's account of the pack. */
export interface PackLock {
  credit: string
  archives: PackArchives
  /** SHA-256 of each converted file, by its path under public/sprites/. */
  files: Record<string, string>
  /** What they weigh together, in bytes. */
  battleBytes?: number
  /** The archive of them the cloud build downloads, and where. */
  release?: { repository: string; tag: string; asset: string; sha256: string }
}

/** The release this repository's sprites are attached to: its tag says which version of the pack they come from. */
const RELEASE = { repository: 'denborn/denborn-website', tag: 'sprites-pack-1.1.3' }
/** Every file of the archive bears this date, so that the same sprites make the same archive. */
const FIXED_DATE = new Date('2026-12-03T00:00:00Z')

/** Where the archive is kept, in the cache unless told otherwise. */
const CONVERTED = join(CACHE, 'sprite-packs', 'converted')
export const releaseUrl = (release: NonNullable<PackLock['release']>): string => `https://github.com/${release.repository}/releases/download/${release.tag}/${release.asset}`

/** Writes the archive of the converted sprites into the cache and says what the lock records of it. */
export async function writeReleaseArchive(files: ReadonlyMap<string, Uint8Array>, folder = CONVERTED): Promise<NonNullable<PackLock['release']>> {
  // Stored as they are: a GIF is compressed already.
  const entries: Zippable = {}
  for (const [path, bytes] of [...files].sort(([a], [b]) => (a < b ? -1 : 1))) entries[path] = [bytes, { level: 0, mtime: FIXED_DATE }]
  const zip = zipSync(entries)
  const checksum = sha256(zip)
  const asset = `denborn-pack-sprites-${checksum.slice(0, 12)}.zip`
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, asset), zip)
  return { ...RELEASE, asset, sha256: checksum }
}

/**
 * Puts the converted sprites under `out` where they are missing or differ:
 * from the release's archive, downloaded once into the cache and checked, and
 * each file checked against the lock. Nothing to do when all are there.
 */
export async function ensurePackFiles(pack: PackLock, out: string, folder = CONVERTED): Promise<number> {
  const wanted = Object.entries(pack.files)
  const missing: [string, string][] = []
  for (const [path, expected] of wanted) {
    const there = await readFile(join(out, path)).catch(() => undefined)
    if (!there || sha256(there) !== expected) missing.push([path, expected])
  }
  if (missing.length === 0) return wanted.length
  if (!pack.release) throw new Error('data-sources/sprites.lock.json names converted sprites but no release to fetch them from')
  const path = join(folder, pack.release.asset)
  await ensureFile({ url: releaseUrl(pack.release), path, sha256: pack.release.sha256 })
  const archive = unzipSync(await readFile(path))
  for (const [file, expected] of missing) {
    const bytes = archive[file]
    if (!bytes) throw new Error(`The release's archive ${pack.release.asset} has no ${file}`)
    if (sha256(bytes) !== expected) throw new Error(`${file} in ${pack.release.asset} is not the one the lock pins`)
    await mkdir(dirname(join(out, file)), { recursive: true })
    await writeFile(join(out, file), bytes)
  }
  return wanted.length
}
