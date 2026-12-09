import { type ReactNode, useState } from 'react'
import { ScrollingText } from '../scrolling-text'
import { DexKey, DexLamp } from './keys'
import { DexPage, StepBar } from './page'
import { Wheel, type WheelItem } from './wheel'
import type { WheelSize } from './wheel-math'

/** A wheel that has a bottom screen to itself, to the pixel: the drum of every wheel of the Pokédex (decisions 297 and 308). */
export const PAGE_WHEEL: WheelSize = { height: 142, row: 26 }

export interface WheelPageProps<Row extends WheelItem> {
  /** What is chosen here: the screen's title, and the wheel's name. */
  title: string
  rows: readonly Row[]
  /** The one chosen: its lamp is lit, and the wheel opens on it. */
  chosen: string | undefined
  /** The wheel came to rest on another row, or a row was pressed: it is the one chosen now. */
  onChoose: (id: string) => void
  /** Leaves the wheel, with what is chosen. */
  onDone: () => void
  /** A picture on a row, between its lamp and its name. */
  mark?: (row: Row) => ReactNode
  words: {
    /** The spoken name of the arrow at the bar's start. */
    back: string
    done: string
    /** Said after the name of the row chosen, for whoever does not see its lamp. */
    chosen: string
  }
  /** Nothing moves by itself: a name too long for its row is cut, not going by. */
  still: boolean
}

/**
 * One thing chosen among several, on a wheel that has the bottom screen to
 * itself (decision 538): a fight's place, a campaign's cutscene. Each row by
 * its name, the one chosen with its lamp lit. The row the wheel comes to rest
 * on is the one chosen, so that the top screen shows it at once; DONE, or a
 * press on the middle row, leaves. The arrow at the bar's start leaves too:
 * there is nothing to undo.
 */
export function WheelPage<Row extends WheelItem>({ title, rows, chosen, onChoose, onDone, mark, words, still }: WheelPageProps<Row>) {
  const [looked, setLooked] = useState(chosen)
  const choose = (id: string): void => {
    if (id !== chosen) onChoose(id)
  }
  return (
    <DexPage
      title={title}
      steps={<StepBar label={title} steps={[]} current="" onStep={() => undefined} back={{ label: words.back, onBack: onDone }} />}
      foot={
        <>
          <p className="dn-dex-foot__said" role="status">
            {rows.find((row) => row.id === chosen)?.name}
          </p>
          <DexKey shape="go" onClick={onDone}>
            {words.done}
          </DexKey>
        </>
      }
    >
      <div className="dn-dex-wheel-page">
        <Wheel
          label={title}
          items={rows}
          centred={looked}
          onCentre={setLooked}
          onRest={choose}
          onPick={(id) => {
            choose(id)
            onDone()
          }}
          size={PAGE_WHEEL}
          empty=""
          row={(one, lit) => (
            <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
              {/* Lit for the one chosen: said in words too, for whoever does not see it. */}
              <DexLamp on={one.id === chosen} />
              {mark?.(one)}
              <span className="dn-dex-bar__name">{lit ? <ScrollingText text={one.name} still={still} /> : one.name}</span>
              {one.id === chosen && <span className="dn-visually-hidden">({words.chosen})</span>}
            </span>
          )}
        />
      </div>
    </DexPage>
  )
}
