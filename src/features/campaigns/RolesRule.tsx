import type { DataPack } from '../../data/types'
import { ROLES, ROLE_IDS, type RoleId, type RoleMove, rolePackItems } from '../../game-rules/roles'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { OptionButton, RoleBadge, Slot } from '../../ui'
import { rolesWith } from './rules-draft'

export interface RolesRuleProps {
  pack: DataPack
  /** The roles on. */
  roles: readonly RoleId[]
  onChange: (roles: RoleId[]) => void
  language: Language
  messages: Messages
}

/**
 * The roles a campaign has on (decision 310): each with its two moves and
 * its pack. A tap turns one on or off; all can be turned on or off at once.
 */
export function RolesRule({ pack, roles, onChange, language, messages }: RolesRuleProps) {
  const text = messages.campaigns
  /** A role's move by name; one that follows the first type says so, physical or special as its moves are. */
  const moveName = (move: RoleMove): string => {
    if (typeof move === 'string') return pack.moves[move]?.name[language] ?? move
    return pack.moves[move.byFirstType.Normal]?.category === 'Special' ? text.typedMove.special : text.typedMove.physical
  }
  const itemName = (item: string): string => pack.items[item]?.name[language] ?? item

  return (
    <div className="dn-stack">
      <p className="dn-note">{text.rolesHint}</p>
      <div className="dn-row">
        <OptionButton disabled={roles.length === ROLE_IDS.length} onClick={() => onChange([...ROLE_IDS])}>
          {text.rolesAll}
        </OptionButton>
        <OptionButton disabled={roles.length === 0} onClick={() => onChange([])}>
          {text.rolesNone}
        </OptionButton>
      </div>
      {ROLE_IDS.map((id) => {
        const role = ROLES[id]
        const on = roles.includes(id)
        return (
          <Slot key={id} selected={on} state={on ? 'ok' : 'normal'} onClick={() => onChange(rolesWith(roles, id, !on))}>
            <RoleBadge role={id} />
            <span className="dn-slot__text">
              <span className="dn-slot__line">
                <span className="dn-slot__main dn-text-shadow">{messages.roles[id].name}</span>
                <span className="dn-slot__side">{on ? text.roleOn : text.roleOff}</span>
              </span>
              <span className="dn-note">{role.moves.map(moveName).join(' · ')}</span>
              <span className="dn-note">{rolePackItems(role).map((stack) => `${itemName(stack.item)} ×${stack.quantity}`).join(' · ')}</span>
            </span>
          </Slot>
        )
      })}
    </div>
  )
}
