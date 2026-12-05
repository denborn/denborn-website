/**
 * Where the sounds' bytes come from: the app's own site, never another
 * (decision 452), through what a device keeps (decision 457). The sounds that
 * come with the app are the service worker's to serve; the cries and the
 * music are kept by the page in caches of their own, named after their
 * version, filled as they are first played, and the cries of what the device
 * plays ahead (sound-keeper in App). The page fills them itself because the
 * first visit is not yet in the service worker's hands.
 */
import type { SpriteStore } from '../pwa/sprite-warmup'
import type { SoundList } from './list'

export type Keeping = 'app' | 'cries' | 'music'

export interface SoundStore {
  bytes: (url: string, keeping: Keeping) => Promise<ArrayBuffer>
}

const PREFIX = 'denborn-sounds-'
/** How long one sound may take before it is given up, this time. */
const FETCH_TIMEOUT_MS = 20_000

export const soundCacheName = (keeping: Exclude<Keeping, 'app'>, versions: SoundList['versions']): string => `${PREFIX}${keeping}-${versions[keeping]}`

/** A sound from the site, refused unless it is one: a page served in its place must not be kept as a sound. */
async function fetchSound(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  const type = response.headers.get('content-type') ?? ''
  if (!type.startsWith('audio/')) throw new Error(`${url} is not a sound (${type || 'no type'})`)
  return response
}

export function browserSoundStore(versions: SoundList['versions']): SoundStore {
  return {
    bytes: async (url, keeping) => {
      if (keeping === 'app' || !('caches' in globalThis)) return (await fetchSound(url)).arrayBuffer()
      const cache = await caches.open(soundCacheName(keeping, versions))
      const kept = await cache.match(url)
      if (kept) return kept.arrayBuffer()
      const response = await fetchSound(url)
      await cache.put(url, response.clone())
      return response.arrayBuffer()
    },
  }
}

/** The cries' cache, as the keeper of what a device keeps ahead sees it (src/pwa/sprite-keeper.ts). */
export function cryStore(versions: SoundList['versions']): SpriteStore | undefined {
  if (!('caches' in globalThis)) return undefined
  const name = soundCacheName('cries', versions)
  return {
    kept: async () => (await (await caches.open(name)).keys()).map((request) => new URL(request.url).pathname),
    keep: async (url) => {
      const response = await fetchSound(url)
      await (await caches.open(name)).put(url, response)
    },
  }
}

/** Drops the cries and music kept for earlier versions of them. */
export async function dropOlderSounds(versions: SoundList['versions']): Promise<void> {
  if (!('caches' in globalThis)) return
  const current = new Set([soundCacheName('cries', versions), soundCacheName('music', versions)])
  const names = await caches.keys()
  await Promise.all(names.filter((name) => name.startsWith(PREFIX) && !current.has(name)).map((name) => caches.delete(name)))
}
