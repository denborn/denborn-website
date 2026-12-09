import type { CSSProperties, ReactNode } from 'react'
import type { DataPack } from '../../data/types'
import { MAJOR_STATUSES } from '../../game-rules/bag-effects'
import { STAT_IDS } from '../../game-rules/stats'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { HudBox, ItemIconImage, OptionButton, StatusBadge, type StatusId, TypeLabel } from '../../ui'
import { type Fighter, hpShown } from './fighters'
import { statusWords } from './status-words'

export interface FighterSheetProps {
  pack: DataPack
  fighter: Fighter
  language: Language
  messages: Messages
  onBack: () => void
  /** What else can be done from the sheet, beside the way back. */
  children?: ReactNode
}

const signed = (stages: number): string => (stages > 0 ? `+${stages}` : `${stages}`)
/** The status a Pokémon has, by the engine's word for it; none for no status, or for a word that is no status. */
export const statusOf = (status: string): StatusId | undefined => MAJOR_STATUSES.find((known) => known === status)

/**
 * A Pokémon's sheet during a fight, on the touch screen (decision 88): its
 * box with its HP in numbers, its types, its stats with the stages they
 * carry, its Ability, what it holds and its moves with their PP. Players see
 * all of it of an enemy too (decision 17). A sheet tells the truth: of a
 * Pokémon that passes for another, it shows the one behind (decision 384).
 */
export function FighterSheet({ pack, fighter, language, messages, onBack, children }: FighterSheetProps) {
  const battle = messages.battle
  const text = battle.choosing
  const { now } = fighter
  const { name, species, gender } = fighter.behind ?? fighter
  const item = now.item ? pack.items[now.item] : undefined
  const status = statusOf(now.status)
  return (
    <div className="dn-card">
      <div className="dn-card__head">
        <HudBox
          side="player"
          name={name}
          level={fighter.level}
          gender={gender}
          hp={hpShown(now)}
          maxHp={now.maxHp}
          text={battle}
          showNumbers
          {...(fighter.changed ? { changed: battle.field.changed } : {})}
          {...(fighter.state === 'downed' ? { agony: { stacks: now.stacks, text: battle.agony, label: battle.agonyLabel(now.stacks, 3) } } : {})}
        >
          {status && <StatusBadge status={status} text={statusWords(status, messages, language).badge} label={statusWords(status, messages, language).name} />}
        </HudBox>
        <span className="dn-card__types">
          {(species?.types ?? []).map((type) => (
            <TypeLabel key={type} type={type} text={pack.types[type.toLowerCase()]?.name[language] ?? type} />
          ))}
        </span>
      </div>
      <dl className="dn-card__stats">
        {STAT_IDS.filter((stat) => stat !== 'hp').map((stat) => (
          <div key={stat}>
            <dt>{pack.statNames[stat][language]}</dt>
            <dd>
              {fighter.stats?.[stat] ?? text.nothing}
              {now.boosts[stat] !== undefined && <span className="dn-card__stage"> {signed(now.boosts[stat])}</span>}
            </dd>
          </div>
        ))}
        <div className="dn-card__wide">
          <dt>{battle.field.ability}</dt>
          <dd>{pack.abilities[now.ability]?.name[language] ?? text.nothing}</dd>
        </div>
        <div className="dn-card__wide">
          <dt>{battle.field.item}</dt>
          <dd>
            {item ? (
              <>
                <ItemIconImage icon={item.icon} scale={0.5} /> {item.name[language]}
              </>
            ) : (
              text.nothing
            )}
          </dd>
        </div>
      </dl>
      <ul className="dn-card__moves">
        {now.moves.map((slot) => {
          const move = pack.moves[slot.id]
          const type = (move?.type ?? 'Normal').toLowerCase()
          const style = { '--dn-type-fill': `var(--dn-type-${type})`, '--dn-type-shade': `var(--dn-type-${type}-shade)` } as CSSProperties
          return (
            <li key={slot.id} style={style}>
              <span>{move?.name[language] ?? slot.id}</span>
              <span>{text.sheetPp(slot.pp, slot.maxPp)}</span>
            </li>
          )
        })}
      </ul>
      <span className="dn-card__back">
        {children}
        <OptionButton data-sound="back" onClick={onBack}>{battle.back}</OptionButton>
      </span>
    </div>
  )
}
