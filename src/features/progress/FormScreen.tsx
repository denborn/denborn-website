import { useState } from 'react'
import type { DataPack } from '../../data/types'
import { type FormChangeContext, type FormChangeOffer, type FormChoice, type MoveTaken, formChanged, movesOnChange } from '../../domain/form-change'
import { abilityAtPlace, pokemonNow } from '../../domain/pokemon-now'
import { MOVES_MAX } from '../../domain/rest'
import { sheetNumbers } from '../../domain/sheet'
import { speciesEntry } from '../../domain/species-entry'
import { useLanguage, useMessages } from '../../i18n'
import type { CharacterDocument } from '../../shared/schema/character'
import { DualScreen, OptionButton, PokemonIcon, PokemonSprite, Popup, Screen, ScrollingText, TypeLabel } from '../../ui'
import { DexIcon, DexKey, DexLamp, DexPage, StepBar, Wheel, type WheelSize } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { DEX } from '../creation/Creation'
import { RecapScreen } from '../creation/RecapScreen'
import { recapOfCharacter } from '../creation/recap'

export interface FormScreenProps {
  pack: DataPack
  character: CharacterDocument
  /** The forms it may be changed into now: every one while the campaign lets forms change freely, else those the game master offered. */
  offers: readonly FormChangeOffer[]
  /** The game master offered them, once: picking its own look stays as it is, which spends the offer (decision 389). */
  offered: boolean
  context: FormChangeContext
  /** True while nothing can be asked: a change asked is waited for, or the game master's side cannot be reached. */
  busy?: boolean | undefined
  /** Where the last request stands, said along the keys: asked, or why not. */
  said?: { text: string; problem: boolean } | undefined
  onChoose: (choice: FormChoice) => void
  onStay: () => void
  onBack: () => void
}

/** The wheel of its looks, as creation's wheel of Pokémon. */
const WHEEL: WheelSize = { height: 142, row: 26 }

/** The frame the look in the middle of the wheel stands in, in DS pixels: `.dn-dex-showcase__stage`, less the plate under it. */
const SHOWCASE_ROOM = { width: 102, height: 98 }

/** Where the change stands: the wheel; ARE YOU SURE? about a look; which move a move taught replaces. */
type Step = { at: 'wheel' } | { at: 'sure'; look: string | undefined } | { at: 'place'; look: string | undefined; learn: readonly MoveTaken[]; waiting: readonly string[] }

/**
 * A form changed outside a fight, by its player, in the Pokédex (decisions
 * 389, 391, 434 and 436): on the bottom screen, as at creation, the look in
 * the middle of the wheel stands in its frame beside a wheel of every look it
 * may take, its own among them, even of two; on the top screen, the character
 * as that look would make it, each stat higher or lower than now said by its
 * colour, its Ability at its place. OK asks ARE YOU SURE?, with what it does;
 * a move the change teaches goes into a free place, and where none is free
 * the player picks which move it replaces, or not to learn it, as the games
 * ask. The change is checked here as the game master's side will check it.
 */
export function FormScreen({ pack, character, offers, offered, context, busy = false, said: told, onChoose, onStay, onBack }: FormScreenProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.progress.form
  const still = usePrefersReducedMotion()
  const own = character.form
  // The look in the middle of the wheel, and the one pictured: the last it rested on, so that a turn does not fetch a picture a row.
  const [looked, setLooked] = useState<string | undefined>(own)
  const [rested, setRested] = useState<string | undefined>(own)
  const [step, setStep] = useState<Step>({ at: 'wheel' })
  const moveName = (id: string): string => pack.moves[id]?.name[language] ?? id
  const speciesName = (id: string): string => speciesEntry(pack, id)?.name[language] ?? id
  const typeName = (type: string): string => pack.types[type.toLowerCase()]?.name[language] ?? type

  // Its looks in the game data's order, the species' own first. Sorted by their places: `sort` puts `undefined` last whatever it is told.
  const order = (look: string | undefined): number => (look === undefined ? -1 : Object.keys(pack.forms).indexOf(look))
  const looks = [own, ...offers.map((offer) => offer.form)]
    .map((look) => ({ look, at: order(look) }))
    .sort((a, b) => a.at - b.at)
    .map(({ look }) => look)
  // On the wheel a look is told by its form's id, the species' own by the species' (no form has a species' id).
  const idOf = (look: string | undefined): string => look ?? character.species
  const lookOf = (id: string): string | undefined => (id === character.species ? undefined : id)
  const pokemonOf = (look: string | undefined) => pokemonNow(pack, { species: character.species, gender: character.gender, form: look })
  const rows = looks.flatMap((look) => {
    const one = pokemonOf(look)
    return one ? [{ id: idOf(look), name: (one.formName ?? one.name)[language], num: one.iconCell }] : []
  })

  /** What the change into `look` would do to its moves: those it forgets, those taught into a free place, those waiting for a place. */
  const plan = (look: string | undefined) => {
    const moves = movesOnChange(character, look, pack, context.rules)
    if (!moves) return undefined
    let free = MOVES_MAX - character.moves.filter((slot) => !moves.forgotten.includes(slot.id)).length
    const learn: MoveTaken[] = []
    const waiting: string[] = []
    for (const move of moves.offered) {
      if (free > 0) {
        learn.push({ move })
        free--
      } else waiting.push(move)
    }
    return { forgotten: moves.forgotten, learn, waiting }
  }
  const outcome = (look: string | undefined) => {
    const planned = plan(look)
    return planned && formChanged(character, { to: look, learn: planned.learn }, pack, context)
  }
  const takes = (look: string | undefined): boolean => (look === own ? offered : outcome(look)?.ok === true)
  const note = (look: string | undefined): string | undefined => {
    const offer = offers.find((one) => one.form === look)
    if (offer?.partnersMissing) return text.partnersMissing(offer.partnersMissing.map(speciesName).join(text.or))
    const result = look === own ? undefined : outcome(look)
    return result && !result.ok && result.problem === 'no-move-left' ? text.noMoveLeft : undefined
  }

  /** The character in a look it cannot take yet (a fusion's partner is missing), its Ability at its place all the same. */
  const asIf = (look: string | undefined): CharacterDocument => {
    const before = pokemonNow(pack, character)
    const after = pokemonOf(look)
    const next: CharacterDocument = { ...character, ability: before && after ? abilityAtPlace(character.ability, before, after) : character.ability }
    if (look === undefined) delete next.form
    else next.form = look
    return next
  }
  // The top screen: the character as the look in the middle would make it; one it cannot take yet, in that form all the same.
  const result = looked === own ? undefined : outcome(looked)
  const preview = looked === own ? character : result?.ok ? result.character : asIf(looked)
  const now = sheetNumbers(character, pack)
  const then = sheetNumbers(preview, pack)
  const pictured = pokemonOf(rested)
  const shown = pokemonOf(looked)
  // What the last request became comes first; else what the form in the middle lacks.
  const lacking = note(looked)
  const said = told ?? (lacking === undefined ? undefined : { text: lacking, problem: true })

  const finish = (look: string | undefined, learn: readonly MoveTaken[]): void => {
    setStep({ at: 'wheel' })
    onChoose({ to: look, learn })
  }
  /** The next move waiting for a place, or the change made once none waits. */
  const next = (at: Extract<Step, { at: 'place' }>, taken: MoveTaken | undefined): void => {
    const learn = taken ? [...at.learn, taken] : at.learn
    const waiting = at.waiting.slice(1)
    if (waiting.length > 0) setStep({ ...at, learn, waiting })
    else finish(at.look, learn)
  }
  const sure = step.at === 'sure' ? step.look : undefined
  const picked = step.at === 'sure' && sure !== own ? plan(sure) : undefined
  const after = step.at === 'sure' && sure !== own ? outcome(sure) : undefined
  const becomes = pokemonOf(sure)
  const placing = step.at === 'place' ? step : undefined
  const waitingMove = placing?.waiting[0]
  const title = text.title(character.nickname)

  return (
    <DualScreen>
      <Screen key={DEX} kind="dex" label={character.nickname}>
        {then && <RecapScreen pack={pack} recap={recapOfCharacter(preview, then, pack)} language={language} messages={messages} before={looked === own ? undefined : now?.stats} arrive />}
      </Screen>
      <Screen key="forms" kind="dex" label={title}>
        <DexPage
          title={title}
          steps={
            <StepBar
              label={title}
              steps={[{ id: 'forms', name: text.forms, icon: <PokemonIcon num={pokemonOf(own)?.iconCell ?? 0} scale={0.5} />, done: false, open: true }]}
              current="forms"
              onStep={() => undefined}
              back={{ label: messages.nav.back, onBack }}
            />
          }
          covered={step.at !== 'wheel'}
          foot={
            <>
              <p className={`dn-dex-foot__said${said?.problem ? ' dn-dex-foot__said--problem' : ''}`} role="status">
                {said?.text}
              </p>
              <span className="dn-dex-foot__end">
                <DexKey shape="go" disabled={busy || !takes(looked)} onClick={() => !busy && takes(looked) && setStep({ at: 'sure', look: looked })}>
                  {messages.creation.dex.ok}
                </DexKey>
              </span>
            </>
          }
        >
          <div className="dn-dex-showcase">
            {/* A form's name is most often longer than a species': it goes by (decision 254). */}
            <p className="dn-dex-showcase__name">{shown && <ScrollingText text={`${messages.creation.dex.species.number(shown.num)} ${shown.name[language]}`} still={still} />}</p>
            <div className="dn-dex-slab dn-dex-showcase__stage">
              {/* Drawn anew for each look, so that it hops in, as creation's does. */}
              {pictured && (
                <span key={idOf(rested)} className="dn-dex-showcase__sprite">
                  <PokemonSprite species={pictured} name={pictured.name[language]} female={character.gender === 'F'} room={SHOWCASE_ROOM} exact decorative />
                </span>
              )}
            </div>
            <p className="dn-dex-showcase__types">{shown?.types.map((type) => <TypeLabel key={type} type={type} text={typeName(type)} />)}</p>
          </div>
          <div className="dn-dex-species">
            <Wheel
              label={text.forms}
              items={rows}
              centred={idOf(looked)}
              onCentre={(id) => setLooked(lookOf(id))}
              onRest={(id) => setRested(lookOf(id))}
              onPick={(id) => !busy && takes(lookOf(id)) && setStep({ at: 'sure', look: lookOf(id) })}
              size={WHEEL}
              rail
              empty={text.forms}
              row={(row, lit) => (
                <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                  <DexIcon>
                    <PokemonIcon num={row.num} scale={0.75} />
                  </DexIcon>
                  <DexLamp on={lookOf(row.id) === own} />
                  <span className="dn-dex-bar__name">{lit ? <ScrollingText text={row.name} still={still} /> : row.name}</span>
                </span>
              )}
            />
          </div>
        </DexPage>
        {/* ARE YOU SURE?, with what the change does; the safe answer, NO, is the highlighted one, as everywhere in the app. */}
        <Popup
          open={step.at === 'sure'}
          title={text.sure}
          onEscape={() => setStep({ at: 'wheel' })}
          keys={
            <>
              <OptionButton
                onClick={() => {
                  if (sure === own) {
                    setStep({ at: 'wheel' })
                    onStay()
                  } else if (picked && picked.waiting.length > 0) setStep({ at: 'place', look: sure, learn: picked.learn, waiting: picked.waiting })
                  else finish(sure, picked?.learn ?? [])
                }}
              >
                {text.yes}
              </OptionButton>
              <OptionButton primary onClick={() => setStep({ at: 'wheel' })}>
                {text.no}
              </OptionButton>
            </>
          }
        >
          {sure === own ? (
            <p className="dn-note">{text.stayHere}</p>
          ) : (
            <>
              {becomes && <p className="dn-note">{text.becomes(character.nickname, becomes.name[language])}</p>}
              {after?.ok && <p className="dn-note">{text.ability(pack.abilities[after.character.ability]?.name[language] ?? after.character.ability)}</p>}
              {picked?.forgotten.map((move) => (
                <p key={move} className="dn-note">
                  {text.forgets(moveName(move))}
                </p>
              ))}
              {picked?.learn.map(({ move }) => (
                <p key={move} className="dn-note">
                  {text.learns(moveName(move))}
                </p>
              ))}
              {picked?.waiting.map((move) => (
                <p key={move} className="dn-note">
                  {text.mayLearn(moveName(move))}
                </p>
              ))}
            </>
          )}
        </Popup>
        {/* A move taught with no free place: which move it replaces, or not to learn it, the safe answer. */}
        <Popup
          open={placing !== undefined && waitingMove !== undefined}
          title={waitingMove ? text.learnWhere(moveName(waitingMove)) : ''}
          onEscape={() => setStep({ at: 'wheel' })}
          keys={
            placing &&
            waitingMove && (
              <>
                {character.moves
                  .filter((slot) => !(plan(placing.look)?.forgotten ?? []).includes(slot.id) && !placing.learn.some((one) => one.replacing === slot.id))
                  .map((slot) => (
                    <OptionButton key={slot.id} onClick={() => next(placing, { move: waitingMove, replacing: slot.id })}>
                      {text.inPlaceOf(moveName(slot.id))}
                    </OptionButton>
                  ))}
                <OptionButton primary onClick={() => next(placing, undefined)}>
                  {text.notLearned}
                </OptionButton>
              </>
            )
          }
        />
      </Screen>
    </DualScreen>
  )
}
