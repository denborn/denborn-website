import { useState } from 'react'
import type { ItemData } from '../../data/types'
import { ItemIconImage, ScrollingBlock, ScrollingText } from '../../ui'
import { DexIcon, DexLamp, Wheel, type WheelSize } from '../../ui/dex'
import type { SheetView } from './shown'

/** Every wheel of the Pokédex, to the pixel: the same drum in the same place, on the right (decisions 297 and 308). */
export const SHEET_WHEEL: WheelSize = { height: 142, row: 26 }
/** From how many rows the wheel gets its rail, to go through a long Bag fast. */
const RAIL_FROM = 9

interface BagRow {
  id: string
  name: string
  item: ItemData
  /** The item held, which is out of the Bag; otherwise how many the Bag carries. */
  held: boolean
  quantity: number
}

/** The item held first, then the Bag's stacks in their order. Items the game data does not have are left out. */
function rowsOf({ pack, character, language }: SheetView): BagRow[] {
  const held = character.heldItem === undefined ? undefined : pack.items[character.heldItem]
  const rows: BagRow[] = held ? [{ id: `held ${held.id}`, name: held.name[language], item: held, held: true, quantity: 1 }] : []
  for (const stack of character.bag) {
    const item = pack.items[stack.item]
    if (item) rows.push({ id: stack.item, name: item.name[language], item, held: false, quantity: stack.quantity })
  }
  return rows
}

/**
 * The Bag (the sheet's first tab): what the Pokémon holds and what its Bag
 * carries on a wheel on the right, the item held first with its lamp lit;
 * on the left its Pokédollars, and what the item in the middle is and does.
 * It shows; items change only through a session.
 */
export function BagTab(props: SheetView & { still: boolean }) {
  const { character, language, messages, still } = props
  const text = messages.sheet
  const rows = rowsOf(props)
  const [looked, setLooked] = useState<string>()
  const at = rows.find((row) => row.id === looked) ?? rows[0]
  return (
    <>
      <div className="dn-sheet-wheel">
        <Wheel
          label={text.bagList}
          items={rows}
          centred={at?.id}
          onCentre={setLooked}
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
        <p className="dn-sheet-panel__money">{text.money(character.money)}</p>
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
