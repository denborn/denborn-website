/**
 * Where each battle sprite is held, in its own pixels (decisions 482, 487 and 495): the games' own origin of it, or the
 * fan pack's numbers, pinned with the artwork (`data-sources/sprite-frames.json`). A file of its own beside the game
 * data, fetched once on demand and kept for offline use like the rest of the app.
 */
import pointsUrl from './generated/sprite-points.json?url'
import { MISSING_SPRITE_URL } from './sprites'

/** A point of a picture, in its own pixels from its top left corner. */
export interface SpritePoint {
  x: number
  y: number
}

type Points = Readonly<Record<string, readonly [number, number]>>

let loading: Promise<Points> | undefined

export function loadSpritePoints(): Promise<Points> {
  loading ??= fetch(pointsUrl).then(async (response) => {
    if (!response.ok) throw new Error(`Where the sprites are held could not be loaded (${response.status})`)
    return (await response.json()) as Points
  })
  // A failed load can be tried again.
  loading.catch(() => {
    loading = undefined
  })
  return loading
}

/**
 * The point a picture of `width` by `height` at `url` is held by. MissingNo., Denborn's own stand-in for a sprite that
 * is not there (decisions 181 and 185), is held by the middle of its bottom edge: it stands where the Pokémon would.
 */
export function spritePointOf(points: Points, url: string, size: { width: number; height: number }): SpritePoint | undefined {
  if (url === MISSING_SPRITE_URL) return { x: size.width / 2, y: size.height }
  const found = points[url]
  return found && { x: found[0], y: found[1] }
}
