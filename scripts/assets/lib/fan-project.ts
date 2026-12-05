/**
 * The fan "Gen 9 Move Animation Project" for Pokémon Essentials (decision
 * 438), as downloaded by hand from its page (https://eeveeexpo.com/resources/1480)
 * and measured on 2026-12-04: the one archive both the sounds and the
 * animations are taken from. It is checked by its SHA-256 before anything is
 * read from it, and nothing in it is run.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { CACHE, sha256 } from '../../data/lib/pinned.ts'

export const FAN_ARCHIVE = {
  path: join(CACHE, 'effects-packs', 'gen9-move-animation-project-2024-08-09', 'Gen 9 Move Animation Project.zip'),
  sha256: '931691c2e0b4b7817aa891aaa6653febdd7c7d0870dc657dad331f16752af24b',
  credit: 'Gen 9 Move Animation Project (2024-08-09)',
  data: 'Data/PkmnAnimations.rxdata',
  sheets: 'Graphics/Animations/',
  sounds: 'Audio/SE/Anim/',
} as const

/** The archive's bytes, once checked to be the archive measured. */
export async function fanArchiveBytes(): Promise<Uint8Array> {
  const bytes = await readFile(FAN_ARCHIVE.path).catch(() => undefined)
  if (!bytes) throw new Error(`${FAN_ARCHIVE.path} is missing: download it from the project's page`)
  if (sha256(bytes) !== FAN_ARCHIVE.sha256) throw new Error(`${FAN_ARCHIVE.path} is not the archive measured on 2026-12-04`)
  return bytes
}
