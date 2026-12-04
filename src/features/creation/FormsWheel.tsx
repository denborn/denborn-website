import type { DataPack, Gender } from '../../data/types'
import { pokemonNow } from '../../domain/pokemon-now'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { PokemonIcon, ScrollingText, TypeLabel } from '../../ui'
import { DexIcon, DexKey, DexLamp } from '../../ui/dex'
import { FilterWheel } from './FilterWheel'

export interface FormsWheelProps {
  pack: DataPack
  language: Language
  messages: Messages
  /** The Pokémon whose looks they are, in its gender. */
  holder: { species: string; gender: Gender }
  /** Its looks, in their order: each a form of its species, or its species' own (`undefined`). */
  looks: readonly (string | undefined)[]
  /** The look the wheel opens on. */
  start: string | undefined
  /** Whether a look's lamp is lit: the one chosen, or the one it is. */
  lit: (look: string | undefined) => boolean
  /** What is said of a look under the wheel, after its whole name: what it lacks, what it would do. */
  note?: ((look: string | undefined) => string | undefined) | undefined
  /** Whether a look may be taken now; every one when left out. */
  takes?: ((look: string | undefined) => boolean) | undefined
  still: boolean
  onChoose: (look: string | undefined) => void
}

/**
 * The looks a Pokémon may be in, on a wheel (decisions 389 and 436): at
 * creation behind its silhouette, in a session to change its form, always a
 * wheel, even of two. Each row is its own name, the wheel being its
 * species'; under the wheel the one in the middle's types and whole name.
 */
export function FormsWheel({ pack, language, messages, holder, looks, start, lit, note, takes, still, onChoose }: FormsWheelProps) {
  const words = messages.creation.dex.species
  // On the wheel a look is told by its form's id, the species' own by the species' (no form has a species' id).
  const idOf = (look: string | undefined): string => look ?? holder.species
  const lookOf = (id: string): string | undefined => (id === holder.species ? undefined : id)
  const typeName = (type: string): string => pack.types[type.toLowerCase()]?.name[language] ?? type
  const options = looks.flatMap((look) => {
    const one = pokemonNow(pack, { ...holder, form: look })
    return one ? [{ id: idOf(look), name: (one.formName ?? one.name)[language], one }] : []
  })
  const may = (id: string): boolean => takes?.(lookOf(id)) ?? true
  return (
    <FilterWheel
      label={words.forms}
      none={words.noneLeft}
      options={options}
      row={(option, centred) => (
        <span className={`dn-dex-bar dn-dex-row${centred ? ' dn-dex-bar--lit' : ''}`}>
          <DexIcon>
            <PokemonIcon num={option.one.iconCell} scale={0.75} />
          </DexIcon>
          <DexLamp on={lit(lookOf(option.id))} />
          <span className="dn-dex-bar__name">{centred ? <ScrollingText text={option.name} still={still} /> : option.name}</span>
        </span>
      )}
      start={idOf(start)}
      isKept={(id) => lit(lookOf(id))}
      about={(id) => {
        const one = options.find((option) => option.id === id)?.one
        const said = note?.(lookOf(id))
        return one && { lead: one.types.map((type) => <TypeLabel key={type} type={type} text={typeName(type)} />), text: said ? `${one.name[language]}. ${said}` : one.name[language] }
      }}
      still={still}
      onPress={(id) => may(id) && onChoose(lookOf(id))}
      keys={(id) => (
        <DexKey shape="go" disabled={id === undefined || !may(id)} onClick={() => id !== undefined && may(id) && onChoose(lookOf(id))}>
          {messages.creation.dex.ok}
        </DexKey>
      )}
    />
  )
}
