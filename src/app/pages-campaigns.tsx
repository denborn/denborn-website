/**
 * A game master's pages: campaigns, their encounters, and the session being
 * hosted with its fights. Fetched when one of them is first opened.
 */
import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { usePack } from '../data/use-pack'
import { formChangeOffers } from '../domain/form-change'
import { GmBattle } from '../features/battle/GmBattle'
import { RewardsScreen } from '../features/battle/RewardsScreen'
import { prepareFight } from '../features/battle/prepare-fight'
import { CAMPAIGN_TABS, CampaignDex, type CampaignTab } from '../features/campaigns/CampaignDex'
import { CampaignImport } from '../features/campaigns/CampaignImport'
import { CampaignSelection } from '../features/campaigns/CampaignSelection'
import { CampaignSetup } from '../features/campaigns/CampaignSetup'
import { RemoveCampaign } from '../features/campaigns/RemoveCampaign'
import { readIncomingCampaign } from '../features/campaigns/incoming-campaign'
import { EncounterDex } from '../features/encounters/EncounterDex'
import { withEncounter, withoutEncounter } from '../features/encounters/encounter-draft'
import { DEN, DenScreen } from '../features/home/DenScreen'
import { FormOfferScreen } from '../features/progress/FormOfferScreen'
import { GrantScreen } from '../features/progress/GrantScreen'
import { HostHub } from '../features/session/HostHub'
import { MusicScreen, wheelTracks } from '../features/session/MusicScreen'
import { useMessages } from '../i18n'
import { placeOf } from '../scene3d/layout'
import { useSoundList } from '../sound/list'
import { saveToDevice, textOfPickedFile } from '../storage/browser'
import { campaignFile, storedCampaignFile } from '../storage/files'
import { newId } from '../storage/ids'
import { DualScreen, OptionButton, Screen, StepHeader } from '../ui'
import { isForCharacter } from './campaign-for-character'
import { copyText } from './clipboard'
import { useHosting } from './hosting'
import { useGoBack } from './go-back'
import { useLibrary } from './library-store'
import { useUnsavedGuard } from './unsaved-guard'
import { usePageTitle } from './page-title'

/** Where the campaigns' carousel is told which campaign to show as it comes: the one just left, or just made. */
const showing = (id: string): { state: { shown: string } } => ({ state: { shown: id } })

/** The campaigns this device keeps, on their carousel (decision 572). */
export function CampaignsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const pack = usePack()
  const library = useLibrary()
  // The one shown: the campaign the game master comes back from, when there is one.
  const [shown, setShown] = useState((location.state as { shown?: string } | null)?.shown)
  usePageTitle(useMessages().campaigns.title)
  return (
    <CampaignSelection
      pack={pack}
      entries={library.campaigns()}
      shown={shown}
      onShow={setShown}
      onBack={() => void navigate('/')}
      onNew={() => void navigate('/campaigns/new')}
      onImport={() => void navigate('/campaigns/import')}
      onOpen={(id) => void navigate(`/campaigns/${id}`)}
      onHost={(id) => void navigate(`/campaigns/${id}/session`)}
    />
  )
}

export function ImportCampaignPage() {
  const navigate = useNavigate()
  const pack = usePack()
  const library = useLibrary()
  usePageTitle(useMessages().campaigns.importing.title)
  return (
    <CampaignImport
      pack={pack}
      read={(text) => readIncomingCampaign(text, pack, library.campaigns())}
      textOfFile={textOfPickedFile}
      onKeep={(campaign) => library.saveCampaign(campaign)}
      onOpen={(id) => void navigate(`/campaigns/${id}`)}
      onBack={() => void navigate('/campaigns')}
    />
  )
}

export function RemoveCampaignPage() {
  const navigate = useNavigate()
  const library = useLibrary()
  const messages = useMessages()
  const { id } = useParams()
  const entry = library.campaigns().find((stored) => stored.id === id)
  const campaign = entry?.read.ok ? entry.read.value : undefined
  usePageTitle(campaign ? messages.campaigns.removal.title(campaign.name) : messages.campaigns.removal.titleUnreadable)

  if (!entry) return <CampaignUnavailable message={messages.campaigns.missing} />
  return (
    <RemoveCampaign
      name={campaign?.name}
      // Its file as the app writes it when it can be read; otherwise what is kept, exactly as it is stored.
      onSaveFile={() => saveToDevice(campaign ? campaignFile(campaign) : storedCampaignFile(entry))}
      onRemove={() => {
        library.removeCampaign(entry.id)
        // The list takes this page's place: going back does not return to a question already answered.
        void navigate('/campaigns', { replace: true })
      }}
      onKeep={() => void navigate(`/campaigns/${entry.id}`)}
    />
  )
}

interface CampaignUnavailableProps {
  message: string
  /** Given when the device does keep something under that id: it can leave as a file and be removed. */
  onSaveFile?: () => void
  onRemove?: () => void
}

/** In a campaign's place when there is none to show: why, and for an entry that cannot be read, its file and the way to remove it. */
function CampaignUnavailable({ message, onSaveFile, onRemove }: CampaignUnavailableProps) {
  const navigate = useNavigate()
  const messages = useMessages()
  return (
    <DualScreen>
      <DenScreen key={DEN} label={messages.campaigns.title} />
      <Screen kind="menu" label={messages.campaigns.title} scrolls>
        <StepHeader title={messages.campaigns.title} />
        <div className="dn-stack">
          <p className="dn-note dn-note--error">{message}</p>
          {onSaveFile && (
            <div className="dn-row">
              <OptionButton primary onClick={onSaveFile}>
                {messages.campaigns.saveFile}
              </OptionButton>
            </div>
          )}
          {onRemove && (
            <div className="dn-row">
              <OptionButton onClick={onRemove}>{messages.campaigns.remove}</OptionButton>
            </div>
          )}
        </div>
        <div className="dn-foot">
          <OptionButton data-sound="back" onClick={() => void navigate('/campaigns')}>{messages.nav.back}</OptionButton>
        </div>
      </Screen>
    </DualScreen>
  )
}

/** A campaign being made at /campaigns/new, or changed at /campaigns/<id>/edit (decisions 576 and the EDIT key of 581). */
export function CampaignSetupPage() {
  const navigate = useNavigate()
  const pack = usePack()
  const library = useLibrary()
  const messages = useMessages()
  const { id } = useParams()
  const [search] = useSearchParams()
  const guard = useUnsavedGuard()
  const entry = id === undefined ? undefined : library.campaigns().find((stored) => stored.id === id)
  const campaign = entry?.read.ok ? entry.read.value : undefined
  // Made from character creation: finishing it goes back there (decision 299).
  const forCharacter = id === undefined && isForCharacter(search)
  usePageTitle(campaign?.name ?? messages.campaigns.newTitle)

  if (id !== undefined && !campaign) return <CampaignUnavailable message={entry ? messages.campaigns.unreadable : messages.campaigns.missing} />
  return (
    <CampaignSetup
      // Another campaign is another page: what was being set is not carried over.
      key={id ?? 'new'}
      pack={pack}
      before={campaign}
      newId={newId}
      onSave={(made) => {
        const kept = library.saveCampaign(made)
        // Nothing is left to lose: leaving a campaign just saved is not asked about.
        if (kept.ok) guard.onUnsaved(false)
        return kept
      }}
      // A new one goes back to the campaigns, shown there; a changed one to its sheet. Neither way does Back return to its making.
      onDone={(made) => {
        if (forCharacter) void navigate(`/characters/new/${made}`, { replace: true })
        else if (id === undefined) void navigate('/campaigns', { replace: true, ...showing(made) })
        else void navigate(`/campaigns/${id}`, { replace: true })
      }}
      onLeave={() => void navigate(forCharacter ? '/characters/new' : id === undefined ? '/campaigns' : `/campaigns/${id}`)}
      onUnsaved={guard.onUnsaved}
      leaving={guard.leaving}
    />
  )
}

const isTab = (value: string | null): value is CampaignTab => CAMPAIGN_TABS.some((tab) => tab === value)

/** A campaign's sheet, at /campaigns/<id> (decision 581). The tab it opens on may be named in the address. */
export function CampaignPage() {
  const navigate = useNavigate()
  const pack = usePack()
  const library = useLibrary()
  const messages = useMessages()
  const { id } = useParams()
  const [search] = useSearchParams()
  const entry = id === undefined ? undefined : library.campaigns().find((stored) => stored.id === id)
  const campaign = entry?.read.ok ? entry.read.value : undefined
  const asked = search.get('tab')
  // The code of the session of this campaign going on from this device, if there is one.
  const hostedCode = useHosting((state) => (state.hosted && state.hosted.campaignId === id ? state.hosted.code : undefined))
  usePageTitle(campaign?.name ?? messages.campaigns.title)

  const remove = (): void => void navigate(`/campaigns/${id ?? ''}/remove`)
  if (!campaign || id === undefined) {
    if (!entry) return <CampaignUnavailable message={messages.campaigns.missing} />
    return <CampaignUnavailable message={messages.campaigns.unreadable} onSaveFile={() => saveToDevice(storedCampaignFile(entry))} onRemove={remove} />
  }

  return (
    <CampaignDex
      // Another campaign is another sheet: the tab looked at is not carried over.
      key={id}
      pack={pack}
      campaign={campaign}
      origin={window.location.origin}
      hosting={hostedCode}
      opening={isTab(asked) ? asked : undefined}
      onBack={() => void navigate('/campaigns', showing(id))}
      onHost={() => void navigate(`/campaigns/${id}/session`)}
      onCopy={copyText}
      onSaveFile={() => saveToDevice(campaignFile(campaign))}
      onEdit={() => void navigate(`/campaigns/${id}/edit`)}
      onRemove={remove}
      onEncounter={(encounter) => void navigate(`/campaigns/${id}/encounters/${encounter ?? 'new'}`)}
    />
  )
}

/** The game master hosting a session of a campaign. The session itself lives above the pages (hosting.ts): leaving this one does not leave the players (decision 143). */
export function HostSessionPage() {
  const navigate = useNavigate()
  const pack = usePack()
  const library = useLibrary()
  const messages = useMessages()
  const { id } = useParams()
  const goBack = useGoBack()
  const [search, setSearch] = useSearchParams()
  const hosting = useHosting()
  /** During a fight: whether the session's own screen is shown in the console's place. */
  const [sessionShown, setSessionShown] = useState(false)
  /** The character whose sheet the game master last changed by hand: said once back on the session's screen. */
  const [granted, setGranted] = useState<string>()
  /** The character whose player was just offered forms (decision 389), said on the session's screen. */
  const [formsOfferedTo, setFormsOfferedTo] = useState<string>()
  /** During a fight: whether its end, with its rewards, is being set. */
  const [ending, setEnding] = useState(false)
  const soundList = useSoundList()
  const entry = library.campaigns().find((stored) => stored.id === id)
  const campaign = entry?.read.ok ? entry.read.value : undefined
  usePageTitle(campaign?.name ?? messages.campaigns.title)

  useEffect(() => {
    if (id !== undefined) useHosting.getState().start(id, pack)
  }, [id, pack])
  // A fight may be launched at any moment of the session: what it needs is fetched now, not as it starts (decision 527), the
  // places of the campaign's encounters among it (decision 531), and those of encounters prepared meanwhile.
  const places = [...new Set(campaign?.encounters.map((encounter) => placeOf(encounter.scene?.background)) ?? [])].sort().join(' ')
  useEffect(() => prepareFight(places.split(' ').filter((place) => place !== '').map(placeOf)), [places])

  if (!campaign || id === undefined) return <CampaignUnavailable message={messages.campaigns.missing} />
  const hosted = hosting.hosted?.campaignId === id ? hosting.hosted : undefined
  // Hosting starts just after the page is first drawn.
  if (!hosted) return null
  const here = `/campaigns/${id}/session`
  const { session, table } = hosted.view

  // While a fight is on, this is its console; the session's own screen (the code, who asks to come in) is one tap away.
  const defaults = table && ending ? hosting.rewards() : undefined
  if (table && defaults) {
    return (
      <RewardsScreen
        pack={pack}
        encounter={table.encounter.name}
        outcome={table.outcome ? messages.battle.choosing.over[table.outcome] : undefined}
        party={session.party.map((member) => member.character)}
        defaults={defaults}
        onAward={(awards) => {
          hosting.closeFight(awards)
          setEnding(false)
          setSessionShown(false)
        }}
        onBack={() => setEnding(false)}
      />
    )
  }
  // The game master's music for the players (decision 456): the session's, or the fight's while one is on.
  const musicFor = search.get('music') === 'fight' && table ? 'fight' : search.get('music') === 'session' ? 'session' : undefined
  if (musicFor && soundList) {
    return (
      <MusicScreen
        tracks={wheelTracks(soundList)}
        playing={musicFor === 'fight' ? (session.music?.fight ?? soundList.defaults.wild) : (session.music?.session ?? soundList.defaults.session)}
        fight={musicFor === 'fight'}
        onPlay={(pick) => {
          hosting.music(pick, musicFor)
        }}
        onBack={() => goBack(() => setSearch({}, { replace: true }))}
      />
    )
  }
  if (table && !sessionShown) {
    const there = new Set(session.party.filter((member) => member.present).map((member) => member.character.id))
    return (
      <GmBattle
        pack={pack}
        table={table}
        // A player who left mid-fight still has a Pokémon on the line: the campaign's own copy names it.
        party={[...session.party.map((member) => member.character), ...session.campaign.characters]}
        away={table.combatants.filter((combatant) => combatant.side === 'players' && !there.has(combatant.id)).map((combatant) => combatant.id)}
        onCommand={hosting.command}
        onEnd={() => setEnding(true)}
        onSession={() => setSessionShown(true)}
        sessionLabel={messages.session.host.toSession}
        latency={hosted.latency}
        music={session.music?.fight}
        onMusic={soundList ? () => setSearch({ music: 'fight' }) : undefined}
        startSeen={hosted.fightStartSeen}
      />
    )
  }
  // The forms the game master offers a character of the party have a screen of their own, outside a fight (decision 389).
  const offering = table ? undefined : session.party.find((member) => member.character.id === search.get('forms'))
  if (offering) {
    const done = (): void => goBack(() => setSearch({}, { replace: true }))
    return (
      <FormOfferScreen
        key={offering.character.id}
        pack={pack}
        character={offering.character}
        offers={formChangeOffers(offering.character, pack, { teammates: session.party.filter((other) => other !== offering).map((other) => other.character) })}
        onOffer={(forms) => {
          if (hosting.offerForms(offering.character.id, forms.map((form) => form ?? null)) === undefined) setFormsOfferedTo(offering.character.nickname)
          done()
        }}
        onBack={done}
      />
    )
  }
  // What the game master gives a character of the party or takes from it has a screen of its own, outside a fight.
  const receiving = table ? undefined : session.party.find((member) => member.character.id === search.get('grant'))?.character
  if (receiving) {
    return (
      <GrantScreen
        // Another character is another screen: what was being set for the first is not carried over.
        key={receiving.id}
        pack={pack}
        character={receiving}
        onGrant={(grant) => hosting.grant(receiving.id, grant)}
        onDone={(given) => {
          if (given) setGranted(receiving.nickname)
          // Back to the session's screen it was opened from, when it is in this visit's history.
          goBack(() => setSearch({}, { replace: true }))
        }}
      />
    )
  }
  return (
    <HostHub
      pack={pack}
      session={hosted.view.session}
      code={hosted.code}
      origin={window.location.origin}
      line={hosted.view.line}
      notice={hosted.notKept ? messages.saving[hosted.notKept] : hosted.fightNotKept ? messages.session.host.fightNotKept : undefined}
      stale={hosted.stale ? { name: hosted.stale.name, onRestart: () => hosting.settleStale('restart'), onEnd: () => hosting.settleStale('end') } : undefined}
      // Preparing an encounter from the session comes back to the session.
      onEncounter={(encounter) => void navigate(`/campaigns/${id}/encounters/${encounter ?? 'new'}`, { state: { back: here } })}
      onLaunch={hosting.launch}
      launching={hosted.launching}
      noLaunch={hosted.noLaunch}
      fight={table ? { name: table.encounter.name, onBack: () => setSessionShown(false) } : undefined}
      onApprove={hosting.approve}
      onDecline={hosting.decline}
      onRemove={hosting.remove}
      onRest={(character) => {
        setGranted(undefined)
        return hosting.rest(character)
      }}
      onGrant={(character) => {
        setGranted(undefined)
        setFormsOfferedTo(undefined)
        setSearch({ grant: character })
      }}
      onOfferForms={(character) => {
        setGranted(undefined)
        setFormsOfferedTo(undefined)
        setSearch({ forms: character })
      }}
      // Only where the build kept sounds: without them there is nothing to pick from.
      onMusic={soundList ? () => setSearch({ music: 'session' }) : undefined}
      said={
        granted !== undefined ? messages.progress.gm.granted(granted) : formsOfferedTo !== undefined ? messages.progress.formOffer.offered(formsOfferedTo) : undefined
      }
      onEnd={() => {
        hosting.end()
        void navigate(`/campaigns/${id}`)
      }}
      onCopy={copyText}
      // The campaign's sheet, while the session goes on (decision 143).
      onBack={() => void navigate(`/campaigns/${id}`)}
      latency={hosted.latency}
    />
  )
}

/** The encounters prepared for a campaign are a tab of its sheet (decision 581): their old address leads there. */
export function EncountersPage() {
  const { id } = useParams()
  return <Navigate to={`/campaigns/${id ?? ''}?tab=encounters`} replace />
}

/** One encounter of a campaign: a new one at …/encounters/new, a kept one at …/encounters/<id> (decision 582). */
export function EncounterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const pack = usePack()
  const library = useLibrary()
  const messages = useMessages()
  const { id, encounterId } = useParams()
  const guard = useUnsavedGuard()
  const entry = library.campaigns().find((stored) => stored.id === id)
  const campaign = entry?.read.ok ? entry.read.value : undefined
  const rules = campaign?.rulesHistory.at(-1)
  const encounter = campaign?.encounters.find((kept) => kept.id === encounterId)
  usePageTitle(encounter?.name ?? messages.encounters.newTitle)
  if (!campaign || !rules || id === undefined) return <CampaignUnavailable message={messages.campaigns.missing} />

  // Where the game master came from: the session being hosted, when the encounter was opened from it; else the campaign's encounters.
  const back = (location.state as { back?: string } | null)?.back ?? `/campaigns/${id}?tab=encounters`

  return (
    <EncounterDex
      // Another encounter is another page: what was being prepared is not carried over.
      key={encounterId ?? 'new'}
      pack={pack}
      rules={rules}
      place={campaign.look.scene}
      encounter={encounter}
      newId={newId}
      onSave={(made) => {
        // Written into the campaign as the device keeps it now: a session going on may have added a character meanwhile.
        const kept = library.saveCampaign(withEncounter(campaign, made))
        if (kept.ok) guard.onUnsaved(false)
        return kept
      }}
      onRemove={() => {
        if (encounter) library.saveCampaign(withoutEncounter(campaign, encounter.id))
        void navigate(back, { replace: true })
      }}
      // Kept: back where it shows, and Back does not return to its making.
      onDone={() => void navigate(back, { replace: true })}
      onLeave={() => void navigate(back)}
      onUnsaved={guard.onUnsaved}
      leaving={guard.leaving}
    />
  )
}
