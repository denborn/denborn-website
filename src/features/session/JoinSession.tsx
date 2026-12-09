import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { type ReactNode, useEffect, useEffectEvent, useState } from 'react'
import { EVENT_ICONS, HUB_ICONS, itemSheetIcon } from '../../data/sprites'
import type { DataPack, ItemIcon } from '../../data/types'
import { type EvolutionContext, type EvolutionOffer, abilityAfterEvolving, evolutionOffers, evolvedInto, itemsToPick } from '../../domain/evolution'
import { formChangeOffers } from '../../domain/form-change'
import { type PokemonHolder, pokemonNow } from '../../domain/pokemon-now'
import { pointsLeft } from '../../domain/level-up'
import { PARTY_MAX } from '../../game-rules/party'
import { useLanguage, useMessages } from '../../i18n'
import type { Invitation } from '../../shared/codec/codes'
import { joinCodeIn } from '../../shared/protocol/room-code'
import type { Party, SheetChange } from '../../shared/protocol/session'
import type { CharacterDocument } from '../../shared/schema/character'
import { sound, useMusicPlace } from '../../sound/sound'
import { CampaignCutIn, DenInside, DualScreen, OptionButton, PokemonIcon, PokemonSprite, Popup, Screen, StepHeader, WaitingDots } from '../../ui'
import { useBurst } from '../../ui/burst-cover'
import { useHour } from '../../ui/device'
import { SHOW_LENGTH } from '../../ui/evolution-fx'
import { Halos } from '../../ui/halos'
import { DURATION, EASE } from '../../ui/motion'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { skyAt } from '../../ui/sky'
import { useDeviceStrip } from '../battle/device-strip'
import { DenCarousel } from '../characters/DenCarousel'
import { castOfCharacters } from '../characters/cast'
import { tellCharacter } from '../characters/told'
import { DEN, DenScreen } from '../home/DenScreen'
import { DeviceChoices } from '../options/Options'
import { useTitleAnimation } from '../options/title-animation'
import { grantedSentences } from '../progress/granted-words'
import { refusalWords } from '../progress/refusal'
import { ScanView } from '../scan/ScanView'
import type { CameraProblem, CameraProps } from '../scan/camera'
import { JoinCode } from './JoinCode'
import { type HubEvent, type HubOption, SessionHub } from './SessionHub'
import { typedCode } from './code-entry'
import type { GuestState, Out } from './guest'
import { type HubEventId, type HubOptionId, hubEvents, hubOptions, readyEvolutions } from './hub'
import { type JoinPopup, NOTHING_SEEN, joinView, remembered } from './join-view'
import { evolvedBetween, formChangedBetween } from './party-news'
import './session.css'

/** What a player opens from the hub that is a page's own screen: the Bag, the points, the sheet, the party, and a rest. The way out and an evolution are asked on the hub itself, and the options are shown in its place. */
export type HubOpens = Exclude<HubOptionId, 'exit' | 'evolve' | 'options'> | 'rest'

/** How long what is said on the den after an evolution stays, in milliseconds. Denborn's own. */
const SAID_FOR = 2800

/** A session that takes longer than this to reach says so over the flooded screen, with a way back, in milliseconds. Denborn's own. */
const SLOW_AFTER = 2000

export interface JoinSessionProps {
  pack: DataPack
  /** A join code given on arrival, from a link, a scan or the address (decision 124). */
  code?: string | undefined
  /** Where this device stands in the session; nothing before a code was given. */
  state: GuestState | undefined
  /** The characters kept on this device. */
  characters: readonly CharacterDocument[]
  /** The character this device brings to the session, once one is chosen or was brought before. */
  brought?: CharacterDocument | undefined
  /** How long the relay took to answer the last check of the line, for the hub's strip. */
  latency?: number | undefined
  /** Draws the camera's picture and reads the QR codes in it. Left out where there is no way to scan. */
  camera?: ((props: CameraProps) => ReactNode) | undefined
  /** Someone is leaving the page some other way than by the hub's own way out: the question is asked, with its two answers (decision 363). */
  leaving?: { stay: () => void; leave: () => void } | undefined
  /**
   * The party as the hub last told it, before the page went to another screen (a form changed, points placed, a fight): what
   * changed meanwhile is played on the den when the hub comes back (decisions 375 and 436). Nothing on a first visit.
   */
  told?: Party | undefined
  /** The party the hub has told, for the page to give back as `told` when the hub comes back. */
  onTold?: ((party: Party) => void) | undefined
  /** Reaches the session a code names. */
  onCode: (code: string) => void
  /** Asks to come in with a character. */
  onChoose: (character: CharacterDocument) => void
  /** Makes a new character for the campaign being played (decision 128). */
  onCreate: (invitation: Invitation) => void
  /** Takes the request back, to choose again. */
  onCancel: () => void
  /** Leaves the session. */
  onLeave: () => void
  /** The player has read what their character was awarded. */
  onRewardsRead: () => void
  /** The player has read what the game master gave their character or took from it. */
  onGrantedRead: () => void
  /** Opens one of the hub's screens. */
  onOpen: (view: HubOpens) => void
  /** Asks a change of the player's sheet (an evolution), and gives the id its answer will carry; nothing while it cannot be asked. */
  onChange: (change: SheetChange) => string | undefined
  /** Starts over with the same code, after being out. */
  onAgain: () => void
  /** Out of the join screen, to the home. */
  onHome: () => void
}

/** The colour each event's key is lit in. */
const EVENT_TONES: Record<HubEventId, HubEvent['tone']> = { rest: 'red', forms: 'blue', rewards: 'blue', notice: 'grey' }

/** What the bottom screen shows of the code: its cells, or the camera. */
type CodeView = 'cells' | 'scan'

/**
 * A player joining a session and being in it (decisions 357 to 363). The top
 * screen is the den from end to end: red, with halos round it, while a code
 * is asked; bursting while the session is reached; then dry and lit by the
 * hour, with whoever comes in on its plain. The bottom screen is the code;
 * the burst's red and nothing else while the session is reached (decision
 * 374); then the choice of who comes in, then the hub, all three inside the
 * den (decision 377). It shows and asks; what is shown at each moment is
 * `join-view.ts`.
 */
export function JoinSession(props: JoinSessionProps) {
  const { pack, code: given, state, characters, brought, latency, camera, leaving } = props
  const { onCode, onChoose, onCreate, onCancel, onLeave, onRewardsRead, onGrantedRead, onOpen, onChange, onAgain, onHome } = props
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.session.join
  const hub = messages.session.hub
  // In the den, nothing moves by itself with reduced motion, nor with the Options' switch off (decision 206).
  const reduced = usePrefersReducedMotion()
  const switchedOff = useTitleAnimation() === 'off'
  const still = reduced || switchedOff
  const strip = useDeviceStrip(latency)
  const hour = useHour()

  // What this visit to the code has seen, kept as the states go by.
  const [memory, setMemory] = useState(NOTHING_SEEN)
  const seen = remembered(memory, state)
  if (seen !== memory) setMemory(seen)
  const view = joinView(state, seen)
  const burst = useBurst(view.burst)
  // Under the burst the den stays as it was; once the burst starts to draw back it is as it now is.
  const calling = burst.holding || view.den === 'call'
  // For as long as the burst covers the den, the bottom screen is flooded (decision 374): what comes next comes back from the
  // flood as the burst draws back. A session slow to reach says so over the flood, with a way back.
  const flooded = burst.holding
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!flooded) return
    const late = window.setTimeout(() => setSlow(true), SLOW_AFTER)
    return () => {
      window.clearTimeout(late)
      setSlow(false)
    }
  }, [flooded])

  // The player left: the home takes this screen's place.
  const left = view.left
  useEffect(() => {
    if (left) onHome()
  }, [left, onHome])

  // --- The code -------------------------------------------------------------
  const [typed, setTyped] = useState(() => typedCode(given ?? ''))
  const [codeView, setCodeView] = useState<CodeView>('cells')
  /** What was wrong with the last thing tried on the code's screen, in words; nothing once something else is tried. */
  const [said, setSaid] = useState<string>()
  const join = (entered: string): void => {
    const code = joinCodeIn(entered)
    if (code === undefined) {
      setSaid(text.mistyped)
      return
    }
    setSaid(undefined)
    setCodeView('cells')
    setTyped(code)
    // The same code again is another try at it; another code is another session.
    if (code === (given === undefined ? undefined : joinCodeIn(given))) onAgain()
    else onCode(code)
  }
  const outWords = (out: Out): string => (out.why === 'refused' ? text.out.refused[out.reason] : text.out[out.why])

  // --- Who comes in ---------------------------------------------------------
  const [shown, setShown] = useState<string>()
  // --- The hub --------------------------------------------------------------
  const [option, setOption] = useState<{ id: string; direction: 1 | -1 }>()
  const [quitting, setQuitting] = useState(false)
  /** The options are shown in the hub's place (decision 360). */
  const [choosing, setChoosing] = useState(false)
  const [reading, setReading] = useState<'rewards' | 'notice'>()
  /** The evolution being asked about: which one, once that is settled; `pick` while several can happen and none is picked. */
  // The evolution asked about, and which of several items it spends once the player has picked one (decision 405).
  // EVOLVE's choices: which evolution, which item (decision 405). Alcremie's Sweet is asked first, then its cream (decision 427):
  // `{}` asks for the item, `{ spend }` for the evolution next.
  const [evolving, setEvolving] = useState<{ to?: string; spend?: string } | 'pick'>()
  /** The evolution last asked of the game master's side, by the id its answer carries. */
  const [askedId, setAskedId] = useState<string>()

  const party = state?.at === 'in' ? state.party : undefined
  const own = party?.members.find((member) => member.character.id === party.you)
  const title = party ? text.inSession(party.campaign.name) : text.title

  // --- An evolution, on the den (decisions 366 and 375) ------------------------
  // Whoever has another species than at the last telling of the party evolved: the den plays it, everyone on the plain in it.
  const [told, setTold] = useState<Party | undefined>(props.told)
  const { onTold } = props
  useEffect(() => {
    if (told) onTold?.(told)
  }, [told, onTold])
  // A form changed is played as an evolution is, and said otherwise.
  const [show, setShow] = useState<{ serial: number; id: string; from: PokemonHolder; name: string; how: 'evolved' | 'formChanged' }>()
  const [message, setMessage] = useState<{ serial: number; text: string }>()
  if (party && party !== told) {
    const [evolution] = evolvedBetween(told, party)
    const [formChange] = formChangedBetween(told, party)
    const news = evolution ?? formChange
    setTold(party)
    if (news) {
      const name = party.members.find((member) => member.character.id === news.id)?.character.nickname ?? ''
      setShow({ serial: (show?.serial ?? 0) + 1, id: news.id, from: news.from, name, how: evolution ? 'evolved' : 'formChanged' })
    }
  }
  const showSerial = show?.serial
  const showName = show?.name
  const showHow = show?.how
  // Said once it has changed form; and after its time all the same, should the den not have said so.
  const evolved = (): void => {
    if (showSerial !== undefined && showName !== undefined && showHow !== undefined) setMessage((now) => (now?.serial === showSerial ? now : { serial: showSerial, text: hub[showHow](showName) }))
  }
  useEffect(() => {
    if (showSerial === undefined || showName === undefined || showHow === undefined) return
    const said = hub[showHow](showName)
    const late = window.setTimeout(() => setMessage((now) => (now?.serial === showSerial ? now : { serial: showSerial, text: said })), SHOW_LENGTH + 600)
    return () => window.clearTimeout(late)
  }, [showSerial, showName, showHow, hub])
  const saidSerial = message?.serial
  useEffect(() => {
    if (saidSerial === undefined) return
    const over = window.setTimeout(() => setMessage((now) => (now?.serial === saidSerial ? { ...now, text: '' } : now)), SAID_FOR)
    return () => window.clearTimeout(over)
  }, [saidSerial])
  // Drawn as it was: in its form and its gender's picture.
  const evolvingFrom = show ? pokemonNow(pack, show.from) : undefined

  // --- What the session plays (decisions 440 and 447) --------------------------
  // The games' evolution music while the den plays an evolution; their jingle as it is said, the music paused for it.
  useMusicPlace(show && showHow === 'evolved' && message?.serial !== show.serial ? { at: 'session', evolving: true } : undefined)
  useEffect(() => {
    if (saidSerial !== undefined && showHow === 'evolved') sound.cue({ cue: 'jingle', jingle: 'evolved' })
  }, [saidSerial, showHow])
  // A level reached or an item received, as what was awarded or given is read: the games' jingle for it.
  const jingleFor = useEffectEvent((opened: 'rewards' | 'notice') => {
    const kept = state?.at === 'in' ? state : undefined
    const level = opened === 'rewards' ? kept?.rewards?.level : kept?.granted?.level
    const received = opened === 'notice' && (kept?.granted?.items ?? []).some((item) => item.quantity > 0)
    if (level) sound.cue({ cue: 'jingle', jingle: 'levelUp' })
    else if (received) sound.cue({ cue: 'jingle', jingle: 'item' })
  })
  useEffect(() => {
    if (reading) jingleFor(reading)
  }, [reading])

  // Who is on the plain: nobody while a code is asked; whoever this device brings once it has asked; the whole party once in.
  const waits = view.bottom.at === 'room' && view.bottom.popup?.kind === 'waiting'
  const cast = calling ? [] : party ? castOfCharacters(party.members.map((member) => member.character), pack) : waits && brought ? castOfCharacters([brought], pack) : []

  let depth = 0
  let bottom: ReactNode
  if (flooded) {
    depth = 1
    bottom = (
      <Screen key="reaching" kind="flood" label={text.title}>
        {/* Said at once for whoever does not see the screens; the popup says it again, with a way back, to a session slow to reach. */}
        {!slow && (
          <p className="dn-visually-hidden" role="status">
            {text.reaching}
          </p>
        )}
        <Popup open={slow} unasked title={text.reaching} onEscape={onLeave} keys={<OptionButton onClick={onLeave} data-sound="back">{messages.nav.back}</OptionButton>} />
      </Screen>
    )
  } else if (view.bottom.at === 'code' && codeView === 'scan' && !view.bottom.held && camera) {
    depth = 1
    bottom = (
      <Screen key="scan" kind="den" label={text.title}>
        <ScanView
          title={text.title}
          camera={camera({
            onText: (scanned) => (joinCodeIn(scanned) === undefined ? setSaid(text.notAJoinCode) : join(scanned)),
            onProblem: (problem: CameraProblem) => {
              setSaid(messages.import.camera[problem])
              setCodeView('cells')
            },
          })}
          said={said ?? text.aim}
          looking={said === undefined ? messages.import.looking : undefined}
          foot={
            <OptionButton
              onClick={() => {
                setSaid(undefined)
                setCodeView('cells')
              }}
            >
              {messages.import.stop}
            </OptionButton>
          }
        />
      </Screen>
    )
  } else if (view.bottom.at === 'code') {
    const problem = view.bottom.problem
    bottom = (
      <Screen key="code" kind="den" label={text.title}>
        <JoinCode
          typed={typed}
          onTyped={(code) => {
            setTyped(code)
            setSaid(undefined)
          }}
          held={view.bottom.held}
          problem={said ?? (problem ? outWords(problem) : undefined)}
          canScan={camera !== undefined}
          onJoin={() => join(typed)}
          onScan={() => {
            setSaid(undefined)
            setCodeView('scan')
          }}
          onBack={state ? onLeave : onHome}
        />
      </Screen>
    )
  } else if (view.bottom.at === 'room') {
    depth = 2
    const { invitation, reaching, popup } = view.bottom
    // The player's characters made for the campaign played, dead or alive (decision 359); before the campaign is told, the one brought.
    const mine = invitation ? characters.filter((character) => character.campaign.id === invitation.campaign.id) : brought ? [brought] : []
    const current = mine.find((character) => character.id === shown) ?? mine[0]
    const covered = popup !== undefined
    bottom = (
      <Screen key="room" kind="den" label={title}>
        <div className="dn-room" inert={covered}>
          <DenCarousel
            title={invitation ? text.choose(invitation.campaign.name) : text.title}
            entries={mine.map((character) => ({
              id: character.id,
              told: tellCharacter(character.id, character, pack, language, messages),
              strip: { id: character.id, num: pokemonNow(pack, character)?.iconCell ?? 0, name: character.nickname },
            }))}
            shown={current?.id}
            onShow={setShown}
            empty={invitation ? text.noCharacter(invitation.campaign.name) : ''}
            levelLabel={messages.characters.level}
            labels={{ previous: messages.characters.previous, next: messages.characters.next, strip: messages.characters.strip }}
            still={still}
            notice={
              reaching && (
                <p className="dn-note" role="status">
                  {text.reaching}
                </p>
              )
            }
            foot={
              <>
                <OptionButton onClick={onLeave} data-sound="back">{messages.nav.back}</OptionButton>
                {/* Asked only once the game master's side has said which campaign is played: a choice made while the session is
                    still being reached again would not be heard. */}
                {current && (
                  <OptionButton primary disabled={!invitation || reaching} onClick={() => onChoose(current)}>
                    {text.chooseKey}
                  </OptionButton>
                )}
                {/* Put forward when the player has no character of the campaign (decision 128). */}
                {current === undefined ? (
                  <OptionButton primary disabled={!invitation || reaching} aria-label={text.create} onClick={() => invitation && onCreate(invitation)}>
                    {text.createKey}
                  </OptionButton>
                ) : (
                  <OptionButton secondary disabled={!invitation || reaching} aria-label={text.create} onClick={() => invitation && onCreate(invitation)}>
                    {text.createKey}
                  </OptionButton>
                )}
              </>
            }
          />
        </div>
        <RoomPopup popup={popup} words={outWords} onCancel={onCancel} onLeave={onLeave} onAgain={onAgain} onHome={onHome} />
      </Screen>
    )
  } else if (choosing) {
    depth = 4
    bottom = (
      <Screen key="options" kind="menu" label={messages.options.title} scrolls>
        <StepHeader title={messages.options.title} />
        <div className="dn-stack">
          <DeviceChoices />
        </div>
        <div className="dn-foot">
          <OptionButton data-sound="back" onClick={() => setChoosing(false)}>{messages.nav.back}</OptionButton>
        </div>
      </Screen>
    )
  } else {
    depth = 3
    const mine = own?.character
    // Who else is in the party: an evolution may ask for one of them (decision 382).
    const beside: EvolutionContext = { teammates: party && mine ? party.members.filter((member) => member.character.id !== mine.id).map((member) => member.character) : [] }
    // The way out is set apart from the others (decision 372).
    // FORM and the forms offered are drawn as the silhouette of another form, as creation's is (decision 436).
    const other = mine && formChangeOffers(mine, pack, beside)[0]
    const shadow = mine && other && pokemonNow(pack, { species: mine.species, gender: mine.gender, form: other.form })
    const silhouette = shadow && {
      large: (
        <span className="dn-silhouette">
          <PokemonSprite species={shadow} name={shadow.name[language]} scale={0.5} exact frozen decorative />
        </span>
      ),
      small: (
        <span className="dn-silhouette">
          <PokemonIcon num={shadow.iconCell} scale={0.5} />
        </span>
      ),
    }
    const options: HubOption[] = mine
      ? hubOptions(mine, pack, beside, own.forms).map((id) => ({
          id,
          name: hub.options[id],
          hint: hintOf(id, mine, pack, beside, language, messages),
          icon: itemSheetIcon(HUB_ICONS[id]),
          picture: id === 'form' ? silhouette : undefined,
          tone: id === 'exit' ? 'red' : undefined,
        }))
      : []
    // A rest has the Potion, which the data pack names: it is no cell of Showdown's sheet.
    const icons: Record<HubEventId, ItemIcon> = {
      rest: pack.items.potion?.icon ?? itemSheetIcon(EVENT_ICONS.notice),
      forms: itemSheetIcon(HUB_ICONS.form),
      rewards: itemSheetIcon(EVENT_ICONS.rewards),
      notice: itemSheetIcon(EVENT_ICONS.notice),
    }
    const inState = state?.at === 'in' ? state : undefined
    const offered = Array.isArray(own?.forms) && own.forms.length > 0
    const events: HubEvent[] = hubEvents({ resting: own?.resting ?? false, formsOffered: offered, rewards: inState?.rewards !== undefined, notice: inState?.granted !== undefined }).map((id) => ({
      id,
      name: hub.event[id],
      icon: icons[id],
      picture: id === 'forms' ? silhouette?.small : undefined,
      tone: EVENT_TONES[id],
    }))
    const name = mine?.nickname ?? ''
    const rewards = inState?.rewards
    const granted = inState?.granted
    const asked = quitting || leaving !== undefined
    // The evolutions that can happen now, and the one being asked about with what it changes (decisions 169 and 178).
    const ready = mine ? readyEvolutions(mine, pack, beside) : []
    const offers = mine ? evolutionOffers(mine, pack, beside).filter((one) => ready.includes(one.into)) : []
    const chosen = evolving && evolving !== 'pick' ? evolving : undefined
    const offer = chosen?.to === undefined ? undefined : offers.find((one) => one.into === chosen.to)
    // Which of several items it spends: the player's pick (decision 405), or the only one its Bag holds.
    const choices = mine && offer ? itemsToPick(mine, offer.needs) : []
    const spend = chosen?.spend
    const picked = spend ?? (choices.length === 1 ? choices[0] : undefined)
    // Where the item spent gives the look (decision 427), it is asked first, then which of the evolutions.
    const itemFirst = offers.length > 1 && offers.every((one) => one.looks !== undefined)
    const firstItems = mine && itemFirst ? [...new Set(offers.flatMap((one) => itemsToPick(mine, one.needs)))] : []
    /** What an evolution gives, as it is named: in its form, and in the look the item spent gives. */
    const intoName = (one: EvolutionOffer, item?: string): string => (mine ? pokemonNow(pack, evolvedInto(one, mine.gender, item))?.name[language] : undefined) ?? one.into
    // Each as it is: in its form, and a female of a species the engine splits by gender is its female form (decision 409).
    const before = mine ? pokemonNow(pack, mine) : undefined
    const after = mine && offer ? pokemonNow(pack, evolvedInto(offer, mine.gender, picked)) : undefined
    const abilityAfter = mine && before && after ? pack.abilities[abilityAfterEvolving(mine.ability, before, after)] : undefined
    const itemName = (item: string): string => pack.items[item]?.name[language] ?? item
    const spent = (offer?.needs ?? []).flatMap((need) => {
      if (need.need === 'item') return [messages.progress.evolve.spends(itemName(need.item))]
      if (need.need === 'anyItem' && picked !== undefined) return [messages.progress.evolve.spends(itemName(picked))]
      if (need.need === 'money') return [messages.progress.evolve.spendsMoney(need.amount)]
      return []
    })
    const pickingFirstItem = !asked && chosen !== undefined && chosen.to === undefined && chosen.spend === undefined && firstItems.length > 1
    const picking = !asked && (evolving === 'pick' || (chosen !== undefined && chosen.to === undefined && chosen.spend !== undefined)) && offers.length > 0
    const pickingItem = !asked && offer !== undefined && picked === undefined && choices.length > 1
    const confirming = !asked && offer !== undefined && after !== undefined && !pickingItem
    const refused = inState?.changed && inState.changed.id === askedId ? inState.changed.refused : undefined
    const covered = asked || reading !== undefined || pickingFirstItem || picking || pickingItem || confirming
    bottom = (
      // The session's own screen is inside the den, as the code and the choice were: the Pokédex is for a character's pages. After
      // the choice it comes under the den's light (decision 377).
      <Screen key="hub" kind="den" arrival="light" label={title}>
        <DenInside />
        <SessionHub
          title={title}
          // The player's Pokédollars are always there, beside the time (decision 371).
          strip={{ ...strip, money: mine && { text: String(mine.money), label: messages.sheet.money(mine.money) } }}
          events={events}
          said={inState && !inState.linked ? text.lineDown : inState && !inState.hostThere ? text.hostGone : refused !== undefined ? refusalWords(messages.progress.refused, refused) : undefined}
          options={options}
          shown={option?.id}
          direction={option?.direction ?? 1}
          still={reduced}
          labels={{ options: hub.title, previous: hub.previous, next: hub.next, all: hub.all, events: hub.events }}
          onShow={(id, direction) => setOption({ id, direction })}
          onOpen={(id) => {
            if (id === 'exit') setQuitting(true)
            // One evolution ready: it is asked about at once. Several: which one is picked first, or the item first where the
            // item gives the look (decision 427).
            else if (id === 'evolve') setEvolving(ready.length === 1 && ready[0] !== undefined ? { to: ready[0] } : itemFirst ? (firstItems.length === 1 ? { spend: firstItems[0] } : {}) : 'pick')
            else if (id === 'options') setChoosing(true)
            else onOpen(id as HubOpens)
          }}
          onEvent={(id) => (id === 'rest' ? onOpen('rest') : id === 'forms' ? onOpen('form') : setReading(id === 'rewards' ? 'rewards' : 'notice'))}
          covered={covered}
          over={
            <>
              <Popup
                open={asked}
                title={text.quitQuestion}
                onEscape={() => {
                  setQuitting(false)
                  leaving?.stay()
                }}
                keys={
                  <>
                    <OptionButton
                      onClick={() => {
                        setQuitting(false)
                        if (leaving) leaving.leave()
                        else onLeave()
                      }}
                    >
                      {text.yes}
                    </OptionButton>
                    <OptionButton
                      primary
                      onClick={() => {
                        setQuitting(false)
                        leaving?.stay()
                      }}
                    >
                      {text.no}
                    </OptionButton>
                  </>
                }
              />
              <Popup
                open={!asked && reading === 'rewards' && rewards !== undefined}
                title={hub.event.rewards}
                onEscape={() => setReading(undefined)}
                keys={
                  <OptionButton
                    primary
                    onClick={() => {
                      setReading(undefined)
                      onRewardsRead()
                    }}
                  >
                    {text.rewardsRead}
                  </OptionButton>
                }
              >
                {rewards && (
                  <p>
                    {text.rewards(rewards.encounter, name, rewards.exp, rewards.money)}
                    {rewards.level ? ` ${text.levelUp(name, rewards.level.to)}` : ''}
                  </p>
                )}
              </Popup>
              <Popup
                open={!asked && reading === 'notice' && granted !== undefined}
                title={hub.event.notice}
                onEscape={() => setReading(undefined)}
                keys={
                  <OptionButton
                    primary
                    onClick={() => {
                      setReading(undefined)
                      onGrantedRead()
                    }}
                  >
                    {messages.progress.granted.read}
                  </OptionButton>
                }
              >
                {granted && <p>{grantedSentences(granted, name, (id) => pack.items[id]?.name[language] ?? id, messages).join(' ')}</p>}
              </Popup>
              <Popup
                open={pickingFirstItem}
                title={messages.progress.evolve.whichItem}
                onEscape={() => setEvolving(undefined)}
                keys={
                  <>
                    {firstItems.map((item) => (
                      <OptionButton key={item} onClick={() => setEvolving({ spend: item })}>
                        {itemName(item)}
                      </OptionButton>
                    ))}
                    <OptionButton primary onClick={() => setEvolving(undefined)}>
                      {text.no}
                    </OptionButton>
                  </>
                }
              />
              <Popup
                open={picking}
                title={hub.options.evolve}
                onEscape={() => setEvolving(undefined)}
                keys={
                  <>
                    {offers.map((one) => (
                      <OptionButton key={one.into} onClick={() => setEvolving({ to: one.into, ...(spend === undefined ? {} : { spend }) })}>
                        {intoName(one, spend)}
                      </OptionButton>
                    ))}
                    <OptionButton primary onClick={() => setEvolving(undefined)}>
                      {text.no}
                    </OptionButton>
                  </>
                }
              />
              <Popup
                open={pickingItem}
                title={messages.progress.evolve.whichItem}
                onEscape={() => setEvolving(undefined)}
                keys={
                  <>
                    {choices.map((item) => (
                      <OptionButton key={item} onClick={() => offer && setEvolving({ to: offer.into, spend: item })}>
                        {itemName(item)}
                      </OptionButton>
                    ))}
                    <OptionButton primary onClick={() => setEvolving(undefined)}>
                      {text.no}
                    </OptionButton>
                  </>
                }
              />
              <Popup
                open={confirming}
                title={after ? messages.progress.evolve.question(name, after.name[language]) : ''}
                onEscape={() => setEvolving(undefined)}
                keys={
                  <>
                    <OptionButton
                      onClick={() => {
                        if (offer) setAskedId(onChange({ do: 'evolve', to: offer.into, ...(spend === undefined ? {} : { spend }) }))
                        setEvolving(undefined)
                      }}
                    >
                      {text.yes}
                    </OptionButton>
                    <OptionButton primary onClick={() => setEvolving(undefined)}>
                      {text.no}
                    </OptionButton>
                  </>
                }
              >
                {abilityAfter && <p>{messages.progress.evolve.ability(abilityAfter.name[language])}</p>}
                {spent.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </Popup>
            </>
          }
        />
      </Screen>
    )
  }

  // The campaign a character is being chosen for, once the session has told it.
  const chosenFor = view.bottom.at === 'room' ? view.bottom.invitation : undefined
  return (
    // A session's own screens, with no fight under way: the next fight to start is entered (decision 527).
    <DualScreen depth={depth} fight="none">
      <DenScreen
        key={DEN}
        label={title}
        light={calling ? 'call' : 'den'}
        weather={calling ? 'rain' : 'clear'}
        sky={calling ? undefined : skyAt(hour)}
        cast={cast}
        stage={PARTY_MAX}
        evolution={show && evolvingFrom ? { id: show.id, from: evolvingFrom, serial: show.serial } : undefined}
        onEvolved={evolved}
        ground={calling ? <Halos key="halos" /> : undefined}
        cover={burst.cover}
      >
        {/* The campaign's cutscene and its title, while a character is chosen for it (decision 573): they go as the player is let in. */}
        <CampaignCutIn shown={chosenFor && { id: chosenFor.campaign.id, name: chosenFor.campaign.name, cutscenes: chosenFor.look?.cutscenes ?? [] }} still={still} />
        {/* What is said on the den for a moment (decision 366): it rises from the screen's bottom edge, and goes back down. */}
        <MotionConfig reducedMotion="user">
          <AnimatePresence>
            {message && message.text !== '' && (
              <motion.p
                key={message.serial}
                className="dn-den-said"
                role="status"
                initial={{ y: '100%' }}
                animate={{ y: 0, transition: { duration: DURATION.move, ease: EASE.out } }}
                exit={{ y: '100%', transition: { duration: DURATION.quick, ease: EASE.in } }}
              >
                {message.text}
              </motion.p>
            )}
          </AnimatePresence>
        </MotionConfig>
      </DenScreen>
      {bottom}
    </DualScreen>
  )
}

/** What an option would open now, in a line under its name: the points that wait, what it would evolve into. */
function hintOf(option: HubOptionId, character: CharacterDocument, pack: DataPack, beside: EvolutionContext, language: 'en' | 'fr', messages: ReturnType<typeof useMessages>): string | undefined {
  const text = messages.progress.open
  if (option === 'points') {
    const left = pointsLeft(character)
    return text.pointsHint(Math.max(0, left.tv), Math.max(0, left.attributes))
  }
  if (option === 'evolve') {
    const [into] = readyEvolutions(character, pack, beside)
    const first = evolutionOffers(character, pack, beside).find((one) => one.into === into)
    return first === undefined ? undefined : text.evolveReady(pokemonNow(pack, evolvedInto(first, character.gender))?.name[language] ?? first.into)
  }
  return undefined
}

interface RoomPopupProps {
  popup: JoinPopup | undefined
  /** A way of being out, in words. */
  words: (out: Out) => string
  onCancel: () => void
  onLeave: () => void
  onAgain: () => void
  onHome: () => void
}

/**
 * What comes over the waiting room (decisions 359 and 363): the wait for the
 * game master, with a way to take the request back; the game master away;
 * the session closed; or another way of being out, with a way back and a way
 * to try again. Each came by itself: none takes a key held ready.
 */
function RoomPopup({ popup, words, onCancel, onLeave, onAgain, onHome }: RoomPopupProps) {
  const messages = useMessages()
  const text = messages.session.join
  const out = popup?.kind === 'out' ? popup.out : undefined
  return (
    <>
      <Popup
        open={popup?.kind === 'waiting'}
        unasked
        title={
          <>
            {text.waitingForApproval}
            <WaitingDots />
          </>
        }
        onEscape={onCancel}
        keys={<OptionButton onClick={onCancel}>{text.cancel}</OptionButton>}
      />
      <Popup open={popup?.kind === 'hostAway'} unasked title={text.hostAway} onEscape={onLeave} keys={<OptionButton onClick={onLeave} data-sound="back">{messages.nav.back}</OptionButton>} />
      <Popup
        open={popup?.kind === 'closed'}
        unasked
        title={text.closed}
        onEscape={onHome}
        keys={
          <OptionButton primary onClick={onHome}>
            {text.ok}
          </OptionButton>
        }
      />
      <Popup
        open={out !== undefined}
        unasked
        title={out ? words(out) : ''}
        onEscape={onHome}
        keys={
          <>
            <OptionButton onClick={onHome} data-sound="back">{messages.nav.back}</OptionButton>
            <OptionButton primary onClick={onAgain}>
              {text.again}
            </OptionButton>
          </>
        }
      />
    </>
  )
}
