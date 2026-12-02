/**
 * How a fight takes the top screen (decision 362): black slabs close on it
 * one after the other, each cut off what is left of it by a line that
 * turns round its middle and passes nearer it each time, until the last one
 * shuts the middle. After "Trapped", one of the transitions of Guilherme
 * Simões' "Shaders Case Study: Pokémon Battle Transitions" (part 2), which
 * the owner picked. The idea and the rhythm are that article's: eleven steps,
 * at the moments measured on its gradient. The shapes are Denborn's own, cut
 * for a 4:3 screen. Pure.
 *
 * As in the games on two screens, the bottom one plays no such thing: it goes
 * to black as the slabs start, quickly, and stays black; both then come back
 * from black onto the fight, as quickly (`screen-motion.ts`, decision 376).
 */

export const TRAP = {
  /** How long the slabs take to close on the top screen, in seconds: the article's. The bottom screen is black by then. */
  close: 1.5,
  /** How long a fade to black or back from it lasts, in seconds: the bottom screen going to black as the slabs start, and both screens coming back from black onto the fight. Short, as the owner asked (decision 376). */
  fade: 0.2,
  /**
   * When each slab closes, as a share of the whole, the first at once: the
   * eleven grey levels of the article's gradient (00, 20, 42, 6e, 8e, a5, b8,
   * cc, de, ed, fe of ff), which its shader blackens from the darkest up.
   * They come faster and faster.
   */
  at: [0, 0.125, 0.259, 0.431, 0.557, 0.647, 0.722, 0.8, 0.871, 0.929, 0.996],
  /** Which way the first cut faces, in degrees (0 to the right, 90 down): up and to the right, so that it takes that corner. */
  first: -38,
  /** How far each cut turns from the one before, in degrees: a little more than a quarter turn, so that the slabs wind inward. */
  turn: -101,
  /** How far from the screen's middle the first cut and the last one pass, as shares of half the screen's height. */
  far: 0.62,
  near: 0.1,
} as const

/** A point of a screen, in the screen's own units from its top left corner. */
export interface Corner {
  x: number
  y: number
}

/** The part of a polygon with no dent on the side of a line where `side` is not negative; `side` is how far a point is past the line. */
function kept(polygon: readonly Corner[], side: (corner: Corner) => number): Corner[] {
  const left: Corner[] = []
  polygon.forEach((corner, index) => {
    const next = polygon[(index + 1) % polygon.length] ?? corner
    const here = side(corner)
    const there = side(next)
    if (here >= 0) left.push(corner)
    // The edge crosses the line: the point where it does belongs to both parts.
    if ((here > 0 && there < 0) || (here < 0 && there > 0)) {
      const share = here / (here - there)
      left.push({ x: corner.x + (next.x - corner.x) * share, y: corner.y + (next.y - corner.y) * share })
    }
  })
  return left
}

/** The area of a polygon. */
export function areaOf(polygon: readonly Corner[]): number {
  let twice = 0
  polygon.forEach((corner, index) => {
    const next = polygon[(index + 1) % polygon.length] ?? corner
    twice += corner.x * next.y - next.x * corner.y
  })
  return Math.abs(twice) / 2
}

/** One step of the closing: the slab it adds, and all of the screen that is past its cut. */
export interface TrapStep {
  /** What the step takes: what its cut takes off what the cuts before left; for the last step, what is left in the middle. */
  slab: Corner[]
  /**
   * The whole of the screen past the cut's line, the slabs before it that lie
   * there included; for the last step, the whole screen. The steps drawn this
   * way, one over the other, show the same black as their slabs side by side,
   * with no line of the screen between two.
   */
  cover: Corner[]
}

/**
 * The steps by which the slabs close on a screen `width` by `height`, in
 * order. Their slabs cover the screen together, none over another.
 */
export function stepsOf(width: number, height: number): TrapStep[] {
  const middle = { x: width / 2, y: height / 2 }
  const cuts = TRAP.at.length - 1
  const screen: Corner[] = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ]
  let left = screen
  const steps: TrapStep[] = []
  for (let cut = 0; cut < cuts; cut++) {
    const facing = ((TRAP.first + cut * TRAP.turn) * Math.PI) / 180
    const out = { x: Math.cos(facing), y: Math.sin(facing) }
    // Nearer the middle each time, quickly at first: the last cuts are close together, round it.
    const share = cut / (cuts - 1)
    const pass = (TRAP.near + (TRAP.far - TRAP.near) * (1 - share) * (1 - share)) * (height / 2)
    // How far past the cut's line a point is, on the side the cut takes.
    const past = (corner: Corner): number => (corner.x - middle.x) * out.x + (corner.y - middle.y) * out.y - pass
    steps.push({ slab: kept(left, past), cover: kept(screen, past) })
    left = kept(left, (corner) => -past(corner))
  }
  steps.push({ slab: left, cover: screen })
  return steps
}

/** The side of a DS screen the slabs are cut for, and its height: any 4:3 screen has the same ones. */
const SCREEN_SIDE = { width: 256, height: 192 }

/** What each step covers, as a shape a screen of any size is cut to, its corners in shares of the screen's width and height. */
export const TRAP_SLABS: readonly string[] = stepsOf(SCREEN_SIDE.width, SCREEN_SIDE.height).map(
  ({ cover }) => `polygon(${cover.map(({ x, y }) => `${((x / SCREEN_SIDE.width) * 100).toFixed(3)}% ${((y / SCREEN_SIDE.height) * 100).toFixed(3)}%`).join(', ')})`,
)
