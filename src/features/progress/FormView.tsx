import { type ReactNode, useState } from 'react'
import type { DataPack } from '../../data/types'
import { type FormChangeContext, type FormChangeOffer, type FormChoice, type MoveTaken, formChanged, movesOnChange } from '../../domain/form-change'
import { pokemonNow } from '../../domain/pokemon-now'
import { MOVES_MAX } from '../../domain/rest'
import { speciesEntry } from '../../domain/species-entry'
import { useLanguage, useMessages } from '../../i18n'
import type { CharacterDocument } from '../../shared/schema/character'
import { OptionButton, PokemonIcon, Slot, TypeLabel } from '../../ui'
import { ViewFoot } from './ViewFoot'

export interface FormViewProps {
  pack: DataPack
  character: CharacterDocument
  /** The forms it may be changed into now: every one while the campaign lets forms change freely, else those the game master offered. */
  offers: readonly FormChangeOffer[]
  /** The game master offered them, once: staying as it is spends the offer too (decision 389). */
  offered: boolean
  context: FormChangeContext
  /** Where the last request stands, said over the buttons; nothing when there is nothing to say. */
  notes: ReactNode
  /** True while nothing can be asked. */
  busy: boolean
  onChoose: (choice: FormChoice) => void
  /** The game master's offer is declined: it stays as it is. */
  onStay: () => void
  onBack: () => void
}

/** Where a move the change teaches goes: a free place, the place of a move it keeps, or nowhere. */
type Place = { at: 'free' } | { at: 'instead'; of: string } | { at: 'none' }

/**
 * A form changed outside a fight, for the character's player (decisions 389,
 * 391, 431 and 434): the forms it may take, a fusion saying which partner it
 * lacks; then, for the one picked, what it becomes: its Ability at the same
 * place, the moves it forgets at once, and each move the change teaches, to
 * take into a free place or in the place of one it keeps. The change is
 * checked here as the game master's side will check it.
 */
export function FormView({ pack, character, offers, offered, context, notes, busy, onChoose, onStay, onBack }: FormViewProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.progress.form
  const [picked, setPicked] = useState<{ form: string | undefined }>()
  const [places, setPlaces] = useState<Readonly<Record<string, Place>>>({})
  const now = pokemonNow(pack, character)
  const moveName = (id: string): string => pack.moves[id]?.name[language] ?? id
  const speciesName = (id: string): string => speciesEntry(pack, id)?.name[language] ?? id

  const changes = picked && movesOnChange(character, picked.form, pack, context.rules)
  const keeps = changes ? character.moves.filter((slot) => !changes.forgotten.includes(slot.id)) : []
  // A move taught goes into a free place while there is one; else it waits for the player to pick a place.
  const placeOf = (move: string): Place => places[move] ?? (keeps.length + (changes?.offered.indexOf(move) ?? 0) < MOVES_MAX ? { at: 'free' } : { at: 'none' })
  const learn: MoveTaken[] = (changes?.offered ?? []).flatMap((move): MoveTaken[] => {
    const place = placeOf(move)
    return place.at === 'free' ? [{ move }] : place.at === 'instead' ? [{ move, replacing: place.of }] : []
  })
  const choice: FormChoice | undefined = picked && { to: picked.form, learn }
  const result = choice && formChanged(character, choice, pack, context)
  const pick = (form: string | undefined): void => {
    setPicked({ form })
    setPlaces({})
  }

  return (
    <>
      <div className="dn-stack">
        <p className="dn-note">{offered ? text.offered : text.free}</p>
        {now && <p className="dn-note">{text.now(now.name[language])}</p>}
        <div role="group" aria-label={text.forms} className="dn-entry">
          <span className="dn-label">{text.forms}</span>
          {offers.map((offer) => {
            const pokemon = pokemonNow(pack, { species: character.species, gender: character.gender, form: offer.form })
            if (!pokemon) return null
            const chosen = picked !== undefined && picked.form === offer.form
            return (
              <Slot key={offer.form ?? character.species} selected={chosen} state={chosen ? 'ok' : 'normal'} disabled={offer.partnersMissing !== undefined} onClick={() => pick(offer.form)}>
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
                  {offer.partnersMissing && <span className="dn-note">{text.partnersMissing(offer.partnersMissing.map(speciesName).join(text.or))}</span>}
                </span>
              </Slot>
            )
          })}
        </div>
        {changes && (
          <div role="group" aria-label={text.becomes} className="dn-entry">
            <span className="dn-label">{text.becomes}</span>
            {result?.ok && <p className="dn-note">{text.ability(pack.abilities[result.character.ability]?.name[language] ?? result.character.ability)}</p>}
            {changes.forgotten.map((move) => (
              <p key={move} className="dn-note dn-note--error" role="status">
                {text.forgets(moveName(move))}
              </p>
            ))}
            {changes.offered.map((move) => {
              const place = placeOf(move)
              const room = keeps.length + learn.filter((one) => one.move !== move && one.replacing === undefined).length < MOVES_MAX
              const setPlace = (next: Place): void => setPlaces({ ...places, [move]: next })
              return (
                <div key={move} role="group" aria-label={text.taught(moveName(move))} className="dn-entry">
                  <p className="dn-note">{text.taught(moveName(move))}</p>
                  <Slot selected={place.at === 'free'} state={place.at === 'free' ? 'ok' : 'normal'} disabled={!room} onClick={() => setPlace({ at: 'free' })}>
                    <span className="dn-slot__main dn-text-shadow">{text.freePlace}</span>
                  </Slot>
                  {keeps.map((slot) => {
                    const here = place.at === 'instead' && place.of === slot.id
                    // A move it keeps is taken by one taught move only.
                    const taken = learn.some((one) => one.move !== move && one.replacing === slot.id)
                    return (
                      <Slot key={slot.id} selected={here} state={here ? 'ok' : 'normal'} disabled={taken} onClick={() => setPlace({ at: 'instead', of: slot.id })}>
                        <span className="dn-slot__main dn-text-shadow">{text.inPlaceOf(moveName(slot.id))}</span>
                      </Slot>
                    )
                  })}
                  <Slot selected={place.at === 'none'} state={place.at === 'none' ? 'ok' : 'normal'} onClick={() => setPlace({ at: 'none' })}>
                    <span className="dn-slot__main dn-text-shadow">{text.notLearned}</span>
                  </Slot>
                </div>
              )
            })}
            {result && !result.ok && result.problem === 'no-move-left' && (
              <p className="dn-note dn-note--error" role="status">
                {text.noMoveLeft}
              </p>
            )}
          </div>
        )}
      </div>
      <ViewFoot said={notes}>
        <OptionButton onClick={onBack}>{messages.nav.back}</OptionButton>
        {offered && (
          <OptionButton disabled={busy} onClick={onStay}>
            {text.stay}
          </OptionButton>
        )}
        <OptionButton primary disabled={busy || !choice || !result?.ok} onClick={() => choice && onChoose(choice)}>
          {text.confirm}
        </OptionButton>
      </ViewFoot>
    </>
  )
}
