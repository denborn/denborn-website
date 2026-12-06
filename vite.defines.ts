/**
 * What the build writes into the app's code (declared in src/vite-env.d.ts):
 * the app's and the engine's versions from package.json, what the artwork's
 * lock file says of the sprites, and the animations' version from theirs. The app's Vite configuration and the board's
 * both take them from here, so that a screen is the same on the board.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'

interface PackageJson {
  version: string
  dependencies: Record<string, string>
}

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as PackageJson
const spritesLock = readFileSync(new URL('./data-sources/sprites.lock.json', import.meta.url))

/** The artwork's version: the lock file names every sprite with its checksum, so other artwork gives another value. */
export const spritesVersion = createHash('sha256').update(spritesLock).digest('hex').slice(0, 12)
/** What fetching every battle sprite costs a device (decision 385), as the lock recorded it when the artwork was pinned, Showdown's and the pack's; 0 when it did not. */
const pinnedBytes = JSON.parse(spritesLock.toString('utf8')) as { showdown: { battleBytes?: number }; pack?: { battleBytes?: number } }
const spritesBytes = (pinnedBytes.showdown.battleBytes ?? 0) + (pinnedBytes.pack?.battleBytes ?? 0)

const animationsLockUrl = new URL('./data-sources/animations.lock.json', import.meta.url)
/** The animations' version (decision 467): their lock names every file with its checksum, so other files give another value; `none` before any are pinned. */
export const animationsVersion = existsSync(animationsLockUrl) ? createHash('sha256').update(readFileSync(animationsLockUrl)).digest('hex').slice(0, 12) : 'none'

const scenesLockUrl = new URL('./data-sources/scenes.lock.json', import.meta.url)
/** The 2.5D scene's kit's version (decision 513): its lock names every file with its checksum; `none` before it is pinned. */
export const scenesVersion = existsSync(scenesLockUrl) ? createHash('sha256').update(readFileSync(scenesLockUrl)).digest('hex').slice(0, 12) : 'none'

export const appDefines = {
  __APP_VERSION__: JSON.stringify(pkg.version),
  __ENGINE_VERSION__: JSON.stringify(pkg.dependencies['@pkmn/sim']),
  __SPRITES_VERSION__: JSON.stringify(spritesVersion),
  __SPRITES_BYTES__: JSON.stringify(spritesBytes),
  __ANIMATIONS_VERSION__: JSON.stringify(animationsVersion),
}
