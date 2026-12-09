/**
 * The questions a round may ask in its middle (a Lifekeeper's Sacrifice, decision 632): what a round keeps of them
 * while it is played, on the fight itself. Nothing of it is on a fight between two rounds, nor in one where no
 * Pokémon has Sacrifice.
 */
import type { Battle, Pokemon } from '@pkmn/sim'
import type { SacrificeAnswer, SacrificeAsk } from '../../contract'
import { stateOf } from '../state'

/** What a round keeps of its questions while it is played, on the fight itself; nothing between two rounds. */
export interface Asked {
  /** The answers given, in the order their questions come, and how many have been used. */
  answers: readonly SacrificeAnswer[]
  used: number
  /** Where the round's lines begin in the fight's log. */
  logStart: number
  /** Those that fell and have not been looked at yet: an ally's fall is looked at once the action that felled it is over. */
  fallen: { id: string; cause: SacrificeAsk['cause'] }[]
}

export const askedOf = (battle: Battle): Asked | undefined => (battle.formatData as { denbornAsked?: Asked }).denbornAsked

/** Whether a fight has a Pokémon with Sacrifice: only then does a round keep anything of it. */
export function hasSacrifice(battle: Battle): boolean {
  return battle.getAllPokemon().some((pokemon) => stateOf(pokemon).features?.has.includes('sacrifice'))
}

/** A round begins that may ask: the answers it is played with. */
export function openQuestions(battle: Battle, answers: readonly SacrificeAnswer[], logStart: number): void {
  ;(battle.formatData as { denbornAsked?: Asked }).denbornAsked = { answers, used: 0, logStart, fallen: [] }
}

/** The round is over, or given up: nothing of its questions stays on the fight. Says whether every answer was used. */
export function closeQuestions(battle: Battle): boolean {
  const asked = askedOf(battle)
  delete (battle.formatData as { denbornAsked?: Asked }).denbornAsked
  return !asked || asked.used === asked.answers.length
}

/** A Pokémon fell: it dropped to 0 HP, or died of its Agony. */
export function noteFallen(battle: Battle, pokemon: Pokemon, cause: SacrificeAsk['cause']): void {
  askedOf(battle)?.fallen.push({ id: stateOf(pokemon).id, cause })
}

/** The round stops on a question nobody has answered yet. */
export class SacrificeQuestion extends Error {
  readonly ask: SacrificeAsk
  constructor(ask: SacrificeAsk) {
    super(`${ask.holder} is asked whether it sacrifices for ${ask.ally}`)
    this.ask = ask
  }
}
