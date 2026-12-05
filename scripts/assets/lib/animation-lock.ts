/**
 * The animations' lock (data-sources/animations.lock.json, decision 467): the
 * one archive of everything the pin makes (scripts/assets/pin-animations.ts),
 * attached to a release of this repository, and the SHA-256 of each of its
 * files, list.json among them. The build puts them into public/animations/
 * (scripts/assets/sync-animations.ts). No animation, sheet, picture or sound
 * is committed: they belong to the people `sources` credits (CREDITS.md).
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { type Zippable, zipSync } from 'fflate'
import { CACHE, sha256 } from '../../data/lib/pinned.ts'

export interface AnimationLock {
  /** Where everything was taken from, with whose it is. */
  sources: {
    fan: { name: string; page: string; archive: string; sha256: string; credit: string; rights: string }
    showdown: { base: string; credit: string; rights: string; pictures: Record<string, { served: string; sha256: string; trimmed?: true }> }
    bw: { repository: string; commit: string; credit: string; rights: string }
  }
  /** What each folder of public/animations/ holds, and how it was made. */
  made: Record<string, string>
  release: {
    repository: string
    tag: string
    asset: string
    sha256: string
    /** Attached to the release by the owner (decision 477): until then the cloud build plays no animation. */
    published: boolean
    /** SHA-256 of each file, by its path under public/animations/. */
    files: Record<string, string>
  }
}

export const ANIMATION_RELEASE = { repository: 'denborn/denborn-website', tag: 'animations-1' }
/** Where the archive is written, and fetched to. */
export const ANIMATION_RELEASES = join(CACHE, 'effects-packs', 'release')
/** Every file of the archive bears this date, so that the same files make the same archive. */
const FIXED_DATE = new Date('2026-12-05T00:00:00Z')

/** Writes the archive of the files made and says what the lock records of it. */
export async function writeAnimationArchive(files: ReadonlyMap<string, Uint8Array>): Promise<{ asset: string; sha256: string }> {
  // Stored as they are: what is large in it is compressed already, or a sound.
  const entries: Zippable = {}
  for (const [path, bytes] of [...files].sort(([a], [b]) => (a < b ? -1 : 1))) entries[path] = [bytes, { level: 0, mtime: FIXED_DATE }]
  const zip = zipSync(entries)
  const checksum = sha256(zip)
  const asset = `denborn-animations-${checksum.slice(0, 12)}.zip`
  await mkdir(ANIMATION_RELEASES, { recursive: true })
  await writeFile(join(ANIMATION_RELEASES, asset), zip)
  return { asset, sha256: checksum }
}
