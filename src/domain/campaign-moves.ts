/**
 * The moves a campaign opens to every Pokémon whatever its learnset: the
 * common moves, those of the game master's move groups (decision 315), and
 * those of the roles that are on (decision 310); and, with them, every move
 * a Pokémon may choose. Creation, a rest and the check of a character or an
 * enemy all read them here.
 */
import type { DataPack, SpeciesData } from '../data/types.ts'
import { eligibleMoves } from '../game-rules/eligibility.ts'
import { ROLES, roleMoves, roleMovesForAll } from '../game-rules/roles.ts'
import type { CampaignRules } from '../shared/schema/rules.ts'
import { speciesEntry } from './species-entry.ts'

type BankRules = Pick<CampaignRules, 'commonMoves' | 'moveGroups' | 'roles'>

/** The move that copies another for good (decision 386). */
const SKETCH = 'sketch'

/** The first types a role's typed move follows for a species: its own, then its earlier stages' the game data has (decision 314). */
export function firstTypesOf(species: SpeciesData, pack: DataPack): string[] {
  // An earlier stage may be a form (Alolan Vulpix before Alolan Ninetales): its types are its own.
  const stages = [species, ...species.earlierStages.flatMap((id) => speciesEntry(pack, id) ?? pack.forms[id] ?? [])]
  return [...new Set(stages.flatMap((stage) => stage.types[0] ?? []))]
}

/** The campaign's moves this species may choose besides its learnset, each once. */
export function campaignMovesFor(rules: BankRules, species: SpeciesData, pack: DataPack): string[] {
  const firstTypes = firstTypesOf(species, pack)
  return [...new Set([...rules.commonMoves, ...rules.moveGroups.flatMap((group) => group.moves), ...rules.roles.flatMap((role) => roleMoves(ROLES[role], firstTypes))])]
}

/**
 * Every move a Pokémon of a species may choose at a level, each once: what the species learns by then under the
 * campaign's ruling, the campaign's own moves, what the change into its form taught (decision 434), and what its own
 * Sketch copied (decision 386). A copy counts only for a Pokémon that may have Sketch itself: that it ever sketched a move
 * is its sheet's word alone, which is not taken from one that never could.
 */
export function movesOpenFor(
  species: SpeciesData & { taught?: readonly string[] | undefined },
  level: number,
  rules: BankRules & Pick<CampaignRules, 'moveAccess'>,
  pack: DataPack,
  sketched: readonly string[] = [],
): string[] {
  const learnt = eligibleMoves(species.learnset, level, rules.moveAccess, campaignMovesFor(rules, species, pack))
  const open = [...new Set([...learnt, ...(species.taught ?? [])])]
  return open.includes(SKETCH) ? [...new Set([...open, ...sketched])] : open
}

/** The campaign's moves every Pokémon may choose, whatever its type, each once. */
export function movesEveryoneHas(rules: BankRules): string[] {
  return [...new Set([...rules.commonMoves, ...rules.moveGroups.flatMap((group) => group.moves), ...rules.roles.flatMap((role) => roleMovesForAll(ROLES[role]))])]
}
