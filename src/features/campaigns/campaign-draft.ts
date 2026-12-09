/**
 * A campaign as the game master is setting it (decisions 576 to 578): its
 * name and its look, how its playable Pokémon are chosen, what its characters
 * start with; what must still be set before it can be saved, and the
 * campaign a save makes. Pure: the screens only show it and send changes.
 * Everything but the name has a default, so that a name is all a new
 * campaign needs.
 *
 * A save is the unit of change. One that changes any rule adds a version to
 * the campaign's history (kickoff prompt: "Changing any rule creates a new
 * rules version"); one that changes the name, the look, or the way to the
 * same Pokémon does not, since none of them is a rule.
 */
import type { DataPack } from '../../data/types.ts'
import { type RulesProblem, checkRules } from '../../domain/rules-check.ts'
import { NO_FILTERS, speciesChoiceFor, speciesChosen, tidyChoice } from '../../domain/species-choice.ts'
import type { MoveAccess } from '../../game-rules/eligibility.ts'
import { ROLE_IDS, type RoleId } from '../../game-rules/roles.ts'
import { CAMPAIGN_KIND, CAMPAIGN_SCHEMA_VERSION, type CampaignDocument, campaignDocument } from '../../shared/schema/campaign.ts'
import type { ItemStack } from '../../shared/schema/common.ts'
import { type CampaignLook, DEFAULT_LOOK } from '../../shared/schema/look.ts'
import type { CampaignRules } from '../../shared/schema/rules.ts'
import type { SpeciesChoice } from '../../shared/schema/species-choice.ts'
import { sameValue } from '../../shared/same-value.ts'

/** What the starting level and money are until the game master sets them (decisions 114 and 316). */
export const STARTING_LEVEL_SHOWN = 5
export const STARTING_MONEY_SHOWN = 300

export interface CampaignDraft {
  /** The campaign's name, as typed. */
  name: string
  look: CampaignLook
  /** How the playable Pokémon are chosen: the filters, and a handpick among what they leave. */
  species: SpeciesChoice
  startingLevel: number
  startingMoney: number
  natures: CampaignRules['natures']
  moveAccess: MoveAccess
  /** The roles on, in their own order. */
  roles: readonly RoleId[]
  /** The objects every character receives, with the pack of its role. */
  items: readonly ItemStack[]
  /** Whether forms change freely in a session, or on the game master's offer (decision 389). */
  forms: CampaignRules['forms']
}

/** The roles with one turned on or off, in their own order whatever the order of the taps. */
export function rolesWith(roles: readonly RoleId[], role: RoleId, on: boolean): RoleId[] {
  return ROLE_IDS.filter((id) => (id === role ? on : roles.includes(id)))
}

/**
 * A campaign not yet set (decision 576): every Pokémon, each player choosing a nature, level-up moves only, forms
 * changing freely, every role on (decision 310), no object, and its name to give.
 */
export const NEW_CAMPAIGN: CampaignDraft = {
  name: '',
  look: DEFAULT_LOOK,
  species: { filters: NO_FILTERS },
  startingLevel: STARTING_LEVEL_SHOWN,
  startingMoney: STARTING_MONEY_SHOWN,
  natures: 'chosen',
  moveAccess: 'level-up',
  roles: ROLE_IDS,
  items: [],
  forms: 'free',
}

/** A campaign as it is kept, ready to be changed: its rules in force, with the way their Pokémon were chosen. */
export function draftOf(campaign: CampaignDocument, pack: DataPack): CampaignDraft {
  const rules = campaign.rulesHistory.at(-1)
  if (!rules) throw new Error('A campaign always has rules')
  return {
    name: campaign.name,
    look: campaign.look,
    species: speciesChoiceFor(rules.species, campaign.speciesChoice, pack),
    startingLevel: rules.startingLevel,
    startingMoney: rules.startingMoney,
    natures: rules.natures,
    moveAccess: rules.moveAccess,
    roles: rules.roles,
    items: rules.items,
    forms: rules.forms,
  }
}

/** What must still be set before the campaign can be saved: its name, and a way to at least one Pokémon. */
export type Gap = 'name' | 'species'

export interface DraftState {
  gaps: Gap[]
  /** What the rules name that the game data does not have, or name twice. */
  problems: RulesProblem[]
}

export function stateOf(draft: CampaignDraft, pack: DataPack): DraftState {
  const species = speciesChosen(draft.species, pack)
  const gaps: Gap[] = []
  if (draft.name.trim() === '') gaps.push('name')
  if (species.length === 0) gaps.push('species')
  return { gaps, problems: checkRules({ species, roles: [...draft.roles], items: [...draft.items] }, pack) }
}

/** The rules a draft makes, without their version; nothing while something is still to set. */
function rulesOf(draft: CampaignDraft, pack: DataPack): Omit<CampaignRules, 'version'> | undefined {
  const { gaps, problems } = stateOf(draft, pack)
  if (gaps.length > 0 || problems.length > 0) return undefined
  return {
    species: speciesChosen(draft.species, pack),
    startingLevel: draft.startingLevel,
    startingMoney: draft.startingMoney,
    natures: draft.natures,
    moveAccess: draft.moveAccess,
    roles: ROLE_IDS.filter((role) => draft.roles.includes(role)),
    items: draft.items.map((stack) => ({ ...stack })),
    forms: draft.forms,
  }
}

/** A draft as it is compared and kept: its name without the spaces round it, its choice of Pokémon tidied. */
function settled(draft: CampaignDraft, pack: DataPack): CampaignDraft {
  return { ...draft, name: draft.name.trim(), species: tidyChoice(draft.species, pack) }
}

/** Whether the draft holds changes a save would keep: against the campaign as kept, or against a campaign not yet set. */
export function hasChanges(draft: CampaignDraft, before: CampaignDocument | undefined, pack: DataPack): boolean {
  return !sameValue(settled(draft, pack), settled(before ? draftOf(before, pack) : NEW_CAMPAIGN, pack))
}

/** Whether a save would add a version to the campaign's rules: one of them changed. Not so while the draft cannot be saved. */
export function addsVersion(draft: CampaignDraft, before: CampaignDocument, pack: DataPack): boolean {
  const rules = rulesOf(draft, pack)
  // The rules in force, read the way the draft's are: what differs is then a change of rules and nothing else.
  return rules !== undefined && !sameValue(rulesOf(draftOf(before, pack), pack), rules)
}

/**
 * The campaign as a save leaves it: a new one with its first rules, or the
 * one given with its name, its look and its choice of Pokémon as they are
 * now and, when a rule changed, one more version in its history. The very
 * campaign given when nothing changed. Nothing while the draft cannot be
 * saved.
 */
export function campaignFrom(draft: CampaignDraft, before: CampaignDocument | undefined, pack: DataPack, newId: () => string): CampaignDocument | undefined {
  const rules = rulesOf(draft, pack)
  if (!rules) return undefined
  const { name, look, species: speciesChoice } = settled(draft, pack)
  if (!before) {
    return campaignDocument.parse({
      kind: CAMPAIGN_KIND,
      schemaVersion: CAMPAIGN_SCHEMA_VERSION,
      id: newId(),
      revision: 0,
      dataPackVersion: pack.version,
      name,
      look,
      speciesChoice,
      rulesHistory: [{ version: 1, ...rules }],
    })
  }
  if (!hasChanges(draft, before, pack)) return before
  // A document of ours about to be kept: a shape the schema refuses here is a fault of this code, not of the user.
  return campaignDocument.parse({
    ...before,
    revision: before.revision + 1,
    dataPackVersion: pack.version,
    name,
    look,
    speciesChoice,
    rulesHistory: addsVersion(draft, before, pack) ? [...before.rulesHistory, { version: (before.rulesHistory.at(-1)?.version ?? 0) + 1, ...rules }] : before.rulesHistory,
  })
}
