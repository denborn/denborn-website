import { type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode, useState } from 'react'
import { Flap } from './flap'

export interface BarKeyProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'type' | 'value'> {
  /** What it sets: GENERATION. */
  name: string
  /** What it is set to, written at its end. */
  value: ReactNode
  /** Set to something other than what sets nothing. */
  lit?: boolean
}

/**
 * A bar of the Pokédex that is a key: what it sets, and what that is set to
 * at its end. Pressed, it opens the roulette that sets it (a wheel in a tray
 * or on a page of its own); the filters of creation's species are these. Its
 * name is its words: what it sets, then what to.
 */
export function BarKey({ name, value, lit = false, ...rest }: BarKeyProps) {
  return (
    <button type="button" className={`dn-dex-bar${lit ? ' dn-dex-bar--lit' : ''}`} {...rest}>
      <span className="dn-dex-bar__name">{name}</span>
      <span className="dn-dex-bar__end">{value}</span>
    </button>
  )
}

export interface CycleKeyProps<Value extends string> {
  /** What it sets: EVOLUTION. */
  name: string
  /** What it can be set to, in the order a press goes through them, each with its word. */
  options: readonly { id: Value; word: string }[]
  value: Value
  onChange: (value: Value) => void
  /** The option that sets nothing: any other lights the key. */
  rest?: Value
  disabled?: boolean
  /** How a change is said to whoever does not see it: "Evolution: First". */
  said: (name: string, word: string) => string
}

/**
 * A key that goes through its options (decisions 577 and 588): each press
 * sets the next one, the last giving way to the first, and what it is set to
 * turns as a flap does. For a choice among a few, where a roulette would be
 * one screen too many. A bar of the Pokédex as a `BarKey` is, with a pip an
 * option at its end, the one it is on lit. The arrows go through them both
 * ways. Its name is its words, what it sets then what to; a change is also
 * said aloud, since a pressed key's new name is not always read.
 */
export function CycleKey<Value extends string>({ name, options, value, onChange, rest, disabled = false, said }: CycleKeyProps<Value>) {
  // What was last set by this key, to be said: nothing is said of the value it is shown with.
  const [told, setTold] = useState<string>()
  const at = Math.max(
    0,
    options.findIndex((option) => option.id === value),
  )
  const current = options[at]
  const step = (by: 1 | -1): void => {
    const next = options[(at + by + options.length) % options.length]
    if (!next || next.id === value) return
    setTold(said(name, next.word))
    onChange(next.id)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const by = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : undefined
    if (by === undefined) return
    event.preventDefault()
    step(by)
  }
  const lit = rest !== undefined && value !== rest
  return (
    <>
      <button type="button" className={`dn-dex-bar dn-dex-cycle${lit ? ' dn-dex-bar--lit' : ''}`} disabled={disabled} onClick={() => step(1)} onKeyDown={onKeyDown} data-sound="cursor">
        <span className="dn-dex-bar__name">{name}</span>
        <span className="dn-dex-bar__end dn-dex-cycle__word">
          <Flap shown={value}>{current?.word}</Flap>
        </span>
        <span className="dn-dex-cycle__pips" aria-hidden="true">
          {options.map((option) => (
            <span key={option.id} className={`dn-dex-cycle__pip${option.id === value ? ' dn-dex-cycle__pip--on' : ''}`} />
          ))}
        </span>
      </button>
      <span className="dn-visually-hidden" role="status">
        {told}
      </span>
    </>
  )
}
