import { useMemo, useState } from 'react'
import type { DataPack } from '../../data/types'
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
}

/**
 * The Pokémon an enemy can be, in Pokédex order, with a field to find one by
 * name: the list an enemy's editor was approved with (decision 141), narrowed
 * to one generation when asked (decision 378).
 */
export function EnemySpecies({ pack, rules, draft, language, text, filterText, onChoose }: EnemySpeciesProps) {
  const [search, setSearch] = useState('')
  const [generation, setGeneration] = useState<number>()
  const generations = useMemo(() => generationsOffered(pack, rules), [pack, rules])
  const shown = speciesOffered(pack, rules, { ...NO_FILTER, search, generation }, language)
  return (
    <div className="dn-stack">
      <TextField label={text.search} value={search} onChange={setSearch} type="search" autoComplete="off" enterKeyHint="search" />
      <GenerationFilter generations={generations} value={generation} onChange={setGeneration} text={filterText} />
      {shown.length === 0 && <p className="dn-note">{text.none}</p>}
      {shown.map((species) => (
        <Slot key={species.id} selected={draft.species === species.id} onClick={() => onChoose(species.id)}>
          <PokemonIcon num={species.num} />
          <span className="dn-slot__main dn-text-shadow">{species.name[language]}</span>
          <span className="dn-slot__side">
            {species.types.map((type) => (
              <TypeLabel key={type} type={type} text={pack.types[type.toLowerCase()]?.name[language] ?? type} />
            ))}
          </span>
        </Slot>
      ))}
    </div>
  )
}
