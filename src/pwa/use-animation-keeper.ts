import { type RefObject, useEffect, useRef } from 'react'
import { browserAnimationStore, dropOlderAnimations } from './animation-cache'
import { keepSprites } from './sprite-keeper'
import type { SpriteStore } from './sprite-warmup'
import type { SpriteWants } from './use-offline-status'

/** As the cries are kept (use-cry-keeper.ts): a few at a time, a few tries, waits that grow. */
const AT_ONCE = 4
const GIVE_UP_AFTER = 5
const PASSES = 3
const RETRY_AFTER_MS = [3_000, 10_000, 30_000, 120_000]
/** How long after the app opens it starts: what the app needs first (its game data, the sprites) comes before the animations. */
const START_AFTER_MS = 15_000

/**
 * Keeps ahead the animations of the moves the device plays and those a fight
 * shares (decision 467, animation-needs.ts), into the animations' own cache,
 * as the cries are kept, and starts over when what it plays changes. Nothing
 * of it is shown: an animation not kept yet is fetched the first time it
 * plays, and an offline device that has none plays the round without it.
 * It starts a little after the app opens, behind what the app needs first.
 */
export function useAnimationKeeper(wants: SpriteWants): void {
  const urls = useRef(wants.urls)
  const changed = useRef<(() => void) | undefined>(undefined)
  useEffect(() => {
    urls.current = wants.urls
  })

  useEffect(() => {
    const store = browserAnimationStore()
    if (!store) return undefined
    let stop: (() => void) | undefined
    const start = setTimeout(() => {
      stop = keepAnimations(store, urls, changed)
    }, START_AFTER_MS)
    return () => {
      clearTimeout(start)
      stop?.()
    }
  }, [])

  const { version } = wants
  useEffect(() => {
    changed.current?.()
  }, [version])
}

/** Starts keeping; gives what stops it. */
function keepAnimations(store: SpriteStore, urls: RefObject<SpriteWants['urls']>, changed: RefObject<(() => void) | undefined>): () => void {
  const keeping = keepSprites({
    urls: () => urls.current(),
    store,
    online: () => navigator.onLine,
    retryAfter: RETRY_AFTER_MS,
    later: (run, ms) => {
      const timer = setTimeout(run, ms)
      return () => clearTimeout(timer)
    },
    onState: () => undefined,
    onComplete: () => void dropOlderAnimations(),
    atOnce: AT_ONCE,
    giveUpAfter: GIVE_UP_AFTER,
    passes: PASSES,
    toldEvery: Number.MAX_SAFE_INTEGER,
  })
  changed.current = keeping.wantsChanged
  window.addEventListener('online', keeping.networkBack)
  return () => {
    changed.current = undefined
    keeping.stop()
    window.removeEventListener('online', keeping.networkBack)
  }
}
