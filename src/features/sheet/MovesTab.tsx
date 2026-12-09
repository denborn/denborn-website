import { useState } from 'react'
import type { MoveData } from '../../data/types'
import type { MoveSlot } from '../../shared/schema/character'
import { CategoryIcon, ScrollingBlock, ScrollingText, TypeLabel } from '../../ui'
import { Wheel } from '../../ui/dex'
import { SHEET_WHEEL } from './BagTab'
import type { SheetView } from './shown'

/** A move the character knows, as its wheel shows it. */
export interface KnownMove {
  id: string
  name: string
  move: MoveData
  slot: MoveSlot
}

/** The moves of the character that the game data has, in the order it knows them. */
export function knownMoves({ pack, character, language }: Pick<SheetView, 'pack' | 'character' | 'language'>): KnownMove[] {
  return character.moves.flatMap((slot) => {
    const move = pack.moves[slot.id]
    return move ? [{ id: slot.id, name: move.name[language], move, slot }] : []
  })
}

export interface MovesBodyProps extends SheetView {
  /** The move in the middle of the wheel; the first when it is not among them. */
  looked: string | undefined
  onLook: (id: string) => void
  still: boolean
}

/**
 * Its moves on a wheel on the right where every wheel of the Pokédex stands,
 * each with its PP left of its most; beside the wheel, what the move in the
 * middle is and does: type, category, power, accuracy, priority, whom it
 * reaches, and its text. The sheet's tab and a session's moves are both this.
 */
export function MovesBody({ pack, character, numbers, language, messages, looked, onLook, still }: MovesBodyProps) {
  const text = messages.sheet
  const facts = messages.creation.dex.moves
  const known = knownMoves({ pack, character, language })
  const at = known.find((one) => one.id === looked) ?? known[0]
  return (
    <>
      <div className="dn-sheet-wheel">
        <Wheel
          label={text.movesList}
          items={known}
          centred={at?.id}
          onCentre={onLook}
          size={SHEET_WHEEL}
          empty={text.noFigure}
          row={(one, lit) => (
            <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
              <span className="dn-dex-bar__name">{lit ? <ScrollingText text={one.name} still={still} /> : one.name}</span>
              {/* Its PP as figures alone, the room left to its name; the word is there to be read out. */}
              <span className="dn-dex-bar__end">
                <span className="dn-visually-hidden">PP </span>
                {one.slot.pp}/{numbers.maxPp[one.id] ?? one.slot.pp}
              </span>
            </span>
          )}
        />
      </div>
      {at && (
        <div className="dn-sheet-panel dn-sheet-panel--move" aria-live="polite">
          <p className="dn-sheet-move-head">
            <TypeLabel type={at.move.type} text={pack.types[at.move.type.toLowerCase()]?.name[language] ?? at.move.type} />
            <CategoryIcon category={at.move.category} label={messages.battle.category[at.move.category]} compact scale={0.8} />
          </p>
          <p className="dn-sheet-move-line">
            <span>{facts.power(at.move.power)}</span>
            <span>{facts.accuracy(at.move.accuracy)}</span>
          </p>
          <p className="dn-sheet-move-line">{text.priority(at.move.priority)}</p>
          <p className="dn-sheet-move-line dn-sheet-move-line--reach">
            <ScrollingText text={text.targets[at.move.target] ?? at.move.target} still={still} />
          </p>
          <ScrollingBlock className="dn-sheet-panel__text" text={at.move.description[language]} still={still} />
        </div>
      )}
    </>
  )
}

/** Its moves (the sheet's third tab), to look at. */
export function MovesTab(view: SheetView & { still: boolean }) {
  const [looked, setLooked] = useState<string>()
  return <MovesBody {...view} looked={looked} onLook={setLooked} />
}
