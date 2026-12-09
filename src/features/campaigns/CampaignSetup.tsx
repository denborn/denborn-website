import { type ReactNode, useEffect, useId, useMemo, useState } from 'react'
import { CAMPAIGN_TAB_ICONS, itemSheetIcon } from '../../data/sprites'
import type { DataPack } from '../../data/types'
import { lookOf } from '../../domain/campaign-look'
import { type Language, useLanguage, useMessages } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { placeOf } from '../../scene3d/layout'
import type { CampaignDocument } from '../../shared/schema/campaign'
import type { WriteResult } from '../../storage/library'
import { DualScreen, ItemIconImage, OptionButton, Popup, Screen } from '../../ui'
import { DexKey, StepBar } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { PlaceWheel } from '../encounters/PlaceWheel'
import { useTitleAnimation } from '../options/title-animation'
import { CAMPAIGN_TOP, CampaignScene } from './CampaignScene'
import { IconWheel } from './IconWheel'
import { SetupCharacter } from './SetupCharacter'
import { type LookPick, SetupInfos } from './SetupInfos'
import { SetupObjects } from './SetupObjects'
import { SetupPokemon } from './SetupPokemon'
import { type CampaignDraft, NEW_CAMPAIGN, campaignFrom, draftOf, hasChanges, stateOf } from './campaign-draft'
import { type CampaignSetupWords, SETUP_TABS, type SetupTab } from './setup-words'
import './campaigns.css'

export interface CampaignSetupProps {
  pack: DataPack
  /** The campaign being changed, as this device keeps it; nothing for a new one. */
  before?: CampaignDocument | undefined
  newId: () => string
  /** Keeps the campaign on this device, or says why it cannot. */
  onSave: (campaign: CampaignDocument) => WriteResult
  /** The campaign was kept: the way back to where it shows. */
  onDone: (id: string) => void
  /** Leaves with nothing kept. */
  onLeave: () => void
  /** Told whenever the page starts or stops holding changes not saved yet. */
  onUnsaved?: ((unsaved: boolean) => void) | undefined
  /** Given while the page is being left some other way with changes not saved: the two answers to "leave without saving?". */
  leaving?: { stay: () => void; leave: () => void } | undefined
}

/** What every part of a campaign's making has in common. */
export interface SetupChrome {
  /** The bar of tabs, across the top. */
  steps: ReactNode
  /** The part's id, and the id of the tab that shows it. */
  panel: { id: string; tab: string }
  /** What has to be said before anything else: what is still to set. Nothing when all is well. */
  problem: ReactNode | undefined
  /** That, or else what the campaign's state is: a part with nothing of its own to say shows it along its foot. */
  said: ReactNode
  /** The way on: FINISH for a new campaign, SAVE for one being changed. */
  end: ReactNode
  /** The question on leaving, or a save that failed, is over the screen: nothing under it can be reached. */
  covered: boolean
}

export interface SetupTabProps {
  pack: DataPack
  language: Language
  messages: Messages
  words: CampaignSetupWords
  chrome: SetupChrome
  draft: CampaignDraft
  onChange: (changes: Partial<CampaignDraft>) => void
  /** Nothing moves by itself. */
  still: boolean
}

/**
 * A campaign being made, or changed, in a Pokédex (decisions 575 and 576).
 * The top screen is the place its pages show, with its cutscene and its name
 * as they are set; the bottom one is one of four parts, looked at in any
 * order: what it is called and looks like, its playable Pokémon, what its
 * characters start with, the objects it gives them. Everything but the name
 * has a value already, so that a name is all a new campaign needs. FINISH
 * keeps a new campaign and SAVE a changed one, a change of rule adding a
 * version of its rules; a save that fails is said over the screen, and
 * leaving with changes asks first.
 */
export function CampaignSetup({ pack, before, newId, onSave, onDone, onLeave, onUnsaved, leaving }: CampaignSetupProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.campaigns
  const words = text.setup
  const still = usePrefersReducedMotion()
  const titleOff = useTitleAnimation() === 'off'
  const own = useId()
  const [draft, setDraft] = useState<CampaignDraft>(() => (before ? draftOf(before, pack) : NEW_CAMPAIGN))
  const [tab, setTab] = useState<SetupTab>('infos')
  const [pick, setPick] = useState<LookPick>()
  const [asked, setAsked] = useState(false)
  const [notKept, setNotKept] = useState<Extract<WriteResult, { ok: false }>['reason']>()
  const { gaps, problems } = useMemo(() => stateOf(draft, pack), [draft, pack])
  const changed = useMemo(() => hasChanges(draft, before, pack), [draft, before, pack])
  const title = draft.name.trim() || text.newTitle
  useEffect(() => {
    onUnsaved?.(changed)
  }, [changed, onUnsaved])
  // The question on leaving: asked by the bar's arrow here, or by whatever else leaves the page (the browser's own way back).
  const question = leaving ?? (asked ? { stay: () => setAsked(false), leave: () => {
    // Answered: leaving is not asked about a second time.
    onUnsaved?.(false)
    onLeave()
  } } : undefined)

  const change = (changes: Partial<CampaignDraft>): void => {
    setDraft((was) => ({ ...was, ...changes }))
    setNotKept(undefined)
  }
  const save = (): void => {
    const made = campaignFrom(draft, before, pack, newId)
    if (!made) return
    const kept = onSave(made)
    if (kept.ok) onDone(made.id)
    else setNotKept(kept.reason)
  }

  const tabId = (id: SetupTab): string => `${own}-tab-${id}`
  const wrong = gaps.includes('name') ? words.nameless : gaps.includes('species') ? words.noSpecies : problems.length > 0 ? text.toFix : undefined
  const version = before?.rulesHistory.at(-1)?.version
  const problem = wrong === undefined ? undefined : (
    <p className="dn-dex-foot__said dn-dex-foot__said--problem" role="status">
      {wrong}
    </p>
  )
  const chrome: SetupChrome = {
    steps: (
      <StepBar
        label={words.tabsLabel}
        steps={SETUP_TABS.map((id) => ({ id, name: words.tabs[id], icon: <ItemIconImage icon={itemSheetIcon(CAMPAIGN_TAB_ICONS[id])} scale={0.75} />, done: false, open: true }))}
        current={tab}
        onStep={setTab}
        // Leaving with changes asks first.
        back={{ label: messages.creation.dex.leave, onBack: () => (changed ? setAsked(true) : onLeave()) }}
        tabs={{ ids: tabId, panel: `${own}-panel` }}
      />
    ),
    panel: { id: `${own}-panel`, tab: tabId(tab) },
    problem,
    said: problem ?? (
      <p className="dn-dex-foot__said" role="status">
        {before && changed ? text.unsaved : version === undefined ? '' : text.version(version)}
      </p>
    ),
    end: (
      <span className="dn-dex-foot__end">
        <DexKey shape="go" disabled={gaps.length > 0 || problems.length > 0 || (before !== undefined && !changed)} onClick={save}>
          {before ? words.save : words.finish}
        </DexKey>
      </span>
    ),
    covered: question !== undefined || notKept !== undefined,
  }
  const shared: SetupTabProps = { pack, language, messages, words, chrome, draft, onChange: change, still }
  const { look } = draft

  return (
    // The tabs' order gives the way their screens move; a wheel of the look is one step further than its tab.
    <DualScreen depth={SETUP_TABS.indexOf(tab) * 2 + (pick ? 1 : 0)}>
      <Screen key={CAMPAIGN_TOP} kind="scene" label={title}>
        <CampaignScene id={before?.id ?? 'new'} name={draft.name.trim()} look={look} still={still || titleOff} />
      </Screen>
      <Screen key={`${own} ${pick ?? tab}`} kind="dex" label={pick ? words.infos[pick] : words.tabs[tab]}>
        {pick === 'scene' ? (
          <PlaceWheel chosen={placeOf(look.scene)} onChoose={(scene) => change({ look: lookOf(scene, look.icon, look.cutscenes) })} onDone={() => setPick(undefined)} />
        ) : pick === 'icon' ? (
          <IconWheel
            pack={pack}
            language={language}
            messages={messages}
            words={words}
            chosen={look.icon}
            onChoose={(icon) => change({ look: lookOf(look.scene, icon, look.cutscenes) })}
            onDone={() => setPick(undefined)}
            still={still}
          />
        ) : tab === 'infos' ? (
          <SetupInfos {...shared} onPick={setPick} />
        ) : tab === 'pokemon' ? (
          <SetupPokemon {...shared} />
        ) : tab === 'character' ? (
          <SetupCharacter {...shared} />
        ) : (
          <SetupObjects {...shared} />
        )}
        <Popup
          open={question !== undefined}
          title={text.leave.question}
          onEscape={() => question?.stay()}
          keys={
            <>
              <OptionButton onClick={() => question?.leave()}>{text.leave.leave}</OptionButton>
              <OptionButton primary onClick={() => question?.stay()}>
                {text.leave.stay}
              </OptionButton>
            </>
          }
        />
        {/* A save that failed is said over the screen, as the games say what went wrong: too long for a line of the foot, and not to be missed. */}
        <Popup
          open={notKept !== undefined}
          title={notKept && messages.saving[notKept]}
          onEscape={() => setNotKept(undefined)}
          keys={
            <OptionButton primary onClick={() => setNotKept(undefined)}>
              {messages.creation.dex.ok}
            </OptionButton>
          }
        />
      </Screen>
    </DualScreen>
  )
}
