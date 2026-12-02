/**
 * The halos round the den while a session is joined (decision 357): rings on
 * the ground that leave its rocks one after the other, widen and thin out as
 * they go. Denborn's own. Pure: what shows at a moment is worked out from the
 * time alone, in milliseconds since the first ring left.
 */
import type { Spot } from './wander'

export const HALO = {
  /** A ring leaves the rocks this often, in milliseconds. */
  every: 800,
  /** How long a ring takes to reach its widest and be gone, in milliseconds. */
  life: 2400,
  /** How far outside the rocks' ground a ring starts and ends, across and down, in pixels of the scene. */
  from: { x: 4, y: 3 },
  to: { x: 46, y: 21 },
  /** The share of its life a ring is at its brightest for, as it leaves the rocks. */
  fresh: 0.12,
  /** The share of its life a ring is a whole line for, then the share by which it is still one pixel in two; one in four after. */
  whole: 0.4,
  halved: 0.75,
  /** Once the halos are let go, every ring thins by one step this often, in milliseconds, until none is left. */
  fade: 100,
  /** How often they are drawn again, in milliseconds. */
  frame: 80,
} as const

/** How much of a ring's line is drawn: all of it, one pixel in two, one in four. Past that it is gone. */
export type Thinness = 0 | 1 | 2

/** A ring at a moment: how far it reaches from the den's middle, across and down, how thin its line is, and whether it has just left the rocks. */
export interface HaloRing {
  across: number
  down: number
  thin: Thinness
  fresh: boolean
}

/** The rocks' ground: half its width and half its height, in pixels of the scene. */
export interface DenSize {
  halfWide: number
  halfTall: number
}

const thinnessOf = (share: number): number => (share < HALO.whole ? 0 : share < HALO.halved ? 1 : 2)

/**
 * The rings `elapsed` milliseconds after the first left, the widest first.
 * `letGo` is when the halos were let go, if they were: no ring leaves after
 * it, and those out thin by a step every `fade` until they are gone.
 */
export function ringsAt(elapsed: number, den: DenSize, letGo?: number): HaloRing[] {
  const rings: HaloRing[] = []
  const last = Math.floor((letGo === undefined ? elapsed : Math.min(elapsed, letGo)) / HALO.every)
  const fading = letGo === undefined || elapsed < letGo ? 0 : Math.floor((elapsed - letGo) / HALO.fade) + 1
  for (let born = Math.max(0, last - Math.ceil(HALO.life / HALO.every)); born <= last; born++) {
    const age = elapsed - born * HALO.every
    if (age < 0 || age >= HALO.life) continue
    const share = age / HALO.life
    const thin = thinnessOf(share) + fading
    if (thin > 2) continue
    rings.push({
      across: Math.round(den.halfWide + HALO.from.x + (HALO.to.x - HALO.from.x) * share),
      down: Math.round(den.halfTall + HALO.from.y + (HALO.to.y - HALO.from.y) * share),
      thin: thin as Thinness,
      fresh: share < HALO.fresh && fading === 0,
    })
  }
  return rings
}

/** Whether nothing is left to draw: the halos were let go and every ring has thinned away or reached its end. */
export function haloOver(elapsed: number, den: DenSize, letGo: number | undefined): boolean {
  return letGo !== undefined && elapsed >= letGo && ringsAt(elapsed, den, letGo).length === 0
}

/**
 * The pixels of an oval's line, as far as `across` to either side of its
 * middle and `down` above and below it, each given from the middle: a line one
 * pixel thick with no gap, each pixel once.
 */
export function ovalLine(across: number, down: number): Spot[] {
  if (across <= 0 || down <= 0) return []
  const pixels: Spot[] = []
  let before = 0
  for (let y = down; y >= 0; y--) {
    const reach = Math.round(across * Math.sqrt(1 - (y * y) / (down * down)))
    // From where the row before ended, so that a row much wider than the last leaves no gap in the line.
    for (let x = y === down ? 0 : Math.min(before + 1, reach); x <= reach; x++) {
      for (const side of x === 0 ? [1] : [1, -1]) {
        for (const half of y === 0 ? [1] : [1, -1]) pixels.push({ x: side * x, y: half * y })
      }
    }
    before = reach
  }
  return pixels
}

/** Whether a pixel of a ring's line is drawn, by how thin the line is: a line thinned keeps one pixel in two, then one in four. */
export function drawnAt(pixel: Spot, thin: Thinness): boolean {
  if (thin === 0) return true
  const step = thin === 1 ? 2 : 4
  return (((pixel.x + pixel.y) % step) + step) % step === 0
}
