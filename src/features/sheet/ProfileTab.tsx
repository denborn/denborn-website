import { abilityNow, pokemonNow } from '../../domain/pokemon-now'
import { ExpBar, ScrollingBlock, ScrollingText } from '../../ui'
import { type SheetView, dayText, playTime } from './shown'

/**
 * Who it is beyond the top screen (the sheet's second tab): its Ability and
 * what it does, its campaign and the version of the rules it follows, the
 * day it was created and its time in sessions, its EXP against the next
 * level, and the points still waiting to be placed.
 */
export function ProfileTab({ pack, character, numbers, language, messages, still }: SheetView & { still: boolean }) {
  const text = messages.sheet
  const species = pokemonNow(pack, character)
  // What it has now: its own, at its place in a form an item or a move gives (decision 431).
  const ability = pack.abilities[abilityNow(pack, character)]
  const hidden = species?.hiddenAbility === character.ability
  const { attributes, tv } = numbers.unplaced
  const progress = Math.round(numbers.exp.progress * 100)
  return (
    <div className="dn-sheet-profile">
      <p className="dn-sheet-row">
        <span className="dn-sheet-row__name">{text.ability}</span>
        <span className="dn-sheet-row__value dn-sheet-ability">
          {hidden && <span className="dn-dex-hidden-mark" role="img" aria-label={text.hiddenAbility} />}
          <ScrollingText text={ability?.name[language] ?? character.ability} still={still} />
        </span>
      </p>
      <ScrollingBlock className="dn-sheet-profile__text" text={ability?.description[language] ?? ''} still={still} />
      <dl className="dn-sheet-rows">
        <div className="dn-sheet-row">
          <dt className="dn-sheet-row__name">{text.campaign}</dt>
          <dd className="dn-sheet-row__value">
            <ScrollingText text={`${character.campaign.name} · ${text.rulesVersion(character.campaign.rulesVersion)}`} still={still} />
          </dd>
        </div>
        {/* Its play record (decision 328); a character made before it was recorded says so. */}
        <div className="dn-sheet-row">
          <dt className="dn-sheet-row__name">{text.createdOn}</dt>
          <dd className="dn-sheet-row__value">{character.createdOn === undefined ? text.notRecorded : dayText(character.createdOn, language)}</dd>
        </div>
        <div className="dn-sheet-row">
          <dt className="dn-sheet-row__name">{text.sessionTime}</dt>
          <dd className="dn-sheet-row__value">{character.sessionSeconds === undefined ? text.notRecorded : playTime(character.sessionSeconds)}</dd>
        </div>
        <div className="dn-sheet-row dn-sheet-row--exp">
          <dt className="dn-sheet-row__name">{text.exp}</dt>
          <dd className="dn-sheet-row__value">
            <ScrollingText text={`${character.exp} · ${numbers.exp.next === undefined ? text.topLevel : text.nextLevel(numbers.exp.next)}`} still={still} />
            {/* Along the row's foot, as long as the row. */}
            <span className="dn-sheet-exp">
              <ExpBar progress={numbers.exp.progress} label={text.expLabel(progress)} />
            </span>
          </dd>
        </div>
        <div className="dn-sheet-row">
          <dt className="dn-sheet-row__name">{text.toPlace}</dt>
          <dd className={`dn-sheet-row__value${attributes + tv > 0 ? ' dn-sheet-row__value--waiting' : ''}`}>
            <ScrollingText text={attributes + tv > 0 ? text.toPlacePoints(attributes, tv) : text.toPlaceNone} still={still} />
          </dd>
        </div>
      </dl>
    </div>
  )
}
