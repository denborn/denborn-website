import { useMemo, useState } from 'react'
import type { DataPack } from '../../data/types'
import { type IconOffer, NO_ICON, iconKey, iconsOffered } from '../../domain/campaign-look'
import { speciesEntry } from '../../domain/species-entry'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import type { CampaignIcon } from '../../shared/schema/look'
import { ItemIconImage, PokemonIcon, ScrollingText, TextField } from '../../ui'
import { CycleKey, DexIcon, DexKey, DexLamp, DexPage, PAGE_WHEEL, StepBar, Tray, Wheel } from '../../ui/dex'
import { CampaignIconPicture } from './CampaignIconPicture'
import type { CampaignSetupWords } from './setup-words'

export interface IconWheelProps {
  pack: DataPack
  language: Language
  messages: Messages
  words: CampaignSetupWords
  /** The campaign's icon; nothing for none. */
  chosen: CampaignIcon | undefined
  /** The wheel came to rest on an icon, or on none: it is the campaign's now. */
  onChoose: (icon: CampaignIcon | undefined) => void
  onDone: () => void
  still: boolean
}

/** The kinds the wheel can be narrowed to, in the order their key goes through them: every kind first. */
const KINDS = ['any', 'item', 'pokemon', 'sprite'] as const
type Kind = (typeof KINDS)[number]

/** A row of the wheel: an icon, or none. */
type Row = { id: string; name: string; icon?: CampaignIcon }

/**
 * A campaign's icon, on the Pokédex's wheel (decision 573): none, then every
 * item's icon, every Pokémon's icon and every Pokémon's sprite in the order
 * of their names, a sprite's row saying it is one. A key narrows them to one
 * kind and SEARCH to a name. The one in the middle is shown beside the wheel
 * as the campaigns' carousel will show it; the one the wheel comes to rest on
 * is the campaign's.
 */
export function IconWheel({ pack, language, messages, words, chosen, onChoose, onDone, still }: IconWheelProps) {
  const text = messages.creation
  const [kind, setKind] = useState<Kind>('any')
  const [search, setSearch] = useState('')
  const [searching, setSearching] = useState(false)
  const offers: IconOffer[] = useMemo(() => iconsOffered(pack, language, { kind: kind === 'any' ? undefined : kind, search }), [pack, language, kind, search])
  // None is offered with every icon; a search is for one of them.
  const rows: Row[] = search.trim() === '' ? [{ id: NO_ICON, name: words.infos.noIcon }, ...offers] : offers
  const chosenKey = iconKey(chosen)
  const [looked, setLooked] = useState(chosenKey)
  // The one whose picture is shown: the one the wheel last rested on, so that a turn of the wheel does not fetch a sprite a row.
  const [rested, setRested] = useState(chosenKey)
  const at = rows.find((row) => row.id === looked) ?? rows[0]
  const pictured = rows.find((row) => row.id === rested) ?? at
  const choose = (id: string): void => {
    const row = rows.find((one) => one.id === id)
    if (row && row.id !== chosenKey) onChoose(row.icon)
  }

  return (
    <>
      <DexPage
        title={words.infos.icon}
        steps={<StepBar label={words.infos.icon} steps={[]} current="" onStep={() => undefined} back={{ label: messages.nav.back, onBack: onDone }} />}
        covered={searching}
        foot={
          <>
            <DexKey on={search.trim() !== '' || undefined} onClick={() => setSearching(true)}>
              {text.dex.species.searchKey}
            </DexKey>
            <p className="dn-dex-foot__said" role="status">
              {rows.find((row) => row.id === chosenKey)?.name ?? words.infos.noIcon}
            </p>
            <DexKey shape="go" onClick={onDone}>
              {messages.campaigns.done}
            </DexKey>
          </>
        }
      >
        <div className="dn-dex-showcase dn-campaign-icons">
          <p className="dn-dex-showcase__name">{at && <ScrollingText text={at.name} still={still} />}</p>
          <div className="dn-dex-slab dn-campaign-icons__stage">
            {/* Drawn anew for each icon, so that it hops in as the Pokédex's pictures do. */}
            {pictured && (
              <span key={pictured.id} className="dn-dex-showcase__sprite">
                <CampaignIconPicture pack={pack} icon={pictured.icon} scale={2} />
              </span>
            )}
          </div>
          <CycleKey<Kind> name={words.infos.kind} options={KINDS.map((id) => ({ id, word: words.infos.kinds[id] }))} value={kind} rest="any" onChange={setKind} said={words.said} />
        </div>
        <div className="dn-dex-species">
          <Wheel
            label={words.infos.icon}
            items={rows}
            centred={at?.id}
            onCentre={setLooked}
            onRest={(id) => {
              setRested(id)
              choose(id)
            }}
            onPick={(id) => {
              choose(id)
              onDone()
            }}
            size={PAGE_WHEEL}
            rail
            empty={words.infos.noIconFound}
            row={(row, lit) => {
              const species = row.icon && row.icon.kind !== 'item' ? speciesEntry(pack, row.icon.species) : undefined
              const item = row.icon?.kind === 'item' ? pack.items[row.icon.item] : undefined
              return (
                <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                  <DexIcon>
                    {item && <ItemIconImage icon={item.icon} scale={0.75} />}
                    {species && <PokemonIcon num={species.num} scale={0.75} />}
                  </DexIcon>
                  <DexLamp on={row.id === chosenKey} />
                  <span className="dn-dex-bar__name">{lit ? <ScrollingText text={row.name} still={still} /> : row.name}</span>
                  {/* A Pokémon's icon and its sprite have one name: the sprite says what it is, while both are on the wheel. */}
                  {kind === 'any' && row.icon?.kind === 'sprite' && <span className="dn-dex-bar__end">{words.infos.kinds.sprite}</span>}
                  {row.id === chosenKey && <span className="dn-visually-hidden">({messages.encounters.scene.chosen})</span>}
                </span>
              )
            }}
          />
        </div>
      </DexPage>

      <Tray open={searching} title={text.species.search} closeLabel={text.dex.close} onClose={() => setSearching(false)}>
        <form
          className="dn-tray__form"
          onSubmit={(event) => {
            event.preventDefault()
            setSearching(false)
          }}
        >
          <TextField label={text.species.search} value={search} onChange={setSearch} type="search" autoComplete="off" enterKeyHint="search" data-tray-first />
          <DexKey shape="go" onClick={() => setSearching(false)}>
            {text.dex.ok}
          </DexKey>
        </form>
      </Tray>
    </>
  )
}
