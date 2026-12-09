import type { ReactNode } from 'react'
import { type About, FilterWheel } from './filter-wheel'
import { DexKey, DexLamp } from './keys'
import { Tray } from './tray'

export interface PickTrayProps<Option extends { id: string; name: string }> {
  /** Whether it is over the screen. */
  open: boolean
  /** What is picked here: the tray's title, and the wheel's name. */
  title: string
  options: readonly Option[]
  /** The ones kept. */
  picked: readonly string[]
  /** Told the ones kept after each change, in the options' order. */
  onChange: (picked: string[]) => void
  onClose: () => void
  /** A picture on a row, between its lamp and its name. */
  mark?: (option: Option) => ReactNode
  /** What the row in the middle is, told under the wheel. */
  about: (id: string) => About | undefined
  /** The key that keeps none: its word, and what it does said whole. Where keeping none keeps them all, its word says that. */
  none: { word: string; said: string }
  /** A key that keeps every one, where keeping none does not. */
  all?: { word: string; said: string } | undefined
  /** The most that may be kept at once: with that many kept, no other can be until one is let go. Any number when left out. */
  most?: number | undefined
  words: {
    close: string
    ok: string
    /** What the plus and the minus do to the row in the middle, said whole. */
    keep: (name: string) => string
    drop: (name: string) => string
    /** Shown in the wheel's place when there is nothing to pick. */
    empty: string
  }
  /** Nothing moves by itself. */
  still: boolean
}

/**
 * Several things picked on a wheel, in a tray (decisions 576 and 577): the
 * generations and the types a campaign keeps, the classes it has on, its
 * cutscenes (decision 594). Each row
 * has a lamp, lit once it is kept; a press on the row in the middle, or the
 * key beside what it is, keeps it or lets it go. One key keeps none, another
 * every one where that is not the same thing; OK shuts the tray. The same
 * wheel and the same keys as the moves a Pokémon is searched by (decision
 * 301).
 */
export function PickTray<Option extends { id: string; name: string }>({ open, title, options, picked, onChange, onClose, mark, about, none, all, most, words, still }: PickTrayProps<Option>) {
  const kept = (id: string): boolean => picked.includes(id)
  /** Whether a press on it changes anything: one kept can be let go; one not kept can be kept while there is room. */
  const canToggle = (id: string): boolean => kept(id) || most === undefined || picked.length < most
  // In the options' order, whatever the order of the presses.
  const toggle = (id: string): void => {
    if (canToggle(id)) onChange(options.filter((option) => (option.id === id ? !kept(id) : kept(option.id))).map((option) => option.id))
  }
  const nameOf = (id: string): string => options.find((option) => option.id === id)?.name ?? id

  const toggleKey = (id: string | undefined): ReactNode => (
    <DexKey shape="square" disabled={id === undefined || !canToggle(id)} onClick={() => id !== undefined && toggle(id)}>
      <span aria-hidden="true">{id !== undefined && kept(id) ? '−' : '+'}</span>
      <span className="dn-visually-hidden">{id === undefined ? '' : kept(id) ? words.drop(nameOf(id)) : words.keep(nameOf(id))}</span>
    </DexKey>
  )
  const noneKey = (
    <DexKey shape="square" disabled={picked.length === 0} onClick={() => onChange([])}>
      {none.word}
      <span className="dn-visually-hidden"> ({none.said})</span>
    </DexKey>
  )

  return (
    <Tray open={open} title={title} closeLabel={words.close} onClose={onClose}>
      <FilterWheel
        label={title}
        none={words.empty}
        options={options}
        start={picked[0]}
        isKept={kept}
        about={about}
        still={still}
        onPress={toggle}
        row={
          mark &&
          ((option, lit) => (
            <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
              <DexLamp on={kept(option.id)} />
              {mark(option)}
              <span className="dn-dex-bar__name">{option.name}</span>
            </span>
          ))
        }
        keys={(id) =>
          all ? (
            <>
              {toggleKey(id)}
              <span className="dn-dex-filter-wheel__pair">
                <DexKey shape="square" disabled={picked.length === options.length} onClick={() => onChange(options.map((option) => option.id))}>
                  {all.word}
                  <span className="dn-visually-hidden"> ({all.said})</span>
                </DexKey>
                {noneKey}
              </span>
              <DexKey shape="go" onClick={onClose}>
                {words.ok}
              </DexKey>
            </>
          ) : (
            <>
              <span className="dn-dex-filter-wheel__pair">
                {toggleKey(id)}
                {noneKey}
              </span>
              <DexKey shape="go" onClick={onClose}>
                {words.ok}
              </DexKey>
            </>
          )
        }
      />
    </Tray>
  )
}
