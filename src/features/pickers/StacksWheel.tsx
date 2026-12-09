import { useMemo, useState } from 'react'
import type { DataPack, ItemData } from '../../data/types'
import { countOf, withCount } from '../../domain/bag'
import type { Language } from '../../i18n'
import type { ItemStack } from '../../shared/schema/common'
import { answers } from '../../shared/text/plain'
import { ItemIconImage, ScrollingBlock, ScrollingText } from '../../ui'
import { DexIcon, DexLamp, PAGE_WHEEL, StepperBox, Wheel } from '../../ui/dex'
import './pickers.css'

export interface StacksWheelProps {
  pack: DataPack
  language: Language
  /** The items chosen, each with how many. */
  stacks: readonly ItemStack[]
  onChange: (stacks: ItemStack[]) => void
  /** Which items may be chosen; every item of the game data when left out. */
  offered?: ((item: ItemData) => boolean) | undefined
  /** The most kinds of item, and the most of one. */
  most: { kinds: number; ofEach: number }
  /** A part of a name the wheel is narrowed to; nothing for every item. */
  search: string
  words: {
    /** What the wheel is, for assistive technology. */
    list: string
    /** Shown in the wheel's place when no item answers the search. */
    none: string
    /** The few letters on the box that counts the item in the middle, and what it counts, said whole. */
    countShort: string
    countName: (name: string) => string
    raise: (name: string) => string
    lower: (name: string) => string
  }
  /** Nothing moves by itself. */
  still: boolean
}

/**
 * Several items chosen, each with how many (decisions 578 and 582): the
 * objects a campaign gives every character, an encounter's Bag. Every item
 * on a wheel on the right, where every wheel of the Pokédex is, those chosen
 * first with their lamp lit and their count; on the left the item in the
 * middle, how many of it in a box, and what it does. A press on the row in
 * the middle takes one, or puts back all there were. Those chosen as the
 * wheel opens stay first while it is open: a row never moves under a finger.
 */
export function StacksWheel({ pack, language, stacks, onChange, offered, most, search, words, still }: StacksWheelProps) {
  // The items chosen when the wheel opened, in the order they were chosen in: first on it for as long as it is open.
  const [first] = useState(() => stacks.map((stack) => stack.item))
  const items = useMemo(() => {
    const all = Object.values(pack.items)
      .filter((item) => offered?.(item) ?? true)
      .sort((a, b) => a.name[language].localeCompare(b.name[language], language))
    return [...first.flatMap((id) => all.filter((item) => item.id === id)), ...all.filter((item) => !first.includes(item.id))]
  }, [pack, language, offered, first])
  const rows = items.filter((item) => answers(item.name[language], search)).map((item) => ({ id: item.id, name: item.name[language], item }))
  const [looked, setLooked] = useState<string>()
  const at = rows.find((row) => row.id === looked) ?? rows[0]
  const held = at ? countOf(stacks, at.id) : 0
  // One kind more than the most there may be cannot come in.
  const room = held > 0 || stacks.length < most.kinds

  return (
    <>
      <div className="dn-stacks__wheel">
        <Wheel
          label={words.list}
          items={rows}
          centred={at?.id}
          onCentre={setLooked}
          onPick={(id) => {
            const count = countOf(stacks, id)
            if (count > 0 || stacks.length < most.kinds) onChange(withCount(stacks, id, count > 0 ? 0 : 1))
          }}
          size={PAGE_WHEEL}
          rail
          empty={words.none}
          row={(row, lit) => {
            const count = countOf(stacks, row.id)
            return (
              <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                <DexIcon>
                  <ItemIconImage icon={row.item.icon} scale={0.75} />
                </DexIcon>
                <DexLamp on={count > 0} />
                {/* A name too long for its row goes by, on the row in the middle. */}
                <span className="dn-dex-bar__name">{lit ? <ScrollingText text={row.name} still={still} /> : row.name}</span>
                {count > 0 && <span className="dn-dex-bar__end">×{count}</span>}
              </span>
            )
          }}
        />
      </div>
      {at && (
        <div className="dn-stacks__panel">
          <p className="dn-stacks__name">
            <ScrollingText text={at.name} still={still} />
          </p>
          <StepperBox
            short={words.countShort}
            name={words.countName(at.name)}
            value={held}
            min={0}
            max={most.ofEach}
            ceiling={room ? most.ofEach : 0}
            onChange={(quantity) => onChange(withCount(stacks, at.id, quantity))}
            raiseLabel={words.raise(at.name)}
            lowerLabel={words.lower(at.name)}
          />
          <ScrollingBlock className="dn-stacks__text" text={at.item.description[language]} still={still} />
        </div>
      )}
    </>
  )
}
