/**
 * Where each battle sprite is held, for the app (decisions 482, 487 and 495): the point in each picture's own pixels
 * that `scripts/assets/pin-sprite-frames.ts` pinned, by the picture's address. Beside the pack, not in it: a picture
 * moved is not a change of game data. Pure: the lock's files and the pinned points are handed in.
 */

/** What `data-sources/sprite-frames.json` holds of each picture. */
export interface PinnedPoint {
  x: number
  y: number
  from: 'games' | 'pack'
  sha256: string
}

/** The folders of battle sprites, as the sprite lock names them. */
const BATTLE = /^gen5(ani)?(-back)?\//

/**
 * Each battle sprite's point by its address (`/sprites/gen5ani/bulbasaur.gif` → [x, y]), and what stops the build: a
 * picture pinned with no point, or with a point found on another file than the one pinned.
 */
export function spritePointsOf(files: Readonly<Record<string, string>>, points: Readonly<Record<string, PinnedPoint>>): { points: Record<string, [number, number]>; problems: string[] } {
  const out: Record<string, [number, number]> = {}
  const problems: string[] = []
  for (const [path, hash] of Object.entries(files)) {
    if (!BATTLE.test(path)) continue
    const point = points[path]
    if (!point) problems.push(`${path}: no point is pinned for it (run node scripts/assets/pin-sprite-frames.ts)`)
    else if (point.sha256 !== hash) problems.push(`${path}: its point was found on another picture than the one pinned (run node scripts/assets/pin-sprite-frames.ts)`)
    else out[`/sprites/${path}`] = [point.x, point.y]
  }
  return { points: out, problems }
}
