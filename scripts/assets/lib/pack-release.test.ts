import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { sha256 } from '../../data/lib/pinned.ts'
import { type PackLock, ensurePackFiles, writeReleaseArchive } from './pack-release.ts'

const folders: string[] = []
const folder = async (): Promise<string> => {
  const made = await mkdtemp(join(tmpdir(), 'denborn-pack-'))
  folders.push(made)
  return made
}
afterEach(async () => {
  for (const made of folders.splice(0)) await rm(made, { recursive: true, force: true })
})

/** Two made-up converted sprites. */
const files = new Map([
  ['gen5ani/pup.gif', Uint8Array.from([71, 73, 70, 1])],
  ['gen5ani-back/pup.gif', Uint8Array.from([71, 73, 70, 2])],
])
const lockOf = (release: NonNullable<PackLock['release']>): PackLock => ({
  credit: 'made up',
  archives: { folder: '', sprites: { file: '', sha256: '' }, plugin: { file: '', sha256: '' } },
  files: Object.fromEntries([...files].map(([path, bytes]) => [path, sha256(bytes)])),
  release,
})

describe('the archive of the converted sprites', () => {
  it('is the same for the same sprites, named after its checksum', async () => {
    const [one, two] = [await writeReleaseArchive(files, await folder()), await writeReleaseArchive(new Map([...files].reverse()), await folder())]
    expect(one).toEqual(two)
    expect(one.asset).toBe(`denborn-pack-sprites-${one.sha256.slice(0, 12)}.zip`)
  })

  it('gives back a sprite that is missing or altered, each checked against the lock, and leaves the others be', async () => {
    const cache = await folder()
    const out = await folder()
    const release = await writeReleaseArchive(files, cache)
    expect(await ensurePackFiles(lockOf(release), out, cache)).toBe(2)
    expect([...(await readFile(join(out, 'gen5ani/pup.gif')))]).toEqual([71, 73, 70, 1])
    await writeFile(join(out, 'gen5ani-back/pup.gif'), 'not a sprite')
    await ensurePackFiles(lockOf(release), out, cache)
    expect([...(await readFile(join(out, 'gen5ani-back/pup.gif')))]).toEqual([71, 73, 70, 2])
  })
})
