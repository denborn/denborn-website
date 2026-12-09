import { type ReactNode, useEffect, useState } from 'react'
import { EVENT_ICONS, HUB_ICONS, SHEET_ICONS, STEP_ICONS, itemSheetIcon } from '../../data/sprites'
import type { DataPack } from '../../data/types'
import { formChangeOffers } from '../../domain/form-change'
import { pokemonNow } from '../../domain/pokemon-now'
import { PARTY_MAX } from '../../game-rules/party'
import { useLanguage, useMessages } from '../../i18n'
import { joinLink } from '../../shared/protocol/room-code'
import type { CharacterDocument } from '../../shared/schema/character'
import { DenInside, DualScreen, OptionButton, PokemonIcon, Popup, QrCode, Screen, ScrollingText, Showcase, skyAt } from '../../ui'
import { useBurst } from '../../ui/burst-cover'
import { DexIcon, DexKey, DexPage, PAGE_WHEEL, StepBar, Wheel } from '../../ui/dex'
import { useHour } from '../../ui/device'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { useDeviceStrip } from '../battle/device-strip'
import { CharacterCard } from '../characters/CharacterCard'
import { castOfCharacters } from '../characters/cast'
import { tellCharacter } from '../characters/told'
import { EncounterWheel, FRESH_ENCOUNTER } from '../encounters/EncounterWheel'
import { DEN, DenScreen } from '../home/DenScreen'
import { type HubEvent, type HubOption, SessionHub } from './SessionHub'
import type { HostSession, JoinRequest } from './host'
import type { HostLine } from './run-host'
import './session.css'

export interface HostHubProps {
  pack: DataPack
  session: HostSession
  /** The join code of the session's room. */
  code: string
  /** The app's address, for the join link. */
  origin: string
  line: HostLine
  /** Something to say above everything else, such as a character's copy that the device could not keep. */
  notice?: string | undefined
  /** Opens one of the campaign's encounters, or a new one when no id is given (decision 143). */
  onEncounter: (id: string | undefined) => void
  /** Launches an encounter for the party. */
  onLaunch: (id: string) => void
  /** The encounter being launched, while the battle engine is fetched. */
  launching?: string | undefined
  /** Why the last launch made no fight. */
  noLaunch?: keyof ReturnType<typeof useMessages>['session']['host']['noLaunch'] | undefined
  /** The fight being played, by its encounter's name, with the way back to it. */
  fight?: { name: string; onBack: () => void } | undefined
  /** A fight kept from an earlier visit that this app's battle engine cannot play on (decision 139): its encounter's name, and the two ways out. */
  stale?: { name: string; onRestart: () => void; onEnd: () => void } | undefined
  onApprove: (peer: string, keep: 'theirs' | 'mine') => void
  onDecline: (peer: string) => void
  onRemove: (peer: string) => void
  /** Starts a rest at a Pokémon Center for a character of the party (decision 11); gives back why it did not, when it did not. */
  onRest: (character: string) => string | undefined
  /** Opens what the game master gives a character of the party or takes from it (decisions 5 and 170). */
  onGrant: (character: string) => void
  /** Opens the forms the game master may offer a character of the party (decision 389). */
  onOfferForms?: ((character: string) => void) | undefined
  /** Opens the game master's music for the players (decision 456), where the build kept sounds. */
  onMusic?: (() => void) | undefined
  /** Something done that is worth saying, such as a sheet just changed by hand. */
  said?: string | undefined
  onEnd: () => void
  /** Puts a text on the clipboard; false when the browser refuses. */
  onCopy: (text: string) => Promise<boolean>
  onBack: () => void
  /** How far the relay is, in milliseconds, for the strip across the hub. */
  latency?: number | undefined
}

/**
 * A relay that takes longer than this to reach stops hiding the hub, in milliseconds: the game master may prepare an
 * encounter, or end the session, while it is still being reached. As long as a player waits before being told that
 * the session is slow to reach (`JoinSession`). Denborn's own.
 */
const SLOW_AFTER = 2000

/** What the hub opened: a page of its own, or a question over it. */
type Opened = { page: 'encounters' | 'party' | 'invite' } | { ask: 'end' | 'stale' } | { ask: 'request'; peer: string }

/**
 * The game master hosting a session (decisions 124 and 583), as the players
 * see theirs: the den of every page on the top screen, dry and lit by the
 * hour, the party walking on the plain, the join code over it; inside the den
 * on the bottom screen, the session's hub. While the relay is first reached
 * the den is red and bursts, and the bottom screen is the burst's red, as a
 * player's are while their session is reached (decisions 358 and 374); a
 * relay slow to reach hides the hub no longer. What needs an answer drops in as
 * events: a player asking to come in, whose key opens the question (LET IN or
 * REFUSE, or the two copies of a character that differ); the fight under
 * way; a fight that cannot be taken up again. The options: the campaign's
 * encounters, to launch or to prepare; the party, to rest, give or take,
 * offer forms or remove; the music; the invitation; the campaign's sheet;
 * and last, in red, the end of the session, which asks first.
 */
export function HostHub(props: HostHubProps) {
  const { pack, session, code, origin, line, notice, onEncounter, onLaunch, launching, noLaunch, fight, stale, onApprove, onDecline, onRemove, onRest, onGrant, onOfferForms, onMusic, said, onEnd, onCopy, onBack, latency } = props
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.session.host
  const words = text.hub
  const hub = messages.session.hub
  const progress = messages.progress.gm
  const still = usePrefersReducedMotion()
  const strip = useDeviceStrip(latency)
  const hour = useHour()
  const [option, setOption] = useState<{ id: string; direction: 1 | -1 }>()
  const [opened, setOpened] = useState<Opened>()
  const [copied, setCopied] = useState<boolean>()
  const [looked, setLooked] = useState<string>()
  /** The last rest asked for: whose, and why it did not start when it did not. */
  const [rest, setRest] = useState<{ character: string; refused?: string }>()
  // The relay being reached: the line is on its way only until it first answers, whatever the answer.
  const reaching = line === 'connecting'
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!reaching) return
    const late = window.setTimeout(() => setSlow(true), SLOW_AFTER)
    return () => window.clearTimeout(late)
  }, [reaching])
  const burst = useBurst(reaching && !slow)
  // Under the burst the den is red, in the rain; once the burst starts to draw back it is dry and lit by the hour, and the
  // hub comes back from the flood with it.
  const flooded = burst.holding
  const link = joinLink(code, origin)
  const full = session.party.length >= PARTY_MAX
  const who = (character: CharacterDocument): string => text.who(pokemonNow(pack, character)?.name[language] ?? character.species, character.level)
  const icon = (character: CharacterDocument, scale: number): ReactNode => {
    const species = pokemonNow(pack, character)
    return species ? <PokemonIcon num={species.iconCell} scale={scale} /> : null
  }
  const back = (): void => setOpened(undefined)

  // What needs an answer, the first to answer first: the fight, then each player asking, in the order they asked.
  const events: HubEvent[] = [
    ...(stale ? [{ id: 'stale', name: words.oldFight, icon: itemSheetIcon(EVENT_ICONS.notice), tone: 'red' as const }] : []),
    ...(fight ? [{ id: 'fight', name: text.toFight, icon: itemSheetIcon(STEP_ICONS.combat), tone: 'red' as const }] : []),
    ...session.requests.map((request) => ({ id: `request ${request.peer}`, name: words.asks(request.character.nickname), icon: itemSheetIcon(EVENT_ICONS.notice), picture: icon(request.character, 0.75), tone: 'blue' as const })),
  ]
  const options: HubOption[] = [
    { id: 'encounters', name: messages.encounters.entry, hint: messages.encounters.entryHint(session.campaign.encounters.length), icon: itemSheetIcon(STEP_ICONS.combat) },
    { id: 'party', name: hub.options.team, hint: text.party(session.party.length, PARTY_MAX), icon: itemSheetIcon(HUB_ICONS.team) },
    // The Metronome's own picture, which the data pack names, for the music.
    ...(onMusic ? [{ id: 'music', name: text.music.open, icon: pack.items.metronome?.icon ?? itemSheetIcon(HUB_ICONS.options) }] : []),
    { id: 'invite', name: words.invite, hint: code, icon: itemSheetIcon(SHEET_ICONS.share) },
    { id: 'campaign', name: words.campaign, hint: session.campaign.name, icon: itemSheetIcon(STEP_ICONS.campaign) },
    { id: 'end', name: text.end, icon: itemSheetIcon(HUB_ICONS.exit), tone: 'red' },
  ]
  const open = (id: string): void => {
    if (id === 'music') onMusic?.()
    else if (id === 'campaign') onBack()
    else if (id === 'end') setOpened({ ask: 'end' })
    else if (id === 'encounters' || id === 'party' || id === 'invite') setOpened({ page: id })
  }
  const onEvent = (id: string): void => {
    if (id === 'fight') fight?.onBack()
    else if (id === 'stale') setOpened({ ask: 'stale' })
    else setOpened({ ask: 'request', peer: id.slice('request '.length) })
  }

  const asked = opened && 'ask' in opened ? opened : undefined
  const request = asked?.ask === 'request' ? session.requests.find((one) => one.peer === asked.peer) : undefined
  const page = opened && 'page' in opened ? opened.page : undefined
  // What the line, or the last thing done, has to say in the events' place.
  const hubSaid = notice ?? (line !== 'up' ? text.line[line] : said)

  let bottom: ReactNode
  if (flooded) {
    bottom = (
      <Screen key="reaching" kind="flood" label={session.campaign.name}>
        {/* Said for whoever does not see the screens: the hub says it in its events' place once it shows. */}
        <p className="dn-visually-hidden" role="status">
          {text.line.connecting}
        </p>
      </Screen>
    )
  } else if (page === 'encounters') {
    const at = looked === FRESH_ENCOUNTER ? undefined : (session.campaign.encounters.find((encounter) => encounter.id === looked) ?? session.campaign.encounters[0])
    // One fight at a time: the next encounter waits for this one's end.
    const busy = fight !== undefined || stale !== undefined || launching !== undefined
    bottom = (
      <Screen key="encounters" kind="dex" label={messages.encounters.title}>
        <DexPage
          title={messages.encounters.title}
          steps={<StepBar label={messages.encounters.title} steps={[]} current="" onStep={() => undefined} back={{ label: hub.back, onBack: back }} />}
          foot={
            <>
              <p className={`dn-dex-foot__said${noLaunch ? ' dn-dex-foot__said--problem' : ''}`} role="status">
                <ScrollingText text={noLaunch ? text.noLaunch[noLaunch] : launching ? text.launching : fight ? text.fightOn(fight.name) : messages.encounters.entryHint(session.campaign.encounters.length)} still={still} />
              </p>
              <DexKey shape="go" disabled={at ? busy : false} onClick={() => (at ? onLaunch(at.id) : onEncounter(undefined))}>
                {at ? text.launch : messages.encounters.new}
              </DexKey>
            </>
          }
        >
          <EncounterWheel pack={pack} encounters={session.campaign.encounters} looked={looked} onLook={setLooked} onPick={(id) => (id === undefined ? onEncounter(undefined) : busy ? undefined : onLaunch(id))} still={still}>
            {at && (
              <DexKey tone="blue" large onClick={() => onEncounter(at.id)}>
                {text.prepare}
              </DexKey>
            )}
          </EncounterWheel>
        </DexPage>
      </Screen>
    )
  } else if (page === 'party') {
    const rows = session.party.map((member) => ({ id: member.peer, name: member.character.nickname, member }))
    const at = rows.find((row) => row.id === looked) ?? rows[0]
    const member = at?.member
    // Where its campaign changes forms on the game master's offer, and for a Pokémon that has a form to change into.
    const offersForms = member !== undefined && session.campaign.rulesHistory.find((version) => version.version === member.character.campaign.rulesVersion)?.forms === 'offered'
    const formsToOffer = member !== undefined && offersForms && formChangeOffers(member.character, pack, { teammates: session.party.filter((other) => other !== member).map((other) => other.character) }).length > 0
    const rested = rest && member && rest.character === member.character.id ? rest : undefined
    bottom = (
      <Screen key="party" kind="dex" label={hub.team.title}>
        <DexPage
          title={hub.team.title}
          steps={<StepBar label={hub.team.title} steps={[]} current="" onStep={() => undefined} back={{ label: hub.back, onBack: back }} />}
          foot={
            <p className={`dn-dex-foot__said${rested?.refused !== undefined ? ' dn-dex-foot__said--problem' : ''}`} role="status">
              <ScrollingText
                text={
                  rested && member
                    ? rested.refused === undefined
                      ? progress.rested(member.character.nickname)
                      : rested.refused === 'dead'
                        ? progress.notRested.dead(member.character.nickname)
                        : progress.notRested.other
                    : fight
                      ? progress.duringFight
                      : text.party(session.party.length, PARTY_MAX)
                }
                still={still}
              />
            </p>
          }
        >
          <div className="dn-host-party__wheel">
            <Wheel
              label={hub.team.list}
              items={rows}
              centred={at?.id}
              onCentre={setLooked}
              size={PAGE_WHEEL}
              empty={text.emptyParty}
              row={(row, lit) => (
                <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                  <DexIcon>{icon(row.member.character, 0.75)}</DexIcon>
                  <span className="dn-dex-bar__name">{lit ? <ScrollingText text={row.name} still={still} /> : row.name}</span>
                  <span className="dn-dex-bar__end">{row.member.present ? text.here : text.away}</span>
                </span>
              )}
            />
          </div>
          {member && (
            <div className="dn-host-party__panel">
              <p className="dn-host-party__line">
                <ScrollingText text={`${who(member.character)}${session.resting?.includes(member.character.id) ? ` · ${progress.resting}` : ''}`} still={still} />
              </p>
              {/* During a fight the sheets are the fight's: a rest, and giving or taking, wait for its end. */}
              <DexKey tone="blue" large disabled={fight !== undefined} onClick={() => setRest({ character: member.character.id, ...refusedBy(onRest(member.character.id)) })}>
                {progress.rest}
              </DexKey>
              <DexKey tone="blue" large disabled={fight !== undefined} onClick={() => onGrant(member.character.id)}>
                {progress.grant}
              </DexKey>
              {onOfferForms && formsToOffer && (
                <DexKey tone="blue" large disabled={fight !== undefined} onClick={() => onOfferForms(member.character.id)}>
                  {messages.progress.formOffer.event}
                </DexKey>
              )}
              <DexKey tone="red" large aria-label={text.remove} onClick={() => onRemove(member.peer)}>
                {messages.encounters.removeYes}
              </DexKey>
            </div>
          )}
        </DexPage>
      </Screen>
    )
  } else if (page === 'invite') {
    bottom = (
      <Screen key="invite" kind="dex" label={words.invite}>
        <DexPage
          title={words.invite}
          steps={<StepBar label={words.invite} steps={[]} current="" onStep={() => undefined} back={{ label: hub.back, onBack: back }} />}
          foot={
            <p className={`dn-dex-foot__said${copied === false ? ' dn-dex-foot__said--problem' : ''}`} role="status">
              <ScrollingText text={copied === undefined ? text.startHint : copied ? text.copied : text.notCopied} still={still} />
            </p>
          }
        >
          <div className="dn-host-invite">
            <div className="dn-host-invite__told">
              <span className="dn-host-invite__label">{text.code}</span>
              {/* Read out letter by letter, not as a word. */}
              <span className="dn-host-invite__code" aria-label={text.codeLabel(code)}>
                {code}
              </span>
              <DexKey tone="blue" large onClick={() => void onCopy(link).then(setCopied)}>
                {text.copy}
              </DexKey>
            </div>
            <QrCode text={link} label={text.qr} tooLong={code} />
          </div>
        </DexPage>
      </Screen>
    )
  } else if (request?.kept) {
    bottom = (
      // Two copies of one character are told as an import tells them (decision 335): on the den's inside, side by side.
      <Screen key={`request ${request.peer}`} kind="den" label={words.asks(request.character.nickname)}>
        <TwoCopies
          pack={pack}
          request={request}
          kept={request.kept}
          title={words.asks(request.character.nickname)}
          full={full}
          still={still}
          onApprove={(keep) => {
            onApprove(request.peer, keep)
            back()
          }}
          onDecline={() => {
            onDecline(request.peer)
            back()
          }}
          onLater={back}
        />
      </Screen>
    )
  } else {
    bottom = (
      // Inside the den, as the players' is: the Pokédex is for what the hub opens.
      <Screen key="hub" kind="den" arrival="light" label={session.campaign.name}>
        <DenInside />
        <SessionHub
          title={session.campaign.name}
          strip={strip}
          events={events}
          said={hubSaid}
          options={options}
          shown={option?.id}
          direction={option?.direction ?? 1}
          still={still}
          labels={{ options: hub.title, previous: hub.previous, next: hub.next, all: hub.all, events: text.requests }}
          onShow={(id, direction) => setOption({ id, direction })}
          onOpen={open}
          onEvent={onEvent}
          covered={asked !== undefined}
          over={
            <>
              <Popup
                open={asked?.ask === 'end'}
                title={text.endQuestion}
                onEscape={back}
                keys={
                  <>
                    <OptionButton onClick={onEnd}>{text.endYes}</OptionButton>
                    <OptionButton primary onClick={back}>
                      {text.endNo}
                    </OptionButton>
                  </>
                }
              />
              <Popup
                open={asked?.ask === 'stale' && stale !== undefined}
                title={stale ? text.stale(stale.name) : ''}
                onEscape={back}
                keys={
                  <>
                    <OptionButton onClick={() => stale?.onEnd()}>{text.staleEnd}</OptionButton>
                    <OptionButton primary onClick={() => stale?.onRestart()}>
                      {text.staleRestart}
                    </OptionButton>
                  </>
                }
              >
                <p>
                  {text.staleRestart}: {text.staleRestartHint} {text.staleEnd}: {text.staleEndHint}
                </p>
              </Popup>
              <RequestPopup
                request={request}
                title={request ? words.asks(request.character.nickname) : ''}
                who={request ? who(request.character) : ''}
                full={full}
                onApprove={(keep) => {
                  if (request) onApprove(request.peer, keep)
                  back()
                }}
                onDecline={() => {
                  if (request) onDecline(request.peer)
                  back()
                }}
                onLater={back}
              />
            </>
          }
        />
      </Screen>
    )
  }

  return (
    // Shown over a fight under way, it says nothing of it: back from it, the fight is not entered again (decisions 376 and 527).
    // With none under way, the next fight to start is entered.
    <DualScreen depth={!flooded && (page || request?.kept) ? 1 : 0} fight={fight ? undefined : 'none'}>
      <DenScreen
        key={DEN}
        label={text.codeLabel(code)}
        light={flooded ? 'call' : 'den'}
        weather={flooded ? 'rain' : 'clear'}
        sky={flooded ? undefined : skyAt(hour)}
        cast={flooded ? [] : castOfCharacters(session.party.map((member) => member.character), pack)}
        stage={PARTY_MAX}
        cover={burst.cover}
      >
        {/* The join code over the den, as large as a title: what the players are told. */}
        <p className="dn-host-code dn-text-outline">
          <span className="dn-host-code__label">{text.code}</span>
          <span className="dn-host-code__code" aria-label={text.codeLabel(code)}>
            {code}
          </span>
        </p>
      </DenScreen>
      {bottom}
    </DualScreen>
  )
}

/** Why something was not done, kept only when there is a reason. */
function refusedBy(refused: string | undefined): { refused?: string } {
  return refused === undefined ? {} : { refused }
}

interface RequestPopupProps {
  /** The player asking; nothing while no question is asked, or while it is asked on a page of its own. */
  request: JoinRequest | undefined
  title: string
  who: string
  /** The party has no room left: nobody can be let in. */
  full: boolean
  onApprove: (keep: 'theirs' | 'mine') => void
  onDecline: () => void
  /** Shuts the question without answering: the player goes on waiting. */
  onLater: () => void
}

/** A player asking to come in (decision 583): who, and LET IN or REFUSE. Escape leaves the player waiting. */
function RequestPopup({ request, title, who, full, onApprove, onDecline, onLater }: RequestPopupProps) {
  const text = useMessages().session.host
  return (
    <Popup
      open={request !== undefined && request.kept === undefined}
      title={title}
      onEscape={onLater}
      keys={
        <>
          <OptionButton onClick={onDecline}>{text.refuse}</OptionButton>
          <OptionButton primary disabled={full} onClick={() => onApprove('theirs')}>
            {text.letIn}
          </OptionButton>
        </>
      }
    >
      <p>{who}</p>
      {full && <p>{text.partyFull}</p>}
    </Popup>
  )
}

interface TwoCopiesProps {
  pack: DataPack
  request: JoinRequest
  /** The game master's own copy, which differs from the player's. */
  kept: CharacterDocument
  title: string
  full: boolean
  still: boolean
  onApprove: (keep: 'theirs' | 'mine') => void
  onDecline: () => void
  onLater: () => void
}

/**
 * A player asking to come in with a character the game master has another copy of (decision 13): the two told side by
 * side on the den's inside, as an import tells two copies (decision 335), the character itself on its ground; REFUSE under
 * the small sheet, and on the foot the way back, which leaves the player waiting, and the two ways in, the more recent
 * copy's put forward.
 */
function TwoCopies({ pack, request, kept, title, full, still, onApprove, onDecline, onLater }: TwoCopiesProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.session.host
  const [ground, setGround] = useState<HTMLElement | null>(null)
  const { character, standing, peer } = request
  const told = tellCharacter(character.id, character, pack, language, messages)
  const figures: { label: string; of: (copy: CharacterDocument) => number }[] = [
    { label: messages.battle.level, of: (copy) => copy.level },
    { label: messages.sheet.exp, of: (copy) => copy.exp },
    { label: messages.battle.hp, of: (copy) => copy.hp },
    { label: messages.sheet.moneyLabel, of: (copy) => copy.money },
  ]
  return (
    <>
      <DenInside under={ground} />
      <div className="dn-carousel dn-import__found">
        <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
          {title}
        </h2>
        <div className="dn-carousel__sides">
          <div className="dn-carousel__side">
            <CharacterCard
              id={peer}
              face={{
                kind: 'compare',
                name: character.nickname,
                dead: character.condition.state === 'dead' ? messages.sheet.dead : undefined,
                // The heads an import has for the same two copies (decision 335): the one kept here, the one coming in. Short, for the sheet's narrow columns.
                columns: [messages.import.columns.here, messages.import.columns.coming],
                figures: figures.map(({ label, of }) => ({ label, here: String(of(kept)), coming: String(of(character)) })),
              }}
              direction={1}
              levelLabel={messages.characters.level}
              still={still}
            />
            <OptionButton secondary onClick={onDecline}>
              {text.refuse}
            </OptionButton>
          </div>
          <Showcase shown={told.member} direction={1} still={still} onGround={setGround} />
        </div>
        <p className="dn-note">
          {/* One line, as an import says of two copies: which is the more recent. That there are two is what the sheet shows. */}
          <span>{full ? text.partyFull : standing === 'new' || standing === 'same' ? text.twoCopies : messages.import.verdict[standing]}</span>
        </p>
        <div className="dn-foot dn-foot--even">
          <OptionButton onClick={onLater} data-sound="back">
            {messages.nav.back}
          </OptionButton>
          {/* The more recent copy's way in is the one put forward. */}
          <OptionButton primary={standing === 'older'} disabled={full} onClick={() => onApprove('mine')}>
            {text.letInMine}
          </OptionButton>
          <OptionButton primary={standing === 'newer'} disabled={full} onClick={() => onApprove('theirs')}>
            {text.letInTheirs}
          </OptionButton>
        </div>
      </div>
    </>
  )
}
