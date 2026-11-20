import { useEffect } from 'react'
import { secondsBetween, withSessionTime } from '../domain/play-record'
import { useLibrary } from './library-store'

/** How often the time in a session is written down while it runs: a phone that gives out loses a minute at most. */
const SAVE_EVERY_MS = 60_000

/**
 * Counts the time a character spends joined to a live session (decision 328)
 * while `counting` holds: from the moment it holds to the moment it stops,
 * the screen on or off. What is counted is written into the character this
 * device keeps every minute, when the page is hidden or left, and when the
 * count stops; a write the device refuses is tried again with the next.
 */
export function useSessionClock(characterId: string | undefined, counting: boolean): void {
  useEffect(() => {
    if (!counting || characterId === undefined) return
    let since = Date.now()
    const writeDown = (): void => {
      const seconds = secondsBetween(since, Date.now())
      if (seconds === 0) return
      const library = useLibrary.getState()
      const entry = library.characters().find((stored) => stored.id === characterId)
      if (!entry?.read.ok) return
      // The part of a second not counted yet stays for the next time.
      if (library.saveCharacter(withSessionTime(entry.read.value, seconds)).ok) since += seconds * 1000
    }
    const onHide = (): void => {
      if (document.visibilityState === 'hidden') writeDown()
    }
    const timer = window.setInterval(writeDown, SAVE_EVERY_MS)
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', writeDown)
    return () => {
      writeDown()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', writeDown)
    }
  }, [characterId, counting])
}
