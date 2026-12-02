/**
 * What changed in a party between two tellings of it, as far as the den
 * shows it (decision 366). Pure.
 */
import type { Party } from '../../shared/protocol/session.ts'

/** A member that evolved: who, and the species before and after. */
export interface Evolved {
  id: string
  from: string
  to: string
}

/** The members whose species is no longer the one they had: they evolved. Nobody, before a first telling. */
export function evolvedBetween(before: Party | undefined, now: Party): Evolved[] {
  if (!before) return []
  return now.members.flatMap(({ character }): Evolved[] => {
    const was = before.members.find((member) => member.character.id === character.id)?.character
    return was && was.species !== character.species ? [{ id: character.id, from: was.species, to: character.species }] : []
  })
}
