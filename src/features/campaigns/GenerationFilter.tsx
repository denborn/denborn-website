import type { Messages } from '../../i18n/en'
import { OptionButton } from '../../ui'

export interface GenerationFilterProps {
  /** The generations there are to choose among, in order. */
  generations: readonly number[]
  /** The one kept; nothing for any. */
  value: number | undefined
  onChange: (generation: number | undefined) => void
  text: Pick<Messages['campaigns']['species'], 'generation' | 'generations'>
}

/**
 * The generation a list of Pokémon is narrowed to (decisions 300 and 378): any, or one of those the list has. The
 * game master's two lists of Pokémon have it, in the manner of the other filters of a campaign's species.
 */
export function GenerationFilter({ generations, value, onChange, text }: GenerationFilterProps) {
  return (
    <div role="group" aria-label={text.generation} className="dn-entry">
      <span className="dn-label">{text.generation}</span>
      <div className="dn-row">
        <OptionButton selected={value === undefined} onClick={() => onChange(undefined)}>
          {text.generations.any}
        </OptionButton>
        {generations.map((generation) => (
          <OptionButton key={generation} selected={value === generation} onClick={() => onChange(generation)}>
            {text.generations.of(generation)}
          </OptionButton>
        ))}
      </div>
    </div>
  )
}
