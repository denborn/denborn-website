/**
 * Every move a Pokémon may choose: what its species learns under the
 * campaign's ruling, what its class opens to it whatever its learnset
 * (decisions 610 and 618), what a change of form taught it and what its
 * Sketch copied. Creation, a rest and the check of a character or an enemy
 * all read them here. A campaign opens no move of its own since the roles
 * went (decision 610): an enemy, which has no class, has its species' moves
 * alone (decision 624).
 */
import type { SpeciesData } from '../data/types.ts'
import { CLASSES, type ClassId } from '../game-rules/classes.ts'
import { eligibleMoves } from '../game-rules/eligibility.ts'
import type { CampaignRules } from '../shared/schema/rules.ts'

/** The move that copies another for good (decision 386). */
const SKETCH = 'sketch'

/** What a Pokémon has of its own that opens moves to it: a character's class, and what its Sketch copied. */
export interface OwnMoves {
  class?: ClassId | undefined
  sketched?: readonly string[] | undefined
}

/** The moves a class opens to its characters, whatever the campaign has on since (decision 626: a class is kept). None without a class. */
export function classMoves(id: ClassId | undefined): readonly string[] {
  return id === undefined ? [] : CLASSES[id].opens
}

/**
 * Every move a Pokémon of a species may choose at a level, each once: what the species learns by then under the
 * campaign's ruling, what its class opens, what the change into its form taught (decision 434), and what its own
 * Sketch copied (decision 386). A copy counts only for a Pokémon that may have Sketch itself: that it ever sketched a move
 * is its sheet's word alone, which is not taken from one that never could.
 */
export function movesOpenFor(species: Pick<SpeciesData, 'learnset'> & { taught?: readonly string[] | undefined }, level: number, rules: Pick<CampaignRules, 'moveAccess'>, own: OwnMoves = {}): string[] {
  const learnt = eligibleMoves(species.learnset, level, rules.moveAccess, classMoves(own.class))
  const open = [...new Set([...learnt, ...(species.taught ?? [])])]
  return open.includes(SKETCH) ? [...new Set([...open, ...(own.sketched ?? [])])] : open
}
