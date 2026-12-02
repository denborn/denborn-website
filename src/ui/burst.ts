/**
 * The burst that covers the den's screen while a session is reached (decision
 * 358): the den's red light bursts out of its pit, spreads over the whole
 * screen in a ragged front, flows there in bands of red that rush outward for
 * as long as the session is being reached, then draws back into the pit. It
 * is the loading screen: how long it lasts is how long the session takes to
 * reach, and little more (decision 374). Denborn's own. Pure: what shows at a
 * moment is worked out from the time alone.
 */

export const BURST = {
  /** How long the front takes to reach the screen's corners, in milliseconds. */
  surge: 320,
  /** It never starts drawing back sooner than this after bursting, in milliseconds: the front has reached the corners, and no more than a beat is added to a session reached at once. */
  least: 400,
  /** How long it takes to draw back into the pit, in milliseconds. */
  recede: 360,
  /** How often it is drawn again, in milliseconds. */
  frame: 40,
  /** It is drawn in squares this many pixels of the scene a side. */
  square: 2,
  /** How far past the farthest corner the front goes, as a share of the way there: its ragged edge is then off the screen. */
  past: 0.15,
  /** How far the front's edge strays either way, as a share of the way to the farthest corner. */
  ragged: 0.06,
  /** How near the front, as a share of the way to the farthest corner, the red is at its palest: the front's bright edge. */
  edge: 0.05,
  /** The bands: how many pixels of the scene from one to the next, and how many of them rush by in a second. */
  band: 24,
  rush: 4,
  /** How far a band is torn out of its round, in bands: by six wide tongues, and by thirteen narrow ones that turn the other way. */
  torn: { wide: 1.15, narrow: 0.6 },
  /** Within this many pixels of the pit the bands are torn less and less, down to not at all in its middle. */
  calm: 48,
  /** The ground is seen from above its edge: a row counts as this many columns, so that the front spreads as an oval lying on it. */
  flat: 1.6,
} as const

/** The reds of the flow, from the deepest to the palest. */
export type BurstTone = 0 | 1 | 2 | 3

/** When it starts to draw back: once let go, never before it has stayed its least time. */
export function recedesAt(began: number, released: number): number {
  return Math.max(released, began + BURST.least)
}

/**
 * How far the front has got, as a share of the way from the pit to the
 * farthest corner of the screen: `elapsed` milliseconds after bursting, and
 * `receding` milliseconds after it started to draw back, if it has. It rises
 * quickly then slows as it reaches the corners; it draws back slowly then
 * faster. At 0 nothing is covered; from 1 + `ragged` on, everything is.
 */
export function reachAt(elapsed: number, receding?: number): number {
  const full = 1 + BURST.past
  if (receding !== undefined) {
    const share = Math.min(1, Math.max(0, receding / BURST.recede))
    return full * (1 - share * share)
  }
  const share = Math.min(1, Math.max(0, elapsed / BURST.surge))
  return full * (1 - (1 - share) * (1 - share))
}

/** Whether it has drawn back whole: nothing of it is left to draw. */
export function burstOver(receding: number | undefined): boolean {
  return receding !== undefined && receding >= BURST.recede
}

/** How far a point is from the pit, the ground's flatness counted: `across` and `down` are its distance from the pit in pixels of the scene. */
export function farOf(across: number, down: number): number {
  return Math.hypot(across, down * BURST.flat)
}

/**
 * How far along the way to the farthest corner the front must have got to
 * cover a point: its distance as a share of `farthest`, moved a little either
 * way by where it lies round the pit and by the moment, so that the front is
 * ragged and its edge writhes.
 */
export function edgeAt(across: number, down: number, farthest: number, seconds: number): number {
  const turn = Math.atan2(down * BURST.flat, across)
  const stray = 0.5 * Math.sin(turn * 5 + seconds * 4) + 0.5 * Math.sin(turn * 11 - seconds * 6)
  return farOf(across, down) / Math.max(1, farthest) + stray * BURST.ragged
}

/**
 * The red of the flow at a point and a moment: bands that rush outward from
 * the pit, each bent by where it lies round the pit, so that they read as
 * flames torn outward and never as rings.
 */
export function toneAt(across: number, down: number, seconds: number): BurstTone {
  const far = farOf(across, down)
  const turn = Math.atan2(down * BURST.flat, across)
  // Near the pit the tongues are too close to tell apart: they are torn less there, and come out of it as bands.
  const torn = Math.min(1, far / BURST.calm)
  const wide = BURST.torn.wide * Math.sin(turn * 6 + far * 0.06 - seconds * 3)
  const narrow = BURST.torn.narrow * Math.sin(turn * 13 - far * 0.11 + seconds * 4.3)
  const along = far / BURST.band + torn * (wide + narrow) - seconds * BURST.rush
  const share = along - Math.floor(along)
  if (share < 0.42) return 0
  if (share < 0.74) return 1
  return share < 0.94 ? 2 : 3
}

/**
 * What is drawn at a point: nothing where the front has not got, the palest
 * red along the front, the flow's own red behind it.
 */
export function burstAt(across: number, down: number, farthest: number, reach: number, seconds: number): BurstTone | undefined {
  const edge = edgeAt(across, down, farthest, seconds)
  if (edge >= reach) return undefined
  return reach - edge < BURST.edge ? 3 : toneAt(across, down, seconds)
}
