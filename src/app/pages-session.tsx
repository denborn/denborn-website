/**
 * A player's page in a live session: joining, being in, the fight, and what a
 * character does between two fights. Fetched when first opened.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useBlocker, useNavigate, useParams, useSearchParams } from 'react-router'
import { usePack } from '../data/use-pack'
import { withPlayRecordKept } from '../domain/play-record'
import { sheetNumbers } from '../domain/sheet'
import { BattleScreen } from '../features/battle/BattleScreen'
import { prepareFight } from '../features/battle/prepare-fight'
import { PROGRESS_VIEWS, ProgressScreen } from '../features/progress/ProgressScreen'
import { QrCamera } from '../features/scan/QrCamera'
import { JoinSession } from '../features/session/JoinSession'
import { TeamScreen } from '../features/session/TeamScreen'
import { GUEST_START, type GuestState } from '../features/session/guest'
import { sheetTabsFor } from '../features/session/team'
import { CharacterSheet } from '../features/sheet/CharacterSheet'
import { PaperSheet } from '../features/sheet/PaperSheet'
import { type GuestRun, runGuest } from '../features/session/run-guest'
import { useLanguage, useMessages } from '../i18n'
import { joinCodeIn } from '../shared/protocol/room-code'
import type { Party } from '../shared/protocol/session'
import { useMusicPlace } from '../sound/sound'
import { saveToDevice } from '../storage/browser'
import { characterFile } from '../storage/files'
import { useGoBack } from './go-back'
import { useLibrary } from './library-store'
import { useSessionClock } from './session-clock'
import { sessionKeys } from './session-keys'
import { usePageTitle } from './page-title'

/** What the hub opens that is not a character's progress: a sheet, the party. */
const HUB_VIEWS = ['sheet', 'team'] as const

/** A player joining a session and being in it: the code at /session, the session itself at /session/<code>, so that a reload comes back to it. */
export function JoinSessionPage() {
  const navigate = useNavigate()
  const pack = usePack()
  const library = useLibrary()
  const { code: given } = useParams()
  const goBack = useGoBack()
  const [search, setSearch] = useSearchParams()
  const code = given !== undefined ? joinCodeIn(given) : undefined
  const run = useRef<GuestRun>(undefined)
  /** One more each time the player tries again with the same code. */
  const [attempt, setAttempt] = useState(0)
  const visit = `${code ?? ''}#${attempt}`
  /** Where the player stands, with the visit it is true of and the character this device had brought when it began: what a former visit left is not shown for the next. */
  const [stand, setStand] = useState<{ visit: string; state: GuestState; seated: string | undefined }>()
  /** The character the player chose during a visit, or that none is chosen any more. */
  const [chose, setChose] = useState<{ visit: string; id: string | undefined }>()
  // The party as the hub last told it, kept while another screen is open: what changed meanwhile, a form changed there among it, is
  // played on the den when the hub comes back (decisions 375 and 436).
  const [hubTold, setHubTold] = useState<{ visit: string; party: Party }>()
  const told = useCallback((party: Party) => setHubTold((was) => (was?.visit === visit && was.party === party ? was : { visit, party })), [visit])
  /** The request is being taken back to choose again, not to leave: the next visit starts at once. */
  const choosingAgain = useRef(false)
  /** The one the party's wheel was left on: where it is again when the player comes back from that one's sheet (decision 370). */
  const [teamLooked, setTeamLooked] = useState<string>()
  /** How long the relay took to answer the last check of this device's line, with the visit it is true of. */
  const [latency, setLatency] = useState<{ visit: string; milliseconds: number | undefined }>()
  const messages = useMessages()
  const language = useLanguage()
  usePageTitle(messages.session.join.title)
  // A fight may start at any moment of the session: what it needs is fetched now, not as it starts (decision 527).
  useEffect(prepareFight, [])

  useEffect(() => {
    if (!code) return
    const seat = sessionKeys.seatAt(code)
    const kept = useLibrary.getState().characters().find((stored) => stored.id === seat.character)
    const seated = kept?.read.ok ? kept.read.value : undefined
    const started = runGuest({
      code,
      origin: window.location.origin,
      token: seat.token,
      dataPackVersion: pack.version,
      character: seated,
      onChange: (next) => {
        setStand({ visit, state: next, seated: seated?.id })
        if (next.at !== 'out') return
        // Out with nothing to come back to: the place is given up. Refused or removed: the place stays, the character is to choose again.
        if (next.why === 'ended' || next.why === 'noSession' || next.why === 'left') sessionKeys.forgetSeat(code)
        else if (next.why === 'refused' || next.why === 'removed') sessionKeys.bring(code, undefined)
        setChose({ visit, id: undefined })
        // The request was taken back to choose again (decision 359): the same code is tried anew, with no character brought.
        if (next.why === 'left' && choosingAgain.current) {
          choosingAgain.current = false
          setAttempt((before) => before + 1)
        }
      },
      // The copy the game master's side gave back is the one that counts (decision 13): it takes the place of the device's, whose
      // play record is kept (decision 328).
      onKeep: (copy) => {
        const library = useLibrary.getState()
        const stored = library.characters().find((entry) => entry.id === copy.id)
        void library.saveCharacter(withPlayRecordKept(stored?.read.ok ? stored.read.value : undefined, copy))
      },
      // The screen's alone: how far the relay is, for the strip of a fight.
      onLatency: (milliseconds) => setLatency({ visit, milliseconds }),
    })
    run.current = started
    return () => {
      started.stop()
      run.current = undefined
    }
  }, [code, pack, visit])

  const state = code ? (stand?.visit === visit ? stand.state : GUEST_START) : undefined
  // Time in sessions runs while the character is in the session and this device's line is up, the screen on or off (decision 328).
  useSessionClock(state?.at === 'in' ? state.party.you : undefined, state?.at === 'in' && state.linked)
  const fighting = state?.at === 'in' && state.fight !== undefined
  // While in the session, its music plays: the game master's pick, else the session's own (decisions 454 and 456).
  const picked = state?.at === 'in' ? state.music?.session : undefined
  useMusicPlace(state?.at === 'in' ? { at: 'session', ...(picked ? { pick: picked } : {}) } : undefined)
  /** What the player opened for their character between two fights (milestone 7), or from the hub (decision 360). */
  const progress = PROGRESS_VIEWS.find((view) => view === search.get('open'))
  const hubView = HUB_VIEWS.find((view) => view === search.get('open'))
  const opened = progress ?? hubView

  // The character this device brings: the one chosen during this visit, or the one it had brought before.
  const standing = stand?.visit === visit ? stand : undefined
  const broughtId = chose?.visit === visit ? chose.id : standing?.seated
  const broughtEntry = broughtId === undefined ? undefined : library.characters().find((stored) => stored.id === broughtId)
  const brought = broughtEntry?.read.ok ? broughtEntry.read.value : undefined

  // Leaving the session's address while in the party asks first (decision 363), but for a fight, which has no way out of its own,
  // and for the ways out this page takes itself. Read when a move starts, which can be before the page is drawn again: kept beside
  // React's state, not in it.
  const inParty = useRef(false)
  const free = useRef(false)
  useEffect(() => {
    inParty.current = state?.at === 'in' && !fighting
  })
  const blocker = useBlocker(({ currentLocation, nextLocation }) => inParty.current && !free.current && currentLocation.pathname !== nextLocation.pathname)
  /** The player left by a move the question was asked about: that move is the way out, and the home is not gone to as well. */
  const movedOut = useRef(false)
  const home = useCallback((): void => {
    if (movedOut.current) return
    free.current = true
    void navigate('/')
  }, [navigate])
  // Asked on the hub: what was open over it is shut first.
  const blocked = blocker.state === 'blocked'
  useEffect(() => {
    if (blocked && opened) setSearch({}, { replace: true })
  }, [blocked, opened, setSearch])
  // A fight closes what was open: the session's own screen is what its end comes back to.
  useEffect(() => {
    if (fighting && opened) setSearch({}, { replace: true })
  }, [fighting, opened, setSearch])

  // A fight takes the whole phone: the scene above, the choices below (decision 147).
  if (state?.at === 'in' && state.fight) {
    return (
      <BattleScreen
        pack={pack}
        fight={state.fight}
        party={state.party.members.map((member) => member.character)}
        me={state.party.you}
        answer={state.answer}
        notice={!state.linked ? messages.session.join.lineDown : !state.hostThere ? messages.session.join.hostGone : undefined}
        latency={latency?.visit === visit ? latency.milliseconds : undefined}
        music={state.music?.fight}
        startSeen={state.fightStartSeen === true}
        onIntent={(intent) => run.current?.intend(intent)}
      />
    )
  }

  /** Back to the screen before: the hub, or the party a sheet was opened from; the hub when the visit opened on this very view. */
  const back = (): void => goBack(() => setSearch({}, { replace: true }))

  if (state?.at === 'in' && hubView === 'team') {
    const you = state.party.you
    return (
      <TeamScreen
        pack={pack}
        party={state.party}
        looked={teamLooked}
        onLook={setTeamLooked}
        onOpen={(id) => setSearch(id === you ? { open: 'sheet' } : { open: 'sheet', of: id })}
        onBack={back}
      />
    )
  }

  if (state?.at === 'in' && hubView === 'sheet') {
    const you = state.party.you
    // A teammate's when one is named and still in the party; the player's own otherwise.
    const shown = state.party.members.find((member) => member.character.id === search.get('of'))?.character ?? state.party.members.find((member) => member.character.id === you)?.character
    const numbers = shown && sheetNumbers(shown, pack)
    if (shown && numbers) {
      const own = shown.id === you
      const kept = library.characters().find((stored) => stored.id === you)
      const rules = library.rulesOf(shown.campaign.id, shown.campaign.rulesVersion, pack.species) ?? (kept?.read.ok ? kept.read.value.rules : undefined)
      const origin = window.location.origin
      return (
        <>
          <CharacterSheet
            // Another character's sheet opens on its own first tab.
            key={shown.id}
            pack={pack}
            character={shown}
            numbers={numbers}
            origin={origin}
            tabs={sheetTabsFor(you, shown)}
            onBack={back}
            // The reader's own sheet has its ways out, but for removing it: it is being played.
            onSaveFile={own && rules ? () => saveToDevice(characterFile(shown, rules)) : undefined}
            onPrint={own && rules ? () => window.print() : undefined}
            onPlacePoints={own ? () => setSearch({ open: 'points' }) : undefined}
          />
          {own && <PaperSheet pack={pack} character={shown} numbers={numbers} language={language} messages={messages} origin={origin} />}
        </>
      )
    }
  }

  if (state?.at === 'in' && progress) {
    const mine = state.party.members.find((member) => member.character.id === state.party.you)?.character
    const kept = library.characters().find((stored) => stored.id === state.party.you)
    return (
      <ProgressScreen
        // Another view starts from its own beginning.
        key={progress}
        pack={pack}
        party={state.party}
        view={progress}
        // The rules it was made under: this device's own when it has them, otherwise the ones kept with its copy.
        rules={mine && (library.rulesOf(mine.campaign.id, mine.campaign.rulesVersion, pack.species) ?? (kept?.read.ok ? kept.read.value.rules : undefined))}
        changed={state.changed}
        unreachable={!state.linked ? messages.session.join.lineDown : !state.hostThere ? messages.session.join.hostGone : undefined}
        onChange={(change) => run.current?.change(change)}
        onBack={back}
      />
    )
  }

  return (
    <JoinSession
      // Another code is another session to join: what was typed and seen for the last one is not this one's.
      key={code ?? 'code'}
      pack={pack}
      code={given}
      state={state}
      characters={library.characters().flatMap((stored) => (stored.read.ok ? [stored.read.value] : []))}
      brought={brought}
      latency={latency?.visit === visit ? latency.milliseconds : undefined}
      camera={(props) => <QrCamera {...props} />}
      told={hubTold?.visit === visit ? hubTold.party : undefined}
      onTold={told}
      leaving={
        blocked
          ? {
              stay: () => blocker.reset(),
              leave: () => {
                movedOut.current = true
                run.current?.leave()
                blocker.proceed()
              },
            }
          : undefined
      }
      onCode={(typed) => void navigate(`/session/${typed}`)}
      onChoose={(character) => {
        if (code) sessionKeys.bring(code, character.id)
        setChose({ visit, id: character.id })
        run.current?.choose(character)
      }}
      onCreate={(invitation) => {
        // The rules the game master's side gave are kept like a creation link's; creation then knows to come back here.
        library.saveInvitation(invitation, pack.species)
        void navigate(`/characters/new/${invitation.campaign.id}`, { state: { session: code } })
      }}
      onCancel={() => {
        choosingAgain.current = true
        run.current?.leave()
      }}
      onLeave={() => run.current?.leave()}
      onRewardsRead={() => run.current?.rewardsRead()}
      onGrantedRead={() => run.current?.grantedRead()}
      onOpen={(view) => {
        // Opened from the hub, the party's wheel starts on the player's own.
        if (view === 'team') setTeamLooked(undefined)
        setSearch({ open: view })
      }}
      onChange={(change) => run.current?.change(change)}
      onAgain={() => setAttempt(attempt + 1)}
      onHome={home}
    />
  )
}
