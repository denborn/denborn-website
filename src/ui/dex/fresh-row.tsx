import { DexLamp } from './keys'

export interface FreshRowProps {
  /** It is the row in the middle of its wheel. */
  lit: boolean
  /** The short word after its plus: New. */
  word: string
  /** What it makes, said whole for whoever does not see the plus: New campaign. */
  name: string
  /** The other rows have a lamp and a level before their names: its plus stands under the levels. */
  levelled?: boolean
}

/**
 * The row of a wheel that makes a new thing (decision 299): green, the colour
 * of a slot that is ready, a plus before its word. The last row of the wheel
 * of campaigns at a character's creation, and of a campaign's encounters.
 */
export function FreshRow({ lit, word, name, levelled = false }: FreshRowProps) {
  return (
    <span className={`dn-dex-bar dn-dex-row dn-dex-bar--fresh${lit ? ' dn-dex-bar--lit' : ''}`}>
      {/* No thing is chosen by it: its lamp's place is kept, empty. */}
      {levelled && <DexLamp on={false} />}
      <span className={`dn-dex-bar__plus${levelled ? ' dn-dex-bar__level' : ''}`} aria-hidden="true">
        +
      </span>
      <span className="dn-dex-bar__name">
        <span aria-hidden="true">{word}</span>
        <span className="dn-visually-hidden">{name}</span>
      </span>
    </span>
  )
}
