/**
 * A fight's animations as the browser keeps them for offline use (decision
 * 467): a cache of their own, which the page fills in the background
 * (use-animation-keeper.ts) and the service worker serves from (vite.config.ts,
 * the route for animations). Its name carries the animations' version: other
 * files are another cache, and the old one is dropped.
 */
import type { SpriteStore } from './sprite-warmup'

const PREFIX = 'denborn-animations-'
/** The same name the service worker's route is given at build time. */
const NAME = `${PREFIX}${__ANIMATIONS_VERSION__}`
/** How long one file may take before it is left for the next try. */
const FETCH_TIMEOUT_MS = 20_000

/** The browser's store of animations; nothing when the browser has no cache to offer (it then has no service worker either). */
export function browserAnimationStore(): SpriteStore | undefined {
  if (!('caches' in globalThis)) return undefined
  return {
    kept: async () => (await (await caches.open(NAME)).keys()).map((request) => new URL(request.url).pathname),
    keep: async (url) => {
      const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
      if (!response.ok) throw new Error(`${url} answered ${response.status}`)
      await (await caches.open(NAME)).put(url, response)
    },
  }
}

/** Drops the animations kept for earlier files. */
export async function dropOlderAnimations(): Promise<void> {
  const names = await caches.keys()
  await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== NAME).map((name) => caches.delete(name)))
}
