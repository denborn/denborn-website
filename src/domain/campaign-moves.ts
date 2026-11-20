/**
 * The moves a campaign opens to every Pokémon whatever its learnset: the
 * common moves, those of the game master's move groups (decision 315), and
 * those of the roles that are on (decision 310). Creation, a rest and the
 * check of a character or an enemy all read them here.
 */
import type { DataPack, SpeciesData } from '../data/types.ts'
import { ROLES, roleMoves, roleMovesForAll } from '../game-rules/roles.ts'
import type { CampaignRules } from '../shared/schema/rules.ts'

type BankRules = Pick<CampaignRules, 'commonMoves' | 'moveGroups' | 'roles'>

/** The first types a role's typed move follows for a species: its own, then its earlier stages' the game data has (decision 314). */
export function firstTypesOf(species: SpeciesData, pack: DataPack): string[] {
  const stages = [species, ...species.earlierStages.flatMap((id) => pack.species[id] ?? [])]
  return [...new Set(stages.flatMap((stage) => stage.types[0] ?? []))]
}

/** The campaign's moves this species may choose besides its learnset, each once. */
export function campaignMovesFor(rules: BankRules, species: SpeciesData, pack: DataPack): string[] {
  const firstTypes = firstTypesOf(species, pack)
  return [...new Set([...rules.commonMoves, ...rules.moveGroups.flatMap((group) => group.moves), ...rules.roles.flatMap((role) => roleMoves(ROLES[role], firstTypes))])]
}

/** The campaign's moves every Pokémon may choose, whatever its type, each once. */
export function movesEveryoneHas(rules: BankRules): string[] {
  return [...new Set([...rules.commonMoves, ...rules.moveGroups.flatMap((group) => group.moves), ...rules.roles.flatMap((role) => roleMovesForAll(ROLES[role]))])]
}
