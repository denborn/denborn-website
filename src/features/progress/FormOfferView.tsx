import { useState } from 'react'
import type { DataPack } from '../../data/types'
import type { FormChangeOffer } from '../../domain/form-change'
import { pokemonNow } from '../../domain/pokemon-now'
import { speciesEntry } from '../../domain/species-entry'
import { useLanguage, useMessages } from '../../i18n'
import type { CharacterDocument } from '../../shared/schema/character'
import { OptionButton, PokemonIcon, Slot, TypeLabel } from '../../ui'
import { ViewFoot } from './ViewFoot'

export interface FormOfferViewProps {
  pack: DataPack
  character: CharacterDocument
  /** Every form it may be changed into now. */
  offers: readonly FormChangeOffer[]
  /** The forms ticked are offered, once (`undefined`: back into its species' own). */
  onOffer: (forms: readonly (string | undefined)[]) => void
  onBack: () => void
}

/**
 * The game master offering forms to one character of the party (decision
 * 389), where the campaign does not let forms change freely: each form it may
 * take, ticked or not; a fusion says which partner it lacks, and may be
 * offered all the same, to be taken once the partner is there. Its player may
 * always stay as it is.
 */
export function FormOfferView({ pack, character, offers, onOffer, onBack }: FormOfferViewProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.progress.formOffer
  const [ticked, setTicked] = useState<readonly (string | undefined)[]>([])
  const speciesName = (id: string): string => speciesEntry(pack, id)?.name[language] ?? id
  return (
    <>
      <div className="dn-stack">
        <p className="dn-note">{text.intro}</p>
        <div role="group" aria-label={messages.progress.form.forms} className="dn-entry">
          <span className="dn-label">{messages.progress.form.forms}</span>
          {offers.map((offer) => {
            const pokemon = pokemonNow(pack, { species: character.species, gender: character.gender, form: offer.form })
            if (!pokemon) return null
            const on = ticked.includes(offer.form)
            return (
              <Slot key={offer.form ?? character.species} selected={on} state={on ? 'ok' : 'normal'} onClick={() => setTicked(on ? ticked.filter((one) => one !== offer.form) : [...ticked, offer.form])}>
                <PokemonIcon num={pokemon.iconCell} />
                <span className="dn-slot__text">
                  <span className="dn-slot__line">
                    <span className="dn-slot__main dn-text-shadow">{pokemon.name[language]}</span>
                    <span className="dn-slot__side">
                      {pokemon.types.map((type) => (
                        <TypeLabel key={type} type={type} text={pack.types[type.toLowerCase()]?.name[language] ?? type} />
                      ))}
                    </span>
                  </span>
                  {offer.partnersMissing && <span className="dn-note">{messages.progress.form.partnersMissing(offer.partnersMissing.map(speciesName).join(messages.progress.form.or))}</span>}
                </span>
              </Slot>
            )
          })}
        </div>
      </div>
      <ViewFoot said={undefined}>
        <OptionButton onClick={onBack} data-sound="back">{messages.nav.back}</OptionButton>
        <OptionButton primary disabled={ticked.length === 0} onClick={() => onOffer(ticked)}>
          {text.offer}
        </OptionButton>
      </ViewFoot>
    </>
  )
}
