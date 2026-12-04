/**
 * The generation a species was brought in by, from its National Pokédex
 * number: the number each generation's Pokémon start at, in the games' own
 * order. A form takes its species' number, so it counts with the species it is
 * a form of (decision 300).
 */
const FIRST_OF_GENERATION = [1, 152, 252, 387, 494, 650, 722, 810, 906] as const
/** Where the last generation ends: the last National Pokédex number. */
const LAST_NUMBER = 1025

/**
 * The last generation whose Pokémon are in the game data (decisions 378 and 387): the
 * one number that says how far the roster goes, for the build of the game
 * data and for the artwork it fetches.
 */
export const LAST_GENERATION = 9

/** 1 to 9; 0 for a number before the first. */
export function generationOf(num: number): number {
  return FIRST_OF_GENERATION.filter((first) => num >= first).length
}

/** The last National Pokédex number of a generation: the one before the next generation's first, or the very last for the last. */
export function lastNumberOf(generation: number): number {
  if (generation === FIRST_OF_GENERATION.length) return LAST_NUMBER
  const next = FIRST_OF_GENERATION[generation]
  if (next === undefined || generation < 1) throw new Error(`Where generation ${generation} ends is not known here`)
  return next - 1
}
