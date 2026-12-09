/**
 * Checks a campaign's rules against the game data: everything a schema
 * cannot know. Each check returns the list of what is wrong, so that the
 * rules editor can say what to fix and a link from elsewhere can be refused
 * with a reason.
 */
import type { DataPack } from '../data/types.ts'
import type { ClassId } from '../game-rules/classes.ts'
import type { CampaignRules } from '../shared/schema/rules.ts'
import { repeated } from './repeated.ts'

export type RulesProblem =
  | { kind: 'unknown-species'; species: string }
  | { kind: 'repeated-species'; species: string }
  | { kind: 'repeated-class'; class: ClassId }
  /** Among the objects the campaign gives everyone (decision 578). */
  | { kind: 'unknown-item'; item: string }
  | { kind: 'repeated-item'; item: string }

/** Only the parts of the rules that name game data are looked at: rules still being set can be checked too. */
export function checkRules(rules: Pick<CampaignRules, 'species' | 'classes' | 'items'>, pack: DataPack): RulesProblem[] {
  const problems: RulesProblem[] = []
  for (const species of new Set(rules.species)) {
    if (!(species in pack.species)) problems.push({ kind: 'unknown-species', species })
  }
  for (const species of repeated(rules.species)) problems.push({ kind: 'repeated-species', species })
  for (const id of repeated(rules.classes)) problems.push({ kind: 'repeated-class', class: id })

  const items = rules.items.map((stack) => stack.item)
  for (const item of new Set(items)) {
    if (!(item in pack.items)) problems.push({ kind: 'unknown-item', item })
  }
  for (const item of repeated(items)) problems.push({ kind: 'repeated-item', item })
  return problems
}

/** True when the versions of a rules history run 1, 2, 3… with nothing missing: the last one is in force. */
export function isRulesHistoryInOrder(history: readonly CampaignRules[]): boolean {
  return history.every((rules, index) => rules.version === index + 1)
}
