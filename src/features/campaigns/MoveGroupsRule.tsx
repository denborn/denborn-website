import { useState } from 'react'
import type { DataPack } from '../../data/types'
import type { RulesProblem } from '../../domain/rules-check'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import type { MoveGroup } from '../../shared/schema/rules'
import { OptionButton, Slot, TextField } from '../../ui'
import { MovesEditor } from './MovesEditor'

export interface MoveGroupsRuleProps {
  pack: DataPack
  groups: readonly MoveGroup[]
  /** What is wrong with the rules as they stand: a group without a name or a move, two groups with one name. */
  problems: readonly RulesProblem[]
  onChange: (groups: MoveGroup[]) => void
  language: Language
  messages: Messages
}

/** The saved format's limits: a name's length, the groups of a campaign. */
const NAME_MAX = 40
const GROUPS_MAX = 50

const isOf = (problem: RulesProblem, group: number): boolean => 'group' in problem && problem.group === group

/** The move groups of a campaign (decision 315): common moves under a name. Their list, and one of them open to be filled, as item packs are. */
export function MoveGroupsRule({ pack, groups, problems, onChange, language, messages }: MoveGroupsRuleProps) {
  const text = messages.campaigns
  const [open, setOpen] = useState<number>()
  const current = open === undefined ? undefined : groups[open]
  const change = (index: number, changed: MoveGroup): void => onChange(groups.map((group, at) => (at === index ? changed : group)))

  if (open === undefined || !current) {
    return (
      <div className="dn-stack">
        <p className="dn-note">{text.groupsHint}</p>
        {groups.map((group, index) => (
          <Slot key={index} state={problems.some((problem) => isOf(problem, index)) ? 'down' : 'normal'} onClick={() => setOpen(index)}>
            <span className="dn-slot__text">
              <span className="dn-text-shadow">{group.name.trim() || text.toChoose}</span>
              <span className="dn-note">{text.group(group.moves.length)}</span>
            </span>
          </Slot>
        ))}
        <div className="dn-row">
          <OptionButton
            primary
            disabled={groups.length >= GROUPS_MAX}
            onClick={() => {
              onChange([...groups, { name: '', moves: [] }])
              setOpen(groups.length)
            }}
          >
            {text.addGroup}
          </OptionButton>
        </div>
      </div>
    )
  }

  const nameProblem = problems.find((problem) => isOf(problem, open) && (problem.kind === 'blank-group-name' || problem.kind === 'repeated-group-name'))
  const empty = problems.some((problem) => isOf(problem, open) && problem.kind === 'empty-group')
  return (
    <div className="dn-stack">
      <TextField
        label={text.groupName}
        value={current.name}
        onChange={(name) => change(open, { ...current, name })}
        maxLength={NAME_MAX}
        autoComplete="off"
        invalid={nameProblem !== undefined}
        {...(nameProblem ? { hint: text.groupProblem[nameProblem.kind === 'blank-group-name' ? 'blank' : 'repeated'] } : {})}
      />
      {empty && <p className="dn-note dn-note--error">{text.groupProblem.empty}</p>}
      <MovesEditor pack={pack} chosen={current.moves} onChange={(moves) => change(open, { ...current, moves })} count={text.groupChosen} language={language} messages={messages} />
      <div className="dn-row">
        <OptionButton data-sound="back" onClick={() => setOpen(undefined)}>{text.backToGroups}</OptionButton>
        <OptionButton
          onClick={() => {
            onChange(groups.filter((_, at) => at !== open))
            setOpen(undefined)
          }}
        >
          {text.removeGroup}
        </OptionButton>
      </div>
    </div>
  )
}
