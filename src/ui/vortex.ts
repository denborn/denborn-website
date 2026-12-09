/**
 * The vortex round the raging den's light (decision 587): strands that wind
 * up the light from its foot, wider and wider, turning round it, so that it
 * swirls as a whirlwind does. When the den turns to its rage on a screen
 * already there, they climb the light from its foot; when its rage leaves it,
 * they sink back into the pit (decision 572: its energy "become more violent").
 * Denborn's own. Pure: what shows at a moment is worked out from the time
 * alone, in milliseconds.
 */
export const VORTEX = {
  /** How many strands wind round the light. */
  strands: 4,
  /** How long one takes to go round the light once, in milliseconds. */
  turn: 1200,
  /** How many times one goes round the light from its foot to its top. */
  twists: 2.25,
  /** How far from the light's middle a strand is at its foot and at its top, in pixels of the scene. */
  foot: 18,
  top: 56,
  /** How many rows of the scene it climbs from the light's foot. */
  rows: 132,
  /** How flat a turn looks, seen from a little above: how far down the near side hangs, as a share of how far out it is. */
  tilt: 0.16,
  /** A strand is drawn in runs: so many rows of it, then so many rows of none, the runs climbing two rows a frame. */
  run: 16,
  gap: 6,
  /** How often it is drawn again, in milliseconds. */
  frame: 80,
  /** The den turning to its rage, they climb the light from its foot in this long, in milliseconds: once round it. */
  rise: 1200,
  /** Its rage leaving it, they sink back into the pit in this long: as the light on either side of its own does (`--dn-rage-rise`). */
  fall: 480,
} as const

/** One square of a strand at a moment, from the foot of the light's middle: so far across, so far up (rows above the foot are negative). */
export interface Swirl {
  x: number
  y: number
  /** On the near side of the light, before it; else behind it. */
  near: boolean
  /** How bright: 0 on the near side where it faces the viewer, 2 on the far side. */
  tone: 0 | 1 | 2
  /** Two pixels a side on the near side, one behind the light. */
  size: 1 | 2
}

/** How many rows from the foot the strands have climbed, `elapsed` milliseconds after the den turned to its rage: a frame at a time, all of them at `rise`. */
export function rowsRisen(elapsed: number): number {
  const drawn = Math.floor(Math.max(0, elapsed) / VORTEX.frame) * VORTEX.frame
  return Math.min(VORTEX.rows, Math.ceil((VORTEX.rows * drawn) / VORTEX.rise))
}

/** How many of `from` rows are left, `elapsed` milliseconds after its rage began to leave the den: they sink from the top, a frame at a time, none left at `fall`. */
export function rowsLeft(from: number, elapsed: number): number {
  const drawn = Math.floor(Math.max(0, elapsed) / VORTEX.frame) * VORTEX.frame
  return Math.max(0, from - Math.ceil((VORTEX.rows * drawn) / VORTEX.fall))
}

/** The strands `elapsed` milliseconds in: every square of every run, from the foot up, as far as `rows` rows: all of them unless told. */
export function swirlsAt(elapsed: number, rows: number = VORTEX.rows): Swirl[] {
  const swirls: Swirl[] = []
  const frame = Math.floor(elapsed / VORTEX.frame)
  // How far round it has gone, as a share of a turn: from the whole turns left out, so that a turn later it is exactly as it was.
  const turned = ((frame * VORTEX.frame) % VORTEX.turn) / VORTEX.turn
  for (let strand = 0; strand < VORTEX.strands; strand++) {
    for (let row = 0; row < Math.min(rows, VORTEX.rows); row++) {
      // The runs climb: a square is drawn where its row, moved down by the frames gone, falls in a run.
      const along = (((row - frame * 2 + strand * 5) % (VORTEX.run + VORTEX.gap)) + VORTEX.run + VORTEX.gap) % (VORTEX.run + VORTEX.gap)
      if (along >= VORTEX.run) continue
      const height = row / VORTEX.rows
      const angle = 2 * Math.PI * (strand / VORTEX.strands + VORTEX.twists * height - turned)
      const out = VORTEX.foot + (VORTEX.top - VORTEX.foot) * height ** 0.8
      const depth = Math.sin(angle)
      swirls.push({
        x: Math.round(out * Math.cos(angle)),
        y: -row + Math.round(out * VORTEX.tilt * depth),
        near: depth > 0,
        tone: depth > 0.5 ? 0 : depth > -0.3 ? 1 : 2,
        size: depth > 0 ? 2 : 1,
      })
    }
  }
  return swirls
}
