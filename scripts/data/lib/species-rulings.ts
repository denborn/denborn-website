/**
 * The owner's rulings on what a playable Pokémon learns and may have, where
 * the engine's records are not Denborn's: a move it learns by level that the
 * engine gives it otherwise (decision 397), an Ability the engine gives it
 * that does nothing without a form not yet in the game data (decision 411).
 * Each is checked both ways, as evolutions are: the build stops on a ruling
 * that answers nothing or that the engine no longer needs. Pure: the records
 * and the rulings are handed in.
 */

/** Moves a species learns by level by the owner's ruling, by the species' id. */
export interface LearnsetAddition {
  decision: number
  moves: { move: string; level: number }[]
}

/** An Ability the engine gives a species and the game data leaves out, by the species' id. */
export interface AbilityLeftOut {
  decision: number
  ability: string
}

/** The source the engine writes for a move learnt by level in Generation 9 (`9L35`). */
const byLevel = (level: number): string => `9L${level}`

/** A species' learnset, as the engine records it, with the moves the owner added by level. */
export function withAdditions(learnset: Readonly<Record<string, readonly string[]>>, addition: LearnsetAddition | undefined): Record<string, string[]> {
  const merged: Record<string, string[]> = Object.fromEntries(Object.entries(learnset).map(([move, sources]) => [move, [...sources]]))
  for (const { move, level } of addition?.moves ?? []) merged[move] = [...(merged[move] ?? []), byLevel(level)]
  return merged
}

/**
 * Why a learnset addition cannot stand: it names a Pokémon not in the game
 * data or a move the engine lacks, or the engine already teaches that move by
 * level, so that the ruling is no longer needed.
 */
export function additionProblems(
  additions: Readonly<Record<string, LearnsetAddition>>,
  playable: ReadonlySet<string>,
  learnsetOf: (species: string) => Readonly<Record<string, readonly string[]>>,
  moveExists: (move: string) => boolean,
): string[] {
  return Object.entries(additions).flatMap(([species, addition]) => {
    if (!playable.has(species)) return [`The ruling adding moves to "${species}" answers no Pokémon of the game data`]
    return addition.moves.flatMap(({ move, level }) => {
      if (!moveExists(move)) return [`The ruling adding "${move}" to ${species} names a move the engine does not have`]
      if (!Number.isInteger(level) || level < 1 || level > 100) return [`The ruling adding "${move}" to ${species} names no level from 1 to 100`]
      const sources = learnsetOf(species)[move] ?? []
      return sources.some((source) => /^9L\d+$/.test(source)) ? [`The ruling adding "${move}" to ${species} is not needed: the engine teaches it by level`] : []
    })
  })
}

/** A species' Abilities, as the engine gives them in order, without the one the owner left out. */
export function abilitiesKept(species: string, abilities: readonly string[], leftOut: Readonly<Record<string, AbilityLeftOut>>): string[] {
  const out = leftOut[species]?.ability
  return abilities.filter((ability) => ability !== out)
}

/** Why an Ability left out cannot stand: it names a Pokémon not in the game data, or an Ability that Pokémon does not have. */
export function leftOutProblems(leftOut: Readonly<Record<string, AbilityLeftOut>>, abilitiesOf: (species: string) => readonly string[] | undefined): string[] {
  return Object.entries(leftOut).flatMap(([species, { ability }]) => {
    const abilities = abilitiesOf(species)
    if (!abilities) return [`The ruling leaving an Ability out of "${species}" answers no Pokémon of the game data`]
    return abilities.includes(ability) ? [] : [`The ruling leaving "${ability}" out of ${species} is not needed: the engine does not give it that Ability`]
  })
}
