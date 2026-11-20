import type { DataPack } from '../../data/types'
import type { RoleId } from '../../game-rules/roles'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { RoleBadge, TypeLabel } from '../../ui'
import { DexKey, DexLamp } from '../../ui/dex'
import { type About, FilterWheel } from './FilterWheel'
import { type CreationContext, type CreationDraft, MOVES_MAX, rolePick } from './draft'

export interface RolePickerProps {
  pack: DataPack
  language: Language
  messages: Messages
  context: CreationContext
  draft: CreationDraft
  still: boolean
  /** Puts the role's moves in place. */
  onPick: (role: RoleId) => void
}

/**
 * The roles of the campaign (decision 310), chosen as every thing of
 * creation is (decision 308): on a wheel, what the one in the middle is for
 * under it, with its two moves for this Pokémon. OK puts them in the first
 * places free, as it puts a move in its place; a lit lamp says a role's moves
 * are in place already.
 */
export function RolePicker({ pack, language, messages, context, draft, still, onPick }: RolePickerProps) {
  const words = messages.creation.dex.roles
  const options = context.rules.roles.map((role) => ({ id: role, name: messages.roles[role].name }))
  const roleOf = (id: string): RoleId | undefined => context.rules.roles.find((role) => role === id)
  const inPlace = (id: string): boolean => {
    const role = roleOf(id)
    if (role === undefined) return false
    const { moves, missing } = rolePick(draft, role, context)
    return moves.length > 0 && missing.length === 0
  }
  const canPick = (id: string | undefined): boolean => {
    const role = id === undefined ? undefined : roleOf(id)
    if (role === undefined) return false
    const { missing, fits } = rolePick(draft, role, context)
    return missing.length > 0 && fits
  }

  const about = (id: string): About | undefined => {
    const role = roleOf(id)
    if (role === undefined) return undefined
    const { moves, missing } = rolePick(draft, role, context)
    // The places to free before its moves fit.
    const over = draft.moves.length + missing.length - MOVES_MAX
    // Why OK does nothing, on a line of its own: the two moves take the width of a phone's.
    const why = missing.length === 0 ? words.inPlace : over > 0 ? words.noRoom(over) : undefined
    const lead = (
      <>
        <p className="dn-dex-move-about__facts dn-dex-move-about__facts--full">
          {moves.map((id) => {
            const move = pack.moves[id]
            return (
              <span key={id} className="dn-dex-role-move">
                {move && <TypeLabel type={move.type} text={pack.types[move.type.toLowerCase()]?.name[language] ?? move.type} />}
                <span>{move?.name[language] ?? id}</span>
              </span>
            )
          })}
        </p>
        {why && <p className="dn-dex-role-why">{why}</p>}
      </>
    )
    // Its moves are in the lead; its text is the kind of Pokémon it makes (decision 320).
    return { lead, text: messages.roles[role].about }
  }

  return (
    <FilterWheel
      label={words.list}
      none={messages.creation.items.nothing}
      options={options}
      start={undefined}
      isKept={inPlace}
      about={about}
      still={still}
      onPress={(id) => {
        const role = roleOf(id)
        if (role !== undefined && canPick(id)) onPick(role)
      }}
      row={(option, lit) => (
        <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
          <DexLamp on={inPlace(option.id)} />
          <RoleBadge role={option.id} />
          <span className="dn-dex-bar__name">{option.name}</span>
        </span>
      )}
      keys={(id) => (
        <DexKey
          shape="go"
          disabled={!canPick(id)}
          onClick={() => {
            const role = id === undefined ? undefined : roleOf(id)
            if (role !== undefined && canPick(id)) onPick(role)
          }}
        >
          {messages.creation.dex.ok}
        </DexKey>
      )}
    />
  )
}
