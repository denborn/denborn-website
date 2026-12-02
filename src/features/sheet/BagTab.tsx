import { useState } from 'react'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { ItemIconImage, ScrollingBlock, ScrollingText } from '../../ui'
import { DexIcon, DexLamp, Wheel, type WheelSize } from '../../ui/dex'
import { type BagRow, bagRowsOf } from './bag-rows'
import type { SheetView } from './shown'

/** Every wheel of the Pokédex, to the pixel: the same drum in the same place, on the right (decisions 297 and 308). */
export const SHEET_WHEEL: WheelSize = { height: 142, row: 26 }
/** From how many rows the wheel gets its rail, to go through a long Bag fast. */
const RAIL_FROM = 9

export interface BagBodyProps {
  rows: readonly BagRow[]
  /** The row in the middle of the wheel; the first when it is not among them. */
  looked: string | undefined
  onLook: (id: string) => void
  /** The Pokédollars of whose Bag it is. */
  money: number
  language: Language
  messages: Messages
  still: boolean
}

/**
 * A Bag in the Pokédex (decisions 322 and 364): what the Pokémon holds and
 * what its Bag carries on a wheel on the right, the item held first with its
 * lamp lit; on the left its Pokédollars, and what the item in the middle is
 * and does. The sheet's tab and a session's Bag are both this.
 */
export function BagBody({ rows, looked, onLook, money, language, messages, still }: BagBodyProps) {
  const text = messages.sheet
  const at = rows.find((row) => row.id === looked) ?? rows[0]
  return (
    <>
      <div className="dn-sheet-wheel">
        <Wheel
          label={text.bagList}
          items={rows}
          centred={at?.id}
          onCentre={onLook}
          size={SHEET_WHEEL}
          rail={rows.length >= RAIL_FROM}
          empty={text.emptyBag}
          row={(row, lit) => (
            <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
              <DexIcon>
                <ItemIconImage icon={row.item.icon} scale={0.75} />
              </DexIcon>
              <DexLamp on={row.held} />
              {/* A name too long for its row goes by, on the row in the middle. */}
              <span className="dn-dex-bar__name">{lit ? <ScrollingText text={row.name} still={still} /> : row.name}</span>
              {/* The item held says so by its lamp, the room left to its name; a stack, by how many. */}
              {row.held ? <span className="dn-visually-hidden">{text.heldMark}</span> : <span className="dn-dex-bar__end">×{row.quantity}</span>}
            </span>
          )}
        />
      </div>
      <div className="dn-sheet-panel">
        <p className="dn-sheet-panel__money">{text.money(money)}</p>
        {at && (
          <div className="dn-sheet-item" aria-live="polite">
            <span className="dn-sheet-item__icon">
              <ItemIconImage icon={at.item.icon} />
            </span>
            <p className="dn-sheet-item__name">
              <ScrollingText text={at.name} still={still} />
            </p>
            <p className="dn-sheet-item__count">{at.held ? text.heldLead : `×${at.quantity}`}</p>
          </div>
        )}
        {at && <ScrollingBlock className="dn-sheet-panel__text" text={at.item.description[language]} still={still} />}
      </div>
    </>
  )
}

/**
 * The Bag (one of the sheet's tabs): the character's own, to look at. It shows;
 * items change only through a session.
 */
export function BagTab({ pack, character, language, messages, still }: SheetView & { still: boolean }) {
  const [looked, setLooked] = useState<string>()
  return <BagBody rows={bagRowsOf(character, pack, language)} looked={looked} onLook={setLooked} money={character.money} language={language} messages={messages} still={still} />
}
