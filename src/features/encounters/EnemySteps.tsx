import { type ReactNode, useMemo, useState } from 'react'
import { STEP_ICONS, itemSheetIcon } from '../../data/sprites'
import type { DataPack } from '../../data/types'
import { type EnemyStart, possibleStarts } from '../../domain/mega-and-gigantamax'
import { PP_UPS_MAX, maxPp } from '../../game-rules/pp'
import { RANKS, RANK_BASE, type Rank } from '../../game-rules/rewards'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import type { CampaignRules } from '../../shared/schema/rules'
import { answers } from '../../shared/text/plain'
import { ItemIconImage, ScrollingText } from '../../ui'
import { ANY, type About, BarKey, CycleKey, DexIcon, DexKey, DexLamp, DexPage, FilterWheel, StepBar, StepperBox, Tray } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { classWords } from '../classes/class-text'
import { CombatStep } from '../creation/CombatStep'
import type { StepChrome } from '../creation/Creation'
import { IdentityTop } from '../creation/IdentityStep'
import { MovesStep } from '../creation/MovesStep'
import { SpeciesStep } from '../creation/SpeciesStep'
import { TrainingStep } from '../creation/TrainingStep'
import { type DraftChoice, draftPokemon, identityProblems } from '../creation/draft'
import type { EncounterDexWords } from './EncounterDex'
import { ENEMY_STEPS, type EnemyDraft, type EnemyStep, enemyContext, enemyStepStates } from './encounter-draft'

const LEVEL_MAX = 100
/** How far the second pair of keys moves an enemy's level. */
const LEVEL_STEP = 10

/** The icons of an enemy's steps: creation's own, and for what only an enemy has the Oran Berry of the step it stands for, the items'. */
const ENEMY_STEP_ICONS: Record<EnemyStep, number> = { species: STEP_ICONS.species, identity: STEP_ICONS.identity, combat: STEP_ICONS.combat, training: STEP_ICONS.training, moves: STEP_ICONS.moves, fight: STEP_ICONS.items }

export interface EnemyStepsProps {
  pack: DataPack
  /** The campaign's rules in force: an enemy is built under them, at its own level. */
  rules: CampaignRules
  language: Language
  messages: Messages
  words: EncounterDexWords
  enemy: EnemyDraft
  step: EnemyStep
  onStep: (step: EnemyStep) => void
  /** A choice of a character's creation, made for the enemy. */
  onBuild: (choice: DraftChoice) => void
  /** What only an enemy has. */
  onChange: (changes: Partial<Omit<EnemyDraft, 'id' | 'build'>>) => void
  /** The one item it holds, or none: any item a Pokémon can hold (decision 132). */
  onHold: (item: string | undefined) => void
  /** Back to the encounter's line. */
  onDone: () => void
}

/**
 * An enemy made, or changed, through the steps of a character's creation
 * (decision 582): its Pokémon, who it is, its Ability, its nature and TV, its
 * moves; with its level where a character has its roleplay attributes, its PP
 * Ups among its moves, and last, where a character takes its items, what it
 * holds, how it starts a fight, its class and what happens to it at 0 HP. Its
 * species comes first; after it every step is open, in any order. The bar's
 * arrow, and DONE on the last step, go back to the encounter's line: nothing
 * is kept until the encounter is saved.
 */
export function EnemySteps({ pack, rules, language, messages, words, enemy, step, onStep, onBuild, onChange, onHold, onDone }: EnemyStepsProps) {
  const text = messages.creation
  const states = enemyStepStates(enemy, rules, pack)
  // Remade only when the enemy's level or the rules change: the steps under it work lists out of it.
  const context = useMemo(() => enemyContext(rules, pack, enemy.level), [rules, pack, enemy.level])
  const names: Record<EnemyStep, string> = { ...text.dex.stepNames, fight: words.steps.fight }
  const next = ENEMY_STEPS[ENEMY_STEPS.indexOf(step) + 1]
  const goOn = (): void => (next ? onStep(next) : onDone())
  const chrome: StepChrome = {
    steps: (
      <StepBar
        label={words.steps.label}
        current={step}
        onStep={onStep}
        back={{ label: words.steps.back, onBack: onDone }}
        steps={ENEMY_STEPS.map((id) => ({ id, name: names[id], icon: <ItemIconImage icon={itemSheetIcon(ENEMY_STEP_ICONS[id])} scale={0.75} />, done: states[id].done, open: states[id].open }))}
      />
    ),
    next: (
      <span className="dn-dex-foot__end">
        <DexKey shape="go" disabled={!states[step].done} onClick={goOn}>
          {next ? text.next : messages.encounters.done}
        </DexKey>
      </span>
    ),
    onNext: goOn,
  }
  const shared = { pack, language, messages, chrome }
  const { build } = enemy

  switch (step) {
    case 'species':
      return (
        <SpeciesStep
          {...shared}
          rules={context.rules}
          draft={build}
          onChoose={(species) => onBuild({ choose: 'species', species })}
          // The game master's enemies may be fused forms: no partner is asked of an enemy (decision 431).
          forms={{
            fusions: true,
            onChoose: (species, form) => {
              onBuild({ choose: 'species', species })
              onBuild({ choose: 'form', form })
            },
          }}
        />
      )
    case 'identity':
      return <EnemyIdentityStep {...shared} words={words} context={context} enemy={enemy} onBuild={onBuild} onChange={onChange} />
    case 'combat':
      return <CombatStep {...shared} draft={build} onChoose={onBuild} />
    case 'training':
      return <TrainingStep {...shared} rules={context.rules} draft={build} grown={{ level: enemy.level }} onChoose={onBuild} />
    case 'moves':
      return <EnemyMovesStep {...shared} words={words} context={context} enemy={enemy} onBuild={onBuild} onChange={onChange} />
    case 'fight':
      return <EnemyFightStep {...shared} enemy={enemy} onChange={onChange} onHold={onHold} />
  }
}

interface EnemyStepProps {
  pack: DataPack
  language: Language
  messages: Messages
  chrome: StepChrome
  enemy: EnemyDraft
  onBuild: (choice: DraftChoice) => void
  onChange: (changes: Partial<Omit<EnemyDraft, 'id' | 'build'>>) => void
}

/**
 * Who an enemy is: its name and its sex, as a character's, and its level in a box where a character has its roleplay
 * attributes. An enemy may go without a name of its own: it then goes by its species'.
 */
function EnemyIdentityStep({ pack, language, messages, chrome, words, context, enemy, onBuild, onChange }: EnemyStepProps & { words: EncounterDexWords; context: ReturnType<typeof enemyContext> }) {
  const text = messages.creation
  const own = messages.encounters.enemy
  const [about, setAbout] = useState(false)
  const { build } = enemy
  const nameProblem = build.nickname.trim() === '' ? undefined : identityProblems(build, context).nickname
  return (
    <>
      <DexPage
        title={text.identity.title}
        steps={chrome.steps}
        covered={about}
        foot={
          <>
            <DexKey shape="square" aria-label={text.dex.about} onClick={() => setAbout(true)}>
              {text.dex.aboutKey}
            </DexKey>
            <p className={`dn-dex-foot__said${nameProblem ? ' dn-dex-foot__said--problem' : ''}`} role="status">
              {nameProblem ? text.identity.nicknameProblem[nameProblem] : ''}
            </p>
            {chrome.next}
          </>
        }
      >
        <div className="dn-dex-identity dn-dex-split">
          <IdentityTop pack={pack} language={language} messages={messages} draft={build} invalid={nameProblem !== undefined} onChoose={onBuild} />
          <div className="dn-enemy-level">
            <StepperBox
              short={words.levelShort}
              name={own.level}
              value={enemy.level}
              min={1}
              max={LEVEL_MAX}
              onChange={(level) => onChange({ level })}
              raiseLabel={own.raiseLevel}
              lowerLabel={own.lowerLevel}
              ends={{ most: text.dex.most, least: text.dex.least }}
              bigStep={{ by: LEVEL_STEP, raiseLabel: text.raiseBy(own.level, LEVEL_STEP), lowerLabel: text.lowerBy(own.level, LEVEL_STEP) }}
            />
          </div>
        </div>
      </DexPage>
      <Tray open={about} title={text.dex.stepNames.identity} closeLabel={text.dex.close} onClose={() => setAbout(false)}>
        <p className="dn-tray__text">{own.levelHint}</p>
      </Tray>
    </>
  )
}

/** An enemy's moves, chosen as a character's are, with the PP Ups they were given behind a key of the foot (decision 3). */
function EnemyMovesStep({ pack, language, messages, chrome, words, context, enemy, onBuild, onChange }: EnemyStepProps & { words: EncounterDexWords; context: ReturnType<typeof enemyContext> }) {
  const text = messages.creation
  const own = messages.encounters.enemy
  const still = usePrefersReducedMotion()
  const [giving, setGiving] = useState(false)
  const { build } = enemy
  const given = Object.values(enemy.ppUps).reduce((sum, ups) => sum + ups, 0)
  return (
    <>
      <MovesStep
        pack={pack}
        language={language}
        messages={messages}
        chrome={chrome}
        context={context}
        draft={build}
        onChoose={onBuild}
        covered={giving}
        lead={
          <DexKey on={given > 0 || undefined} disabled={build.moves.length === 0} onClick={() => setGiving(true)}>
            {words.ppUps}
          </DexKey>
        }
      />
      <Tray open={giving} title={own.ppUps} closeLabel={text.dex.close} onClose={() => setGiving(false)}>
        <div className="dn-enemy-pp">
          <p className="dn-tray__text">{own.ppUpsHint}</p>
          <div className="dn-enemy-pp__boxes">
            {build.moves.map((id) => {
              const move = pack.moves[id]
              const name = move?.name[language] ?? id
              const ups = enemy.ppUps[id] ?? 0
              const most = move ? maxPp(move.pp, ups, move.fixedPp) : undefined
              return (
                <div key={id} className="dn-enemy-pp__move">
                  <StepperBox
                    short={name}
                    name={own.ppUps}
                    value={ups}
                    min={0}
                    // A move whose PP cannot be raised takes none; one that was given some anyway can only lose them.
                    max={move?.fixedPp ? ups : PP_UPS_MAX}
                    disabled={move?.fixedPp === true && ups === 0}
                    onChange={(to) => onChange({ ppUps: { ...enemy.ppUps, [id]: to } })}
                    raiseLabel={own.raisePpUps(name)}
                    lowerLabel={own.lowerPpUps(name)}
                  />
                  {/* The PP that gives it: its own, or more in their place. */}
                  {move && most !== undefined && (
                    <p className="dn-enemy-pp__said">
                      <ScrollingText text={own.ppWith(move.pp, most)} still={still} />
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </Tray>
    </>
  )
}

/** What is over the last step: the item it holds on its wheel, or what each key means. */
type FightOver = 'held' | 'about'

/**
 * What only an enemy has in a fight (decisions 132 to 134, 559 and 560), where a character's creation takes its items: the
 * one item it holds, chosen on a wheel; how it starts every fight, among what the engine lets it start as with what it
 * holds and knows; its rank, which sets what it pays; and whether at 0 HP it faints or agonizes as a character does.
 */
function EnemyFightStep({ pack, language, messages, chrome, enemy, onChange, onHold }: Omit<EnemyStepProps, 'onBuild'> & { onHold: (item: string | undefined) => void }) {
  const text = messages.creation
  const own = messages.encounters.enemy
  // "Rank" is not in the dictionaries yet (decision 664).
  const { rank } = classWords(language)
  const still = usePrefersReducedMotion()
  const [over, setOver] = useState<FightOver>()
  const [search, setSearch] = useState('')
  const { build } = enemy
  const held = build.heldItem
  const said = (name: string, word: string): string => `${name}: ${word}`

  // Only what the engine lets it start as, with what it holds and knows; what it was set to stays offered, to be seen wrong.
  const engineSpecies = draftPokemon(build, pack)?.engineSpecies ?? build.species ?? ''
  const possible = possibleStarts(pack, { species: build.species ?? '', heldItem: held, moves: build.moves.map((id) => ({ id })) }, engineSpecies)
  const starts: ('asItIs' | EnemyStart)[] = ['asItIs', ...possible, ...(enemy.start && !possible.includes(enemy.start) ? [enemy.start] : [])]

  const holdable = useMemo(
    () =>
      Object.values(pack.items)
        .filter((item) => item.holdable)
        .map((item) => ({ id: item.id, name: item.name[language], item }))
        .sort((a, b) => a.name.localeCompare(b.name, language)),
    [pack, language],
  )
  const options = [...(search.trim() === '' ? [{ id: ANY, name: own.nothing, item: undefined }] : []), ...holdable.filter((option) => answers(option.name, search))]
  const hold = (id: string | undefined): void => {
    onHold(id === undefined || id === ANY ? undefined : id)
    setOver(undefined)
  }
  const aboutItem = (id: string): About | undefined => {
    const item = pack.items[id]
    return item && { text: item.description[language] }
  }
  const hints: ReactNode = (
    <div className="dn-enemy-about" tabIndex={0}>
      <p className="dn-tray__text">
        {own.startsAs}: {own.starts[enemy.start ?? 'asItIs'].hint} {own.startsNone}
      </p>
      <p className="dn-tray__text">
        {rank.word}: {rank.hint}
      </p>
      <p className="dn-tray__text">
        {own.atZero}: {(enemy.agony ? own.agonizes : own.faints).hint}
      </p>
    </div>
  )

  return (
    <>
      <DexPage
        title={own.held}
        steps={chrome.steps}
        covered={over !== undefined}
        foot={
          <>
            <DexKey shape="square" aria-label={text.dex.about} onClick={() => setOver('about')}>
              {text.dex.aboutKey}
            </DexKey>
            {/* What its rank pays at its level: said again when either changes. */}
            <p className="dn-dex-foot__said" role="status">
              <ScrollingText text={own.classPays(enemy.level * RANK_BASE[enemy.rank])} still={still} />
            </p>
            {chrome.next}
          </>
        }
      >
        <div className="dn-enemy-fight">
          <BarKey name={own.held} value={held ? (pack.items[held]?.name[language] ?? held) : own.nothing} lit={held !== undefined} onClick={() => setOver('held')} />
          <CycleKey<'asItIs' | EnemyStart>
            name={own.startsAs}
            options={starts.map((id) => ({ id, word: own.starts[id].name }))}
            value={enemy.start ?? 'asItIs'}
            rest="asItIs"
            disabled={starts.length < 2}
            onChange={(start) => onChange({ start: start === 'asItIs' ? undefined : start })}
            said={said}
          />
          <CycleKey<Rank> name={rank.word} options={RANKS.map((id) => ({ id, word: own.classes[id] }))} value={enemy.rank} rest="minion" onChange={(to) => onChange({ rank: to })} said={said} />
          <CycleKey<'faints' | 'agonizes'>
            name={own.atZero}
            options={[
              { id: 'faints', word: own.faints.name },
              { id: 'agonizes', word: own.agonizes.name },
            ]}
            value={enemy.agony ? 'agonizes' : 'faints'}
            rest="faints"
            onChange={(at) => onChange({ agony: at === 'agonizes' })}
            said={said}
          />
        </div>
      </DexPage>

      <Tray open={over === 'held'} title={own.held} closeLabel={text.dex.close} onClose={() => setOver(undefined)}>
        <FilterWheel
          label={own.held}
          bar={
            <div className="dn-dex-move-look dn-enemy-held-look">
              <input className="dn-dex-field__input dn-dex-move-look__name" type="search" aria-label={own.heldSearch} placeholder={own.heldSearch} value={search} autoComplete="off" enterKeyHint="search" onChange={(event) => setSearch(event.target.value)} />
            </div>
          }
          size={{ height: 94, row: 24 }}
          none={messages.creation.items.nothing}
          options={options}
          start={held ?? ANY}
          isKept={(id) => id === (held ?? ANY)}
          about={aboutItem}
          still={still}
          onPress={hold}
          row={(option, lit) => (
            <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
              <DexIcon>{option.item && <ItemIconImage icon={option.item.icon} scale={0.75} />}</DexIcon>
              <DexLamp on={option.id === (held ?? ANY)} />
              <span className="dn-dex-bar__name">{option.name}</span>
            </span>
          )}
          keys={(id) => (
            <DexKey shape="go" onClick={() => hold(id)}>
              {text.dex.ok}
            </DexKey>
          )}
        />
      </Tray>
      <Tray open={over === 'about'} title={own.held} closeLabel={text.dex.close} onClose={() => setOver(undefined)}>
        {hints}
      </Tray>
    </>
  )
}
