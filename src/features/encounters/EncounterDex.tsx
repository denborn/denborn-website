import { useEffect, useId, useState } from 'react'
import { DEFAULT_HOUR } from '../../data/battle-scene'
import { ENCOUNTER_TAB_ICONS, MISSING_SPRITE_URL, battleSpriteUrl, itemSheetIcon } from '../../data/sprites'
import type { DataPack } from '../../data/types'
import { STACK_MAX } from '../../domain/bag'
import { ENCOUNTER_WEATHERS, type EncounterWeather, changesTheFight } from '../../game-rules/encounter-weather'
import { LINE_MAX } from '../../game-rules/party'
import { moneyFor } from '../../game-rules/rewards'
import { useLanguage, useMessages } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { type OfferedScene, placeOf } from '../../scene3d/layout'
import type { BattleScene, Encounter } from '../../shared/schema/encounter'
import type { CampaignRules } from '../../shared/schema/rules'
import type { WriteResult } from '../../storage/library'
import { ArrowButton, DualScreen, ItemIconImage, OptionButton, PokemonIcon, Popup, Screen, ScrollingText, TextField, skyAt } from '../../ui'
import { BarKey, DexIcon, DexKey, DexPage, FreshRow, PAGE_WHEEL, StepBar, StepperBox, Tray, Wheel, WheelPage } from '../../ui/dex'
import { FightScene } from '../../ui/fight-scene'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { DEX } from '../creation/Creation'
import { RecapScreen } from '../creation/RecapScreen'
import { draftPokemon } from '../creation/draft'
import { StacksWheel } from '../pickers/StacksWheel'
import { EnemySteps } from './EnemySteps'
import { PlaceWheel } from './PlaceWheel'
import { ENEMY_STEPS, type EncounterAction, type EncounterDraft, type EnemyDraft, type EnemyStep, draftOfEncounter, encounterAfter, encounterOf, encounterState, hasChanges, newEncounter } from './encounter-draft'
import { recapOfEnemy } from './enemy-recap'
import './encounters.css'

/** The tabs of an encounter, in their order along the bar. */
export const ENCOUNTER_TABS = ['infos', 'bag', 'line'] as const
export type EncounterTab = (typeof ENCOUNTER_TABS)[number]

/** The words of an encounter's pages and of an enemy's steps: the dictionaries', handed down to the steps. */
export type EncounterDexWords = Messages['encounters']['dex']

export interface EncounterDexProps {
  pack: DataPack
  /** The campaign's rules in force: enemies are built under them. */
  rules: CampaignRules
  /** The place the campaign's pages show: where a new encounter starts. */
  place: string
  /** The encounter as the campaign keeps it; nothing for one not saved yet. */
  encounter: Encounter | undefined
  newId: () => string
  /** Keeps the encounter in its campaign, or says why the device cannot. */
  onSave: (encounter: Encounter) => WriteResult
  /** Takes the encounter out of its campaign: asked first here. */
  onRemove: () => void
  /** The encounter was kept: the way back to where it shows. */
  onDone: () => void
  /** Leaves with nothing kept. */
  onLeave: () => void
  /** Told whenever the page starts or stops holding changes not saved yet. */
  onUnsaved?: ((unsaved: boolean) => void) | undefined
  /** Given while the page is being left some other way with changes not saved: the two answers to "leave without saving?". */
  leaving?: { stay: () => void; leave: () => void } | undefined
}

const NAME_MAX = 60
/** The letters of the places on a line, from the left. */
const PLACES = 'ABCDEF'
/** The row that makes a new enemy, and the row of no weather: no enemy and no weather has an empty id. */
const FRESH = ''
const NO_WEATHER = ''

/** What is over the screen, or in its place: a wheel of the scene, a tray, a question. */
type Over = 'place' | 'weather' | 'search' | 'about' | 'leaving' | 'removing'

/**
 * An encounter prepared, in a Pokédex (decisions 575 and 582). The top screen
 * is where it is fought, as a fight will draw it, with the enemy looked at
 * where a foe stands. Three tabs, in any order: its name, its place, its hour
 * and its weather; the Bag its enemies fight with, each item with how many;
 * and its line, the enemies in the order they stand with the green way to a
 * new one, the one in the middle told beside the wheel with what is done to
 * it. An enemy is made, or changed, through the steps of a character's
 * creation (`EnemySteps`), the top screen then being the one a character's
 * creation has. SAVE keeps the encounter in its campaign; leaving with
 * changes asks first.
 */
export function EncounterDex({ pack, rules, place, encounter, newId, onSave, onRemove, onDone, onLeave, onUnsaved, leaving }: EncounterDexProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.encounters
  const words = text.dex
  const dex = messages.creation.dex
  const still = usePrefersReducedMotion()
  const own = useId()
  // A new encounter begins in its campaign's place: as it began, it holds nothing to keep yet.
  const [begun] = useState(() => newEncounter(place))
  const [draft, setDraft] = useState<EncounterDraft>(() => (encounter ? draftOfEncounter(encounter) : begun))
  const [tab, setTab] = useState<EncounterTab>('infos')
  const [over, setOver] = useState<Over>()
  const [making, setMaking] = useState<{ id: string; step: EnemyStep }>()
  const [looked, setLooked] = useState<string>()
  const [search, setSearch] = useState('')
  const [notKept, setNotKept] = useState<Extract<WriteResult, { ok: false }>['reason']>()
  // Each change is made to the encounter as the one before left it: a step that makes two at once loses neither.
  const act = (action: EncounterAction): void => setDraft((was) => encounterAfter(was, action, rules, pack))

  const state = encounterState(draft, rules, pack)
  const changed = hasChanges(draft, encounter, begun)
  useEffect(() => {
    onUnsaved?.(changed)
  }, [changed, onUnsaved])
  // The question on leaving: asked by the bar's arrow here, or by whatever else leaves the page (the browser's own way back).
  const question = leaving ?? (over === 'leaving' ? { stay: () => setOver(undefined), leave: () => {
    // Answered: leaving is not asked about a second time.
    onUnsaved?.(false)
    onLeave()
  } } : undefined)
  const save = (): void => {
    const made = encounterOf(draft, encounter?.id ?? newId(), rules)
    if (!made) return
    const kept = onSave(made)
    if (kept.ok) onDone()
    else setNotKept(kept.reason)
  }

  const { scene } = draft
  const scenePlace = placeOf(scene.background)
  const hour = scene.hour ?? DEFAULT_HOUR
  const weatherName = (each: EncounterWeather): string => `${changesTheFight(each) ? '*' : ''}${text.scene.weathers[each]}`
  const withWeather = (weather: EncounterWeather | undefined): BattleScene => ({ background: scene.background, ...(scene.hour === undefined ? {} : { hour: scene.hour }), ...(weather ? { weather } : {}) })
  const nameOf = (enemy: EnemyDraft): string => enemy.build.nickname.trim() || (draftPokemon(enemy.build, pack)?.name[language] ?? text.newEnemy)

  const rows = [...draft.enemies.map((enemy, at) => ({ id: enemy.id, name: nameOf(enemy), enemy, at })), ...(draft.enemies.length < LINE_MAX ? [{ id: FRESH, name: text.newEnemy, enemy: undefined, at: -1 }] : [])]
  const at = rows.find((row) => row.id === looked) ?? rows[0]
  const pending = (index: number): string | undefined => {
    const one = state.enemies[index]
    return one && one.gaps.length > 0 ? text.toChoose : one && one.problems.length > 0 ? text.toFix : undefined
  }
  const add = (): void => {
    const id = newId()
    act({ do: 'add', id })
    setLooked(id)
    setMaking({ id, step: 'species' })
  }

  // The enemy the scene shows where a foe stands: the one looked at on the line, else the first that has a species.
  const shown = [at?.enemy, ...draft.enemies].flatMap((enemy) => {
    const species = enemy && draftPokemon(enemy.build, pack)
    return enemy && species ? [{ enemy, species }] : []
  })[0]
  // The enemy being made. Asked from outside whether to leave (the browser's own way back), the question is asked over the
  // encounter's own tabs: an enemy's steps and the scene's wheels give way to them.
  const made = making && !leaving ? draft.enemies.find((enemy) => enemy.id === making.id) : undefined
  const wheel = leaving ? undefined : over === 'place' || over === 'weather' ? over : undefined

  const names: Record<EncounterTab, string> = { infos: words.infos, bag: text.bag, line: text.enemy.species }
  const tabId = (id: EncounterTab): string => `${own}-tab-${id}`
  const panel = `${own}-panel`
  const title = draft.name.trim() || text.newTitle
  const wrong = state.gaps.includes('name') ? words.nameless : state.gaps.includes('enemies') ? words.noEnemy : !state.ready ? text.toFix : undefined
  const covered = over === 'search' || over === 'about' || over === 'removing' || question !== undefined || notKept !== undefined
  const steps = (
    <StepBar
      label={words.tabsLabel}
      steps={ENCOUNTER_TABS.map((id) => ({ id, name: names[id], icon: <ItemIconImage icon={itemSheetIcon(ENCOUNTER_TAB_ICONS[id])} scale={0.75} />, done: false, open: true }))}
      current={tab}
      onStep={setTab}
      // Leaving with changes asks first.
      back={{ label: dex.leave, onBack: () => (changed ? setOver('leaving') : onLeave()) }}
      tabs={{ ids: tabId, panel }}
    />
  )
  const said = (
    <p className={`dn-dex-foot__said${wrong ? ' dn-dex-foot__said--problem' : ''}`} role="status">
      {wrong ?? (tab === 'infos' ? text.scene.hourHint(text.scene.hourText(hour), text.scene.light[skyAt(hour).veil ?? 'day']) : tab === 'bag' ? text.bagCount(draft.bag.length) : text.enemies(draft.enemies.length, LINE_MAX))}
    </p>
  )
  const foot = (
    <>
      {tab === 'bag' && (
        <DexKey on={search.trim() !== '' || undefined} onClick={() => setOver('search')}>
          {dex.species.searchKey}
        </DexKey>
      )}
      {tab !== 'line' && (
        <DexKey shape="square" aria-label={dex.about} onClick={() => setOver('about')}>
          {dex.aboutKey}
        </DexKey>
      )}
      {said}
      <span className="dn-dex-foot__end">
        <DexKey shape="go" disabled={!state.ready || !changed} onClick={save}>
          {words.save}
        </DexKey>
      </span>
    </>
  )

  return (
    // The tabs' order gives the way their screens move, a wheel of the scene one step further than its tab; an enemy's steps come after them all.
    <DualScreen depth={making && made ? ENCOUNTER_TABS.length * 2 + ENEMY_STEPS.indexOf(making.step) : ENCOUNTER_TABS.indexOf(tab) * 2 + (wheel ? 1 : 0)}>
      {made ? (
        <Screen key={DEX} kind="dex" label={nameOf(made)}>
          <RecapScreen pack={pack} recap={recapOfEnemy(made, draft.name, rules, pack)} language={language} messages={messages} />
        </Screen>
      ) : (
        <Screen key={`${own} scene`} kind="scene" label={title}>
          {/* The scene as a fight will draw it (decisions 515, 519, 521 to 523): its place at its hour under its weather. The camera rests. */}
          <FightScene
            place={scenePlace}
            hour={hour}
            weather={scene.weather ?? 'clear'}
            far={shown && { id: shown.enemy.id, url: battleSpriteUrl(shown.species, { female: shown.enemy.build.gender === 'F' }) ?? MISSING_SPRITE_URL, pose: 'standing' }}
            label={shown ? nameOf(shown.enemy) : text.scene.places[scenePlace]}
          />
        </Screen>
      )}
      {making && made ? (
        <Screen key={`${own} enemy ${making.step}`} kind="dex" label={nameOf(made)}>
          <EnemySteps
            pack={pack}
            rules={rules}
            language={language}
            messages={messages}
            words={words}
            enemy={made}
            step={making.step}
            onStep={(step) => setMaking({ id: made.id, step })}
            onBuild={(choice) => act({ do: 'build', id: made.id, choice })}
            onChange={(changes) => act({ do: 'enemy', id: made.id, changes })}
            onHold={(item) => act({ do: 'hold', id: made.id, item })}
            onDone={() => setMaking(undefined)}
          />
        </Screen>
      ) : wheel === 'place' ? (
        <Screen key={`${own} place`} kind="dex" label={text.scene.background}>
          <PlaceWheel chosen={scenePlace} onChoose={(background: OfferedScene) => act({ do: 'scene', scene: { ...scene, background } })} onDone={() => setOver(undefined)} />
        </Screen>
      ) : wheel === 'weather' ? (
        <Screen key={`${own} weather`} kind="dex" label={text.scene.weather}>
          <WheelPage
            title={text.scene.weather}
            rows={[{ id: NO_WEATHER, name: text.scene.noWeather }, ...ENCOUNTER_WEATHERS.map((each) => ({ id: each, name: weatherName(each) }))]}
            chosen={scene.weather ?? NO_WEATHER}
            onChoose={(id) => act({ do: 'scene', scene: withWeather(ENCOUNTER_WEATHERS.find((each) => each === id)) })}
            onDone={() => setOver(undefined)}
            words={{ back: messages.nav.back, done: text.done, chosen: text.scene.chosen }}
            still={still}
          />
        </Screen>
      ) : (
        <Screen key={`${own} ${tab}`} kind="dex" label={names[tab]}>
          <DexPage title={`${title} · ${names[tab]}`} steps={steps} foot={foot} covered={covered} panel={{ id: panel, tab: tabId(tab) }}>
            {tab === 'infos' && (
              <div className="dn-encounter-infos">
                <div className="dn-dex-keys">
                  <div className="dn-dex-field dn-encounter-infos__name">
                    <label className="dn-dex-field__label" htmlFor={`${own}-name`}>
                      {text.name}
                    </label>
                    <input id={`${own}-name`} className="dn-dex-field__input" type="text" value={draft.name} maxLength={NAME_MAX} placeholder={text.newTitle} autoComplete="off" enterKeyHint="done" onChange={(event) => act({ do: 'name', name: event.target.value })} />
                  </div>
                  <BarKey name={text.scene.background} value={text.scene.places[scenePlace]} onClick={() => setOver('place')} />
                  <BarKey name={text.scene.weather} value={scene.weather ? weatherName(scene.weather) : text.scene.noWeather} lit={scene.weather !== undefined} onClick={() => setOver('weather')} />
                  {/* Red, the colour of what cannot be undone: it asks first. Only an encounter that is kept, as it is kept, can be removed. */}
                  {encounter && !changed && (
                    <DexKey tone="red" large onClick={() => setOver('removing')}>
                      {text.remove}
                    </DexKey>
                  )}
                </div>
                <StepperBox short={words.hourShort} name={text.scene.hour} value={hour} min={0} max={23} onChange={(next) => act({ do: 'scene', scene: { ...scene, hour: next } })} raiseLabel={text.scene.later} lowerLabel={text.scene.earlier} />
              </div>
            )}
            {tab === 'bag' && (
              <StacksWheel
                pack={pack}
                language={language}
                stacks={draft.bag}
                onChange={(bag) => act({ do: 'bag', bag })}
                // Only items that do something from a Bag.
                offered={inABag}
                most={{ kinds: 100, ofEach: STACK_MAX }}
                search={search}
                words={{ list: text.bag, none: words.noItemFound, countShort: words.countShort, countName: words.countName, raise: messages.campaigns.oneMore, lower: messages.campaigns.fewer }}
                still={still}
              />
            )}
            {tab === 'line' && (
              <>
                <div className="dn-encounter-line__wheel">
                  <Wheel
                    label={text.enemy.species}
                    items={rows}
                    centred={at?.id}
                    onCentre={setLooked}
                    onPick={(id) => (id === FRESH ? add() : setMaking({ id, step: 'species' }))}
                    size={PAGE_WHEEL}
                    // A seventh has no place on the line: full, the wheel has its six enemies and no green row.
                    empty={null}
                    row={(row, lit) => {
                      if (!row.enemy) return <FreshRow lit={lit} word={dex.campaign.fresh} name={text.newEnemy} />
                      const species = draftPokemon(row.enemy.build, pack)
                      return (
                        <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                          <DexIcon>{species && <PokemonIcon num={species.iconCell} scale={0.75} />}</DexIcon>
                          {/* Its place on the line, its name, then its level. */}
                          <span className="dn-dex-bar__number">{PLACES.charAt(row.at)}</span>
                          <span className="dn-dex-bar__name">{lit ? <ScrollingText text={row.name} still={still} /> : row.name}</span>
                          <span className="dn-dex-bar__end">
                            {messages.battle.level} {row.enemy.level}
                          </span>
                          {pending(row.at) && <span className="dn-visually-hidden">({pending(row.at)})</span>}
                        </span>
                      )
                    }}
                  />
                </div>
                <div className="dn-encounter-line__panel" aria-live="polite">
                  {at?.enemy ? (
                    <>
                      <p className="dn-encounter-line__name">
                        <ScrollingText text={`${PLACES.charAt(at.at)} · ${at.name}`} still={still} />
                      </p>
                      {/* Its species, its level and its class on one line, going by where it is longer; or that something of it is still to choose or to fix. */}
                      <p className={`dn-encounter-line__said${pending(at.at) ? ' dn-encounter-line__said--pending' : ''}`}>
                        <ScrollingText text={pending(at.at) ?? text.enemyLine(draftPokemon(at.enemy.build, pack)?.name[language] ?? text.toChoose, at.enemy.level, text.enemy.classes[at.enemy.class])} still={still} />
                      </p>
                      <DexKey tone="blue" large onClick={() => setMaking({ id: at.enemy.id, step: 'species' })}>
                        {words.edit}
                      </DexKey>
                      {/* Along the line: a place to the left, a place to the right. */}
                      <div className="dn-dex-type-pick" role="group" aria-label={text.enemy.place(PLACES.charAt(at.at), draft.enemies.length)}>
                        <ArrowButton way="previous" label={text.enemy.moveLeft} disabled={at.at === 0} onClick={() => act({ do: 'move', id: at.enemy.id, by: -1 })} />
                        <span className="dn-dex-type-pick__shown" aria-hidden="true">
                          {PLACES.charAt(at.at)} / {PLACES.charAt(draft.enemies.length - 1)}
                        </span>
                        <ArrowButton way="next" label={text.enemy.moveRight} disabled={at.at === draft.enemies.length - 1} onClick={() => act({ do: 'move', id: at.enemy.id, by: 1 })} />
                      </div>
                      <DexKey tone="red" large aria-label={text.enemy.remove} onClick={() => act({ do: 'remove', id: at.enemy.id })}>
                        {text.removeYes}
                      </DexKey>
                    </>
                  ) : (
                    <>
                      <p className="dn-encounter-line__name">{text.newEnemy}</p>
                      <p className="dn-encounter-line__said">
                        <ScrollingText text={text.enemiesHint} still={still} />
                      </p>
                      <DexKey shape="go" large onClick={add}>
                        {text.new}
                      </DexKey>
                    </>
                  )}
                  <p className="dn-encounter-line__said dn-encounter-line__money">{text.money(moneyFor(draft.enemies))}</p>
                </div>
              </>
            )}
          </DexPage>

          <Tray open={over === 'search'} title={text.bagSearch} closeLabel={dex.close} onClose={() => setOver(undefined)}>
            <form
              className="dn-tray__form"
              onSubmit={(event) => {
                event.preventDefault()
                setOver(undefined)
              }}
            >
              <TextField label={text.bagSearch} value={search} onChange={setSearch} type="search" autoComplete="off" enterKeyHint="search" data-tray-first />
              <DexKey shape="go" onClick={() => setOver(undefined)}>
                {dex.ok}
              </DexKey>
            </form>
          </Tray>
          <Tray open={over === 'about'} title={names[tab]} closeLabel={dex.close} onClose={() => setOver(undefined)}>
            {tab === 'bag' ? (
              <p className="dn-tray__text">{text.bagHint}</p>
            ) : (
              <>
                <p className="dn-tray__text">
                  {text.name}: {text.nameHint}
                </p>
                <p className="dn-tray__text">{text.scene.hint}</p>
                <p className="dn-tray__text">{text.scene.weatherHint}</p>
                <p className="dn-tray__text">{text.expNote}</p>
              </>
            )}
          </Tray>
          <Popup
            open={question !== undefined}
            title={messages.campaigns.leave.question}
            onEscape={() => question?.stay()}
            keys={
              <>
                <OptionButton onClick={() => question?.leave()}>{messages.campaigns.leave.leave}</OptionButton>
                <OptionButton primary onClick={() => question?.stay()}>
                  {messages.campaigns.leave.stay}
                </OptionButton>
              </>
            }
          />
          <Popup
            open={over === 'removing'}
            title={text.removeQuestion}
            onEscape={() => setOver(undefined)}
            keys={
              <>
                <OptionButton onClick={onRemove}>{text.removeYes}</OptionButton>
                <OptionButton primary onClick={() => setOver(undefined)}>
                  {text.removeNo}
                </OptionButton>
              </>
            }
          />
          {/* A save that failed is said over the screen, as the games say what went wrong. */}
          <Popup
            open={notKept !== undefined}
            title={notKept && messages.saving[notKept]}
            onEscape={() => setNotKept(undefined)}
            keys={
              <OptionButton primary onClick={() => setNotKept(undefined)}>
                {dex.ok}
              </OptionButton>
            }
          />
        </Screen>
      )}
    </DualScreen>
  )
}

/** Whether an item does something from a Bag: the only ones an encounter's Bag takes. */
const inABag = (item: { bag?: unknown }): boolean => item.bag !== undefined
