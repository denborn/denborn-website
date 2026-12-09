import { useMemo, useState } from 'react'
import { generationOf } from '../../data/generations'
import { speciesChosen, speciesFiltered, tidyChoice, withStatTotal } from '../../domain/species-choice'
import { generationsOffered, statTotalRange } from '../../domain/species-search'
import type { ChoiceFilters } from '../../shared/schema/species-choice'
import { TypeLabel } from '../../ui'
import { BarKey, CycleKey, DexKey, DexPage, Flap, PickTray, StepperBox } from '../../ui/dex'
import type { SetupTabProps } from './CampaignSetup'
import { Handpick } from './Handpick'
import type { TotalSide } from './setup-words'

/** The number the stat total's box shows until the game master sets one, held within what the game data's Pokémon have. */
const STAT_TOTAL_SHOWN = 500

const STAGES = ['any', 'first', 'final'] as const
const LEGENDARIES = ['any', 'only', 'without'] as const
const TOTAL_SIDES = ['any', 'atMost', 'atLeast'] as const

/** What is over the screen: the generations, the types, or the Pokémon picked by hand. */
type Over = 'generations' | 'types' | 'handpick'

/**
 * A campaign's playable Pokémon (decision 577): what its filters leave. A
 * key opens the wheel of generations and another the wheel of types, several
 * of each kept at once, none meaning all; three keys go through their
 * options, the stages of evolution, the legendary Pokémon, and the side of a
 * number the stat total is held to, whose box takes a number once a side is
 * set. How many Pokémon that leaves is said beside them. HANDPICK, on the
 * foot, picks among those by hand.
 */
export function SetupPokemon({ pack, language, messages, words, chrome, draft, onChange, still }: SetupTabProps) {
  const text = messages.campaigns
  const dex = messages.creation.dex
  const keys = words.pokemon
  const [over, setOver] = useState<Over>()
  const { filters } = draft.species
  const range = useMemo(() => statTotalRange(pack), [pack])
  // The number last set, kept while no side is: it is there again when one is set.
  const [total, setTotal] = useState(() => filters.statTotal?.total ?? Math.min(range.max, Math.max(range.min, STAT_TOTAL_SHOWN)))
  const side: TotalSide = filters.statTotal?.side ?? 'any'
  const playable = useMemo(() => speciesChosen(draft.species, pack), [draft.species, pack])
  // With nobody left by the filters, there is nobody to pick among.
  const left = useMemo(() => speciesFiltered(pack, filters).length, [pack, filters])
  // Picked by hand: fewer are kept than the filters leave.
  const handpicked = useMemo(() => tidyChoice(draft.species, pack).handpick !== undefined, [draft.species, pack])

  const everySpecies = useMemo(() => Object.values(pack.species), [pack])
  const generations = useMemo(() => generationsOffered(pack, { species: Object.keys(pack.species) }).map((generation) => ({ id: String(generation), name: dex.species.generationOf(generation) })), [pack, dex])
  const types = useMemo(() => Object.entries(pack.types).map(([id, type]) => ({ id, name: type.name[language], type: type.id })).sort((a, b) => a.name.localeCompare(b.name, language)), [pack, language])

  const set = (changes: Partial<ChoiceFilters>): void => onChange({ species: { ...draft.species, filters: { ...filters, ...changes } } })
  const setTotalTo = (to: TotalSide, number: number): void => onChange({ species: { ...draft.species, filters: withStatTotal(filters, to === 'any' ? undefined : { side: to, total: number }) } })
  const pickWords = { close: dex.close, ok: dex.ok, keep: words.keep, drop: words.drop, empty: dex.species.noneLeft }

  return (
    <>
      <DexPage
        title={words.tabs.pokemon}
        steps={chrome.steps}
        panel={chrome.panel}
        covered={chrome.covered || over !== undefined}
        foot={
          <>
            <DexKey on={handpicked || undefined} disabled={left === 0} onClick={() => setOver('handpick')}>
              {keys.handpick}
            </DexKey>
            {chrome.said}
            {chrome.end}
          </>
        }
      >
        <div className="dn-campaign-pokemon">
          <div className="dn-dex-keys">
            <BarKey
              name={keys.generation}
              value={filters.generations.length === 0 ? words.all : [...filters.generations].sort((a, b) => a - b).join(', ')}
              lit={filters.generations.length > 0}
              onClick={() => setOver('generations')}
            />
            <CycleKey<ChoiceFilters['stage']> name={keys.evolution} options={STAGES.map((id) => ({ id, word: keys.evolutions[id] }))} value={filters.stage} rest="any" onChange={(stage) => set({ stage })} said={words.said} />
            <CycleKey<ChoiceFilters['legendary']>
              name={keys.legendary}
              options={LEGENDARIES.map((id) => ({ id, word: keys.legendaries[id] }))}
              value={filters.legendary}
              rest="any"
              onChange={(legendary) => set({ legendary })}
              said={words.said}
            />
            <CycleKey<TotalSide> name={keys.total} options={TOTAL_SIDES.map((id) => ({ id, word: keys.totals[id] }))} value={side} rest="any" onChange={(to) => setTotalTo(to, total)} said={words.said} />
            <BarKey
              name={keys.types}
              value={filters.types.length === 0 ? words.all : filters.types.length === 1 ? (types.find((type) => type.id === filters.types[0])?.name ?? filters.types[0]) : String(filters.types.length)}
              lit={filters.types.length > 0}
              onClick={() => setOver('types')}
            />
          </div>
          <div className="dn-campaign-pokemon__side">
            {/* How many Pokémon the filters and the handpick leave: said again when it changes, without taking the focus. */}
            <p className={`dn-campaign-pokemon__count${playable.length === 0 ? ' dn-campaign-pokemon__count--none' : ''}`} role="status" aria-label={keys.count(playable.length)}>
              {/* It turns as it changes, as every figure of the Pokédex does. */}
              <strong>
                <Flap shown={String(playable.length)}>{playable.length}</Flap>
              </strong>
              <span>{text.rules.species}</span>
            </p>
            <StepperBox
              short={keys.totalShort}
              name={keys.totalName}
              value={total}
              min={range.min}
              max={range.max}
              disabled={side === 'any'}
              onChange={(number) => {
                setTotal(number)
                setTotalTo(side, number)
              }}
              raiseLabel={messages.creation.raise(keys.totalName)}
              lowerLabel={messages.creation.lower(keys.totalName)}
            />
          </div>
        </div>
      </DexPage>

      <PickTray
        open={over === 'generations'}
        title={keys.generation}
        options={generations}
        picked={filters.generations.map(String)}
        onChange={(picked) => set({ generations: picked.map(Number) })}
        onClose={() => setOver(undefined)}
        about={(id) => ({ text: dex.species.found(everySpecies.filter((species) => generationOf(species.num) === Number(id)).length) })}
        none={{ word: words.all, said: keys.everyGeneration }}
        words={pickWords}
        still={still}
      />
      <PickTray
        open={over === 'types'}
        title={keys.types}
        options={types}
        picked={filters.types}
        onChange={(picked) => set({ types: picked })}
        onClose={() => setOver(undefined)}
        about={(id) => {
          const type = types.find((one) => one.id === id)
          if (!type) return undefined
          return {
            lead: (
              <p className="dn-dex-move-about__facts dn-dex-move-about__facts--full">
                <TypeLabel type={type.type} text={type.name} />
              </p>
            ),
            text: dex.species.found(everySpecies.filter((species) => species.types.some((one) => one.toLowerCase() === id)).length),
          }
        }}
        none={{ word: words.all, said: keys.everyType }}
        words={pickWords}
        still={still}
      />
      <Handpick
        open={over === 'handpick'}
        pack={pack}
        language={language}
        messages={messages}
        words={words}
        choice={draft.species}
        onChange={(species) => onChange({ species })}
        onClose={() => setOver(undefined)}
        still={still}
      />
    </>
  )
}
