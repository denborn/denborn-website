import { useMemo, useState } from 'react'
import type { DataPack } from '../../data/types'
import { pokemonNow } from '../../domain/pokemon-now'
import { isHandpicked, speciesFiltered, withHandpicked } from '../../domain/species-choice'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import type { SpeciesChoice } from '../../shared/schema/species-choice'
import { answers } from '../../shared/text/plain'
import { PokemonIcon, PokemonSprite, ScrollingText, TextField, TypeLabel } from '../../ui'
import { DexIcon, DexKey, DexLamp, PAGE_WHEEL, Tray, Wheel } from '../../ui/dex'
import type { CampaignSetupWords } from './setup-words'

export interface HandpickProps {
  /** Whether it is over the screen. */
  open: boolean
  pack: DataPack
  language: Language
  messages: Messages
  words: CampaignSetupWords
  /** The filters, and the Pokémon picked by hand among those they leave. */
  choice: SpeciesChoice
  onChange: (choice: SpeciesChoice) => void
  onClose: () => void
  still: boolean
}

/**
 * The playable Pokémon picked by hand (decision 577): those the filters
 * leave, on the wheel a Pokémon is chosen on at creation, each with a lamp,
 * lit while it is kept. All of them are kept until one is let go: a press on
 * the row in the middle lets it go, or takes it back. ALL keeps every one and
 * NONE none, to keep only a few; SEARCH narrows the wheel to a name. Nothing
 * it does changes the filters.
 */
export function Handpick({ open, pack, language, messages, words, choice, onChange, onClose, still }: HandpickProps) {
  const text = messages.creation
  const dex = text.dex.species
  const [search, setSearch] = useState('')
  const [searching, setSearching] = useState(false)
  const [looked, setLooked] = useState<string>()
  // The one whose picture is shown: the one the wheel last rested on, so that a turn of the wheel does not fetch a picture a row.
  const [rested, setRested] = useState<string>()
  const left = useMemo(() => speciesFiltered(pack, choice.filters), [pack, choice.filters])
  const shown = left.filter((species) => answers(species.name[language], search))
  const rows = shown.map((species) => ({ id: species.id, name: species.name[language], num: species.num }))
  const at = shown.find((species) => species.id === looked) ?? shown[0]
  const pictured = shown.find((species) => species.id === rested) ?? at
  const seen = pictured && pokemonNow(pack, { species: pictured.id, gender: 'N' })
  const kept = left.filter((species) => isHandpicked(choice, species.id)).length
  const toggle = (id: string): void => onChange(withHandpicked(choice, id, !isHandpicked(choice, id), pack))
  const close = (): void => {
    // The next time it opens, on every Pokémon the filters leave.
    setSearch('')
    onClose()
  }

  return (
    <>
      <Tray
        open={open}
        title={words.pokemon.handpick}
        closeLabel={text.dex.close}
        onClose={close}
        covered={searching}
        keys={
          <DexKey shape="square" on={search.trim() !== '' || undefined} onClick={() => setSearching(true)}>
            {dex.searchKey}
          </DexKey>
        }
        foot={
          <>
            <DexKey disabled={kept === left.length} onClick={() => onChange({ filters: choice.filters })}>
              {words.all}
              <span className="dn-visually-hidden"> ({words.pokemon.keepAll})</span>
            </DexKey>
            <DexKey shape="square" disabled={kept === 0} onClick={() => onChange({ filters: choice.filters, handpick: [] })}>
              {words.none}
              <span className="dn-visually-hidden"> ({words.pokemon.keepNone})</span>
            </DexKey>
            <p className={`dn-dex-foot__said${kept === 0 ? ' dn-dex-foot__said--problem' : ''}`} role="status">
              {words.pokemon.kept(kept, left.length)}
            </p>
            <DexKey shape="go" onClick={close}>
              {text.dex.ok}
            </DexKey>
          </>
        }
      >
        <div className="dn-dex-showcase">
          <p className="dn-dex-showcase__name">{at ? <ScrollingText text={`${dex.number(at.num)} ${at.name[language]}`} still={still} /> : text.dex.unknown}</p>
          <div className="dn-dex-slab dn-dex-showcase__stage">
            {seen && (
              <span key={seen.id} className="dn-dex-showcase__sprite">
                <PokemonSprite species={seen} name={seen.name[language]} exact decorative />
              </span>
            )}
          </div>
          <p className="dn-dex-showcase__types">{at?.types.map((type) => <TypeLabel key={type} type={type} text={pack.types[type.toLowerCase()]?.name[language] ?? type} />)}</p>
        </div>
        <div className="dn-dex-species">
          <Wheel
            label={dex.list}
            items={rows}
            centred={at?.id}
            onCentre={setLooked}
            onRest={setRested}
            onPick={toggle}
            size={PAGE_WHEEL}
            rail
            empty={left.length === 0 ? words.noSpecies : text.species.none}
            row={(species, lit) => (
              <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                <DexIcon>
                  <PokemonIcon num={species.num} scale={0.75} />
                </DexIcon>
                <DexLamp on={isHandpicked(choice, species.id)} />
                <span className="dn-dex-bar__number">{String(species.num).padStart(3, '0')}</span>
                <span className="dn-dex-bar__name">{species.name}</span>
              </span>
            )}
          />
        </div>
      </Tray>

      <Tray open={open && searching} title={text.species.search} closeLabel={text.dex.close} onClose={() => setSearching(false)}>
        <form
          className="dn-tray__form"
          onSubmit={(event) => {
            event.preventDefault()
            setSearching(false)
          }}
        >
          <TextField label={text.species.search} value={search} onChange={setSearch} hint={dex.found(shown.length)} type="search" autoComplete="off" enterKeyHint="search" data-tray-first />
          <DexKey shape="go" onClick={() => setSearching(false)}>
            {text.dex.ok}
          </DexKey>
        </form>
      </Tray>
    </>
  )
}
