/**
 * What changed in a party between two tellings of it, as far as the den
 * shows it (decision 366). Pure.
 */
import type { PokemonHolder } from '../../domain/pokemon-now.ts'
import type { Party } from '../../shared/protocol/session.ts'

/** A member that evolved: who, the Pokémon it was (in its gender and form, as it is drawn), and the species it became. */
export interface Evolved {
  id: string
  from: PokemonHolder
  to: string
}

/** The members whose species is no longer the one they had: they evolved. Nobody, before a first telling. */
export function evolvedBetween(before: Party | undefined, now: Party): Evolved[] {
  if (!before) return []
  return now.members.flatMap(({ character }): Evolved[] => {
    const was = before.members.find((member) => member.character.id === character.id)?.character
    return was && was.species !== character.species ? [{ id: character.id, from: { species: was.species, gender: was.gender, form: was.form }, to: character.species }] : []
  })
}

/** The members whose form is no longer the one they had, their species the same: they changed form (decisions 375 and 389). Nobody, before a first telling. */
export function formChangedBetween(before: Party | undefined, now: Party): Evolved[] {
  if (!before) return []
  return now.members.flatMap(({ character }): Evolved[] => {
    const was = before.members.find((member) => member.character.id === character.id)?.character
    return was && was.species === character.species && was.form !== character.form ? [{ id: character.id, from: { species: was.species, gender: was.gender, form: was.form }, to: character.species }] : []
  })
}
