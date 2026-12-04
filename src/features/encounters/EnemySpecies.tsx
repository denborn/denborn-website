import { Fragment, useMemo, useState } from 'react'
import type { DataPack } from '../../data/types'
import { isKept, pokemonNow } from '../../domain/pokemon-now'
import { NO_FILTER, generationsOffered, speciesOffered } from '../../domain/species-search'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import type { CampaignRules } from '../../shared/schema/rules'
import { PokemonIcon, Slot, TextField, TypeLabel } from '../../ui'
import { GenerationFilter } from '../campaigns/GenerationFilter'
import type { CreationDraft } from '../creation/draft'

export interface EnemySpeciesProps {
  pack: DataPack
  rules: CampaignRules
  draft: CreationDraft
  language: Language
  text: Messages['creation']['species']
  /** The words of the generation filter: those of a campaign's own list of Pokémon. */
  filterText: Messages['campaigns']['species']
  onChoose: (species: string) => void
  /** Its forms are offered, fused ones too (decisions 389 and 431): a form of the species chosen, or its own (`undefined`). */
  onChooseForm?: ((form: string | undefined) => void) | undefined
}

/**
 * The Pokémon an enemy can be, in Pokédex order, with a field to find one by
 * name: the list an enemy's editor was approved with (decision 141), narrowed
 * to one generation when asked (decision 378).
 */
export function EnemySpecies({ pack, rules, draft, language, text, filterText, onChoose, onChooseForm }: EnemySpeciesProps) {
  const [search, setSearch] = useState('')
  const [generation, setGeneration] = useState<number>()
  const generations = useMemo(() => generationsOffered(pack, rules), [pack, rules])
  const shown = speciesOffered(pack, rules, { ...NO_FILTER, search, generation }, language)
  const typeName = (type: string): string => pack.types[type.toLowerCase()]?.name[language] ?? type
  // The forms of the species chosen follow its row, each by its whole name ("Black Kyurem"); none while forms are not offered.
  const formsOf = (species: string): string[] =>
    onChooseForm && species === draft.species ? Object.values(pack.forms).flatMap((form) => (isKept(form) && form.of === species ? [form.id] : [])) : []
  // Its own row stands for its own look: pressed again with a form chosen, it takes the form off.
  const chooseSpecies = (species: string): void => (onChooseForm && species === draft.species && draft.form !== undefined ? onChooseForm(undefined) : onChoose(species))
  return (
    <div className="dn-stack">
      <TextField label={text.search} value={search} onChange={setSearch} type="search" autoComplete="off" enterKeyHint="search" />
      <GenerationFilter generations={generations} value={generation} onChange={setGeneration} text={filterText} />
      {shown.length === 0 && <p className="dn-note">{text.none}</p>}
      {shown.map((species) => (
        <Fragment key={species.id}>
          <Slot selected={draft.species === species.id && (!onChooseForm || draft.form === undefined)} onClick={() => chooseSpecies(species.id)}>
            <PokemonIcon num={species.num} />
            <span className="dn-slot__main dn-text-shadow">{species.name[language]}</span>
            <span className="dn-slot__side">
              {species.types.map((type) => (
                <TypeLabel key={type} type={type} text={typeName(type)} />
              ))}
            </span>
          </Slot>
          {formsOf(species.id).map((id) => {
            const form = pokemonNow(pack, { species: species.id, gender: 'N', form: id })
            return (
              form && (
                <Slot key={id} selected={draft.form === id} onClick={() => onChooseForm?.(id)}>
                  <PokemonIcon num={form.iconCell} />
                  <span className="dn-slot__main dn-text-shadow">{form.name[language]}</span>
                  <span className="dn-slot__side">
                    {form.types.map((type) => (
                      <TypeLabel key={type} type={type} text={typeName(type)} />
                    ))}
                  </span>
                </Slot>
              )
            )
          })}
        </Fragment>
      ))}
    </div>
  )
}
