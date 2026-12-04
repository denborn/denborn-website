/**
 * Pixel art stays sharp only when each of its pixels covers a whole number of
 * the device's pixels. Given the size wanted for one sprite pixel, in DS
 * pixels, this returns the nearest size in CSS pixels that does so.
 */
/**
 * The size of one pixel of a drawing `width` pixels wide, so that it is drawn
 * at `scale` unless that would make it wider than `widest`: then it is drawn
 * as wide as `widest`, its proportions kept. `scale` and `widest` are in one
 * and the same unit.
 */
export function fitScale(scale: number, width: number, widest: number): number {
  return Math.min(scale, widest / width)
}

/**
 * The largest Black and White's own animated battle sprites are, in their own pixels: Lugia's 153 wide, the back of
 * Braviary's 119 tall (Showdown's Gen 5 set of Generations 1 to 5, measured 2026-12-04). A later picture larger than
 * that (the fan pack's Koraidon is 156 by 130) is drawn smaller to fit in it, so that no Pokémon outgrows the games' own.
 */
export const GEN5_SPRITE_BOX = { width: 153, height: 119 } as const

/** That box at a scale, in DS pixels. */
export const gen5Box = (scale: number): { width: number; height: number } => ({ width: GEN5_SPRITE_BOX.width * scale, height: GEN5_SPRITE_BOX.height * scale })

/** The scale a drawing `size` is drawn at so that it stays inside `box`: `scale`, unless that would make it larger; its proportions kept. */
export function boxScale(scale: number, size: { width: number; height: number }, box: { width: number; height: number }): number {
  return Math.min(fitScale(scale, size.width, box.width), fitScale(scale, size.height, box.height))
}

export function snapScale(dsScale: number, unit: number, devicePixelRatio: number): number {
  const ratio = devicePixelRatio > 0 ? devicePixelRatio : 1
  return Math.max(1, Math.round(dsScale * unit * ratio)) / ratio
}
