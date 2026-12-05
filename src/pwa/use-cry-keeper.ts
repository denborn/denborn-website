import { useEffect, useRef } from 'react'
import { loadSoundList } from '../sound/list'
import { cryStore, dropOlderSounds } from '../sound/sound-store'
import { keepSprites } from './sprite-keeper'
import type { SpriteWants } from './use-offline-status'

/** As the sprites are fetched (use-offline-status.ts): a few at a time, a few tries, waits that grow. */
const AT_ONCE = 4
const GIVE_UP_AFTER = 5
const PASSES = 3
const RETRY_AFTER_MS = [3_000, 10_000, 30_000, 120_000]

/**
 * Keeps ahead the cries of the Pokémon the device plays (decision 457), into
 * the cries' own cache, as the sprites are kept, and starts over when what it
 * plays changes. Nothing of it is shown: a cry not kept yet is fetched the
 * first time it is heard, and an offline device that has none stays silent.
 */
export function useCryKeeper(wants: SpriteWants): void {
  const urls = useRef(wants.urls)
  const changed = useRef<(() => void) | undefined>(undefined)
  useEffect(() => {
    urls.current = wants.urls
  })

  useEffect(() => {
    let stop: (() => void) | undefined
    let cancelled = false
    void loadSoundList().then(
      ({ versions }) => {
        const store = cryStore(versions)
        if (cancelled || !store) return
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
          onComplete: () => void dropOlderSounds(versions),
          atOnce: AT_ONCE,
          giveUpAfter: GIVE_UP_AFTER,
          passes: PASSES,
          toldEvery: Number.MAX_SAFE_INTEGER,
        })
        changed.current = keeping.wantsChanged
        window.addEventListener('online', keeping.networkBack)
        stop = () => {
          keeping.stop()
          window.removeEventListener('online', keeping.networkBack)
        }
      },
      // No list of sounds: nothing to keep ahead.
      () => undefined,
    )
    return () => {
      cancelled = true
      changed.current = undefined
      stop?.()
    }
  }, [])

  const { version } = wants
  useEffect(() => {
    changed.current?.()
  }, [version])
}
