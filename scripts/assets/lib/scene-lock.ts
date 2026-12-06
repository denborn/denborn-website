/**
 * The 2.5D scene's kit's lock (data-sources/scenes.lock.json, decisions 513 and 520): the archive of the files the
 * scenes use (scripts/assets/pin-scenes.ts), attached to a release of this repository, and the SHA-256 of each file.
 * The build puts them into public/scenes/megakit/ (scripts/assets/sync-scenes.ts). None of the kit is committed.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { type Zippable, zipSync } from 'fflate'
import { CACHE, sha256 } from '../../data/lib/pinned.ts'

export interface SceneLock {
  source: { name: string; by: string; page: string; licence: string; zip: string; sha256: string }
  largestSide: number
  bytes: number
  release: {
    repository: string
    tag: string
    asset: string
    sha256: string
    /** Attached to the release: until then the cloud build draws no 2.5D scene. */
    published: boolean
    /** SHA-256 of each file, by its name under public/scenes/megakit/. */
    files: Record<string, string>
  }
}

export const SCENE_RELEASE = { repository: 'denborn/denborn-website', tag: 'scenes-1' }
/** Where the archive is written, and fetched to. */
export const SCENE_RELEASES = join(CACHE, 'scene-packs', 'release')
/** Every file of the archive bears this date, so that the same files make the same archive. */
const FIXED_DATE = new Date('2026-12-06T00:00:00Z')

/** Writes the archive of the kit's files: the models compressed, the textures stored as they are (PNG is compressed). */
export async function writeSceneArchive(files: ReadonlyMap<string, Uint8Array>): Promise<{ asset: string; sha256: string }> {
  const entries: Zippable = {}
  for (const [path, bytes] of [...files].sort(([a], [b]) => (a < b ? -1 : 1))) entries[path] = [bytes, { level: extname(path) === '.png' ? 0 : 6, mtime: FIXED_DATE }]
  const zip = zipSync(entries)
  const checksum = sha256(zip)
  const asset = `denborn-scenes-${checksum.slice(0, 12)}.zip`
  await mkdir(SCENE_RELEASES, { recursive: true })
  await writeFile(join(SCENE_RELEASES, asset), zip)
  return { asset, sha256: checksum }
}
