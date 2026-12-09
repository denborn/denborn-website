import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useState } from 'react'
import type { DataPack } from '../../data/types'
import { sampleCharacter, sampleRules } from '../../domain/samples'
import type { Party } from '../../shared/protocol/session'
import { CAMPAIGN_SCHEMA_VERSION, type CampaignDocument } from '../../shared/schema/campaign'
import { DEFAULT_LOOK } from '../../shared/schema/look'
import type { CharacterDocument } from '../../shared/schema/character'
import { DualScreenFrame } from '../../ui'
import { Device, Note, Phone, usePack } from '../../ui/stories/board'
import { sampleFord, sampleQuarry } from '../encounters/samples'
import { HostHub } from './HostHub'
import { JoinSession } from './JoinSession'
import { TeamScreen } from './TeamScreen'
import type { GuestState, Out } from './guest'
import { type HostSession, hostStep } from './host'
import type { HostLine } from './run-host'

const CODE = 'K7PQ4X'
const ORIGIN = 'https://denborn-website.kori-san.workers.dev'
const CAMPAIGN = { id: 'Hn4wB9cE2yU6sJ5d', name: 'Les Égarés de Denborn' }

/** A few characters of the sample campaign, of different species, for the board. */
function heroes(pack: DataPack): CharacterDocument[] {
  const base = sampleCharacter(pack, 12, 'Braise', 4, 2)
  const of = (id: string, nickname: string, species: string, level: number, gender: CharacterDocument['gender']): CharacterDocument => ({ ...base, id, nickname, species, level, gender })
  return [
    of('hero-braise-0001', 'Braise', 'charmander', 12, 'M'),
    of('hero-volt-00001', 'Volt', 'pikachu', 11, 'F'),
    of('hero-mousse-0001', 'Mousse', 'bulbasaur', 12, 'M'),
    of('hero-ombre-0001', 'Ombre', 'gastly', 13, 'M'),
    of('hero-galet-0001', 'Galet', 'geodude', 10, 'F'),
  ]
}

function campaign(pack: DataPack, characters: CharacterDocument[] = []): CampaignDocument {
  const rules = { ...sampleRules(pack, 4), version: 1 }
  return { kind: 'denborn.campaign', schemaVersion: CAMPAIGN_SCHEMA_VERSION, ...CAMPAIGN, revision: 4, dataPackVersion: pack.version, look: DEFAULT_LOOK, rulesHistory: [rules], characters, encounters: [sampleQuarry(pack, rules), sampleFord(pack, rules)] }
}

interface HostArgs {
  line: HostLine
  /** How many characters are in. */
  party: number
  /** A fight kept from an earlier visit that cannot be taken up again (decision 139). */
  stale: boolean
  /** The third member is dead: what REST says for it (decision 173). */
  dead: boolean
  /** The first member is a Wash Rotom, in a campaign where forms change on the game master's offer (decision 389). */
  forms: boolean
  /** The game master's MUSIC key (decision 456): on the board until the owner approves it. */
  music: boolean
  /** A fight is under way: BACK TO THE FIGHT drops in, and the party's sheets wait for its end. */
  fighting?: boolean
}

function Hosting({ line, party, stale, dead, forms, music, fighting = false }: HostArgs) {
  const pack = usePack()
  const [did, setDid] = useState('')
  // HOST A SESSION pressed on the board: the relay is being reached, and answers after a while.
  const [reach, setReach] = useState<{ serial: number; answersIn: number; up: boolean }>()
  useEffect(() => {
    if (!reach || reach.up) return
    const answer = window.setTimeout(() => setReach({ ...reach, up: true }), reach.answersIn)
    return () => window.clearTimeout(answer)
  }, [reach])
  const host = (answersIn: number): void => setReach({ serial: (reach?.serial ?? 0) + 1, answersIn, up: false })
  const [braise, volt, mousse, ombre, galet] = heroes(pack)
  const first = forms && braise ? { ...braise, species: 'rotom', form: 'rotomwash', ability: 'levitate', gender: 'N' as const, nickname: 'Lessive' } : braise
  const all = [first, volt, mousse && dead ? { ...mousse, hp: 0, condition: { state: 'dead' as const } } : mousse].filter((character) => character !== undefined)
  const [session, setSession] = useState<HostSession>(() => ({
    // Forms changed on the game master's offer, where the board asks for FORMS.
    campaign: forms ? { ...campaign(pack), rulesHistory: campaign(pack).rulesHistory.map((rules) => ({ ...rules, forms: 'offered' as const })) } : campaign(pack),
    revision: 3,
    party: all.slice(0, party).map((character, index) => ({ peer: `peer-${index}`, character, present: index !== 1 })),
    requests: [
      ...(ombre ? [{ peer: 'peer-ombre', character: ombre, standing: 'new' as const }] : []),
      ...(galet ? [{ peer: 'peer-galet', character: { ...galet, level: 11, exp: 1400, hp: 31, money: 3250 }, kept: { ...galet, exp: 1010, hp: 12, money: 2900 }, standing: 'newer' as const }] : []),
    ],
  }))
  // On the board the buttons change what is shown, the way the real session would.
  const approve = (peer: string, keep: 'theirs' | 'mine'): void => {
    const request = session.requests.find((entry) => entry.peer === peer)
    if (!request) return
    const character = keep === 'mine' && request.kept ? request.kept : request.character
    setSession({ ...session, requests: session.requests.filter((entry) => entry !== request), party: [...session.party, { peer, character, present: true }] })
  }
  const shared = {
    pack,
    session,
    code: CODE,
    origin: ORIGIN,
    line: reach ? (reach.up ? ('up' as const) : ('connecting' as const)) : line,
    onApprove: approve,
    onDecline: (peer: string) => setSession({ ...session, requests: session.requests.filter((entry) => entry.peer !== peer) }),
    onRemove: (peer: string) => setSession({ ...session, party: session.party.filter((member) => member.peer !== peer) }),
    // A rest is played by the session's real logic: the board shows what it answers.
    onRest: (character: string) => {
      const step = hostStep(session, { on: 'rest', character }, pack)
      setSession(step.session)
      return step.refused
    },
    onGrant: () => setDid('GIVE OR TAKE was opened.'),
    onOfferForms: forms ? () => setDid('FORMS was opened.') : undefined,
    onMusic: music ? () => setDid('MUSIC was opened.') : undefined,
    onEnd: () => setDid('The session was ended.'),
    onEncounter: (id: string | undefined) => setDid(id === undefined ? 'A new encounter was asked for.' : `The encounter ${id} is being prepared.`),
    onLaunch: (id: string) => setDid(`The encounter ${id} was launched.`),
    stale: stale ? { name: 'La carrière', onRestart: () => setDid('The fight was started again.'), onEnd: () => setDid('The fight was ended.') } : undefined,
    fight: fighting ? { name: 'La carrière', onBack: () => setDid('Back to the fight.') } : undefined,
    onCopy: () => Promise.resolve(true),
    onBack: () => setDid('Back to the campaign’s sheet: the session goes on.'),
  }
  return (
    <Phone>
      <Note>
        Decision 583, to be judged here: the game master’s session as the players see theirs. The den of every page, dry and lit by the hour of this device, the
        party walking on the plain, the join code over it; inside the den the hub. A player asking to come in drops in as an event: its key opens the question,
        LET IN or REFUSE (the second one asking has a copy here that differs: both are told, and the game master picks). The options: ENCOUNTERS (their wheel,
        LAUNCH and PREPARE, the green way to a new one), PARTY (its wheel, REST, GIVE OR TAKE, FORMS where forms are offered, REMOVE), MUSIC, INVITE (the code, its
        QR code, COPY THE LINK), CAMPAIGN (back to its sheet, the session goes on) and, last and red, END THE SESSION, which asks. New, to be judged: the buttons
        above host a session whose relay answers at once, in 1.5 s or in 6 s. While it is reached the den is red and bursts, the join code over the burst, and
        the bottom screen is the burst’s red, as a player’s are (decisions 358 and 374); the burst then draws back onto the dry den and the hub. A relay not
        reached after two seconds hides the hub no longer: the burst draws back, and the hub says “Reaching the relay…” in its events’ place, so that the game
        master can still prepare an encounter or end the session. With reduced motion there is no burst: the hub is there at once, saying the same. {did}
      </Note>
      <div className="sb-tools">
        <button type="button" onClick={() => host(60)}>
          Host: the relay reached at once
        </button>
        <button type="button" onClick={() => host(1500)}>
          Host: reached in 1.5 s
        </button>
        <button type="button" onClick={() => host(6000)}>
          Host: reached in 6 s
        </button>
        <button type="button" onClick={() => setReach(undefined)}>
          Back to the line set
        </button>
      </div>
      <Device width={412} height={660}>
        <DualScreenFrame route="session" depth={3}>
          {/* A session hosted on the board is another visit; the relay answering is not. */}
          <HostHub key={`${reach?.serial ?? line}-${party}-${dead}-${forms}`} {...shared} latency={48} />
        </DualScreenFrame>
      </Device>
    </Phone>
  )
}

/** Each way of being out, under a plain name: the board's controls and addresses take no spaces. */
const OUTS: Record<string, Out> = {
  refusedFull: { why: 'refused', reason: 'full' },
  refusedDeclined: { why: 'refused', reason: 'declined' },
  refusedOtherCampaign: { why: 'refused', reason: 'other-campaign' },
  refusedBreaksRules: { why: 'refused', reason: 'invalid' },
  refusedAlreadyIn: { why: 'refused', reason: 'already-in' },
  refusedOtherData: { why: 'refused', reason: 'other-data' },
  removed: { why: 'removed' },
  left: { why: 'left' },
  ended: { why: 'ended' },
  noSuchSession: { why: 'noSession' },
  elsewhere: { why: 'elsewhere' },
  update: { why: 'update' },
}

interface JoinArgs {
  step: 'code' | 'reaching' | 'hostAway' | 'choosing' | 'choosingNone' | 'asking' | 'waiting' | 'in' | 'inResting' | 'inRewarded' | 'inGranted' | 'inHostAway' | 'inLineDown' | 'inEvolvingSweet' | 'inEvolvingMoney' | 'inEvolvingForms' | 'out'
  out: keyof typeof OUTS
}

function Joining({ step: asked, out }: JoinArgs) {
  const pack = usePack()
  // A code entered on the board: the session is being reached, and answers after a while, as a relay does.
  // A request made on the board: it waits for the game master, who lets the player in after a while.
  const [reach, setReach] = useState<{ at: 'reaching'; answersIn: number } | { at: 'choosing' } | { at: 'waiting' } | { at: 'in' }>()
  useEffect(() => {
    if (reach?.at === 'reaching') {
      const answer = window.setTimeout(() => setReach({ at: 'choosing' }), reach.answersIn)
      return () => window.clearTimeout(answer)
    }
    if (reach?.at === 'waiting') {
      const letIn = window.setTimeout(() => setReach({ at: 'in' }), 1500)
      return () => window.clearTimeout(letIn)
    }
  }, [reach])
  const step = reach?.at ?? asked
  const characters = heroes(pack).map((character) => ({ ...character, campaign: { ...CAMPAIGN, rulesVersion: 1 } }))
  const members = characters.slice(0, 4).map((character, index) => ({ character, present: index !== 2, resting: false }))
  const party: Party = { revision: 5, campaign: CAMPAIGN, you: characters[1]?.id ?? '', members }
  // The player's own character with points its levels brought still to place, resting at a Pokémon Center.
  const fresh = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
  const resting: Party = {
    ...party,
    members: members.map((member, index) =>
      index === 1 ? { ...member, resting: true, character: { ...member.character, ivs: { ...fresh, spe: 12 }, evs: { ...fresh, spe: 30 }, attributes: { ...member.character.attributes, gained: { ...member.character.attributes.gained, strength: 4 } } } } : member,
    ),
  }
  // The player's own character ready to evolve in one of the new ways (decisions 404, 405 and 408).
  const evolving = (changes: Partial<CharacterDocument>): Party => ({
    ...party,
    members: members.map((member, index) => (index === 1 ? { ...member, character: { ...member.character, ...changes } } : member)),
  })
  const sweets = evolving({ species: 'milcery', level: 30, bag: [{ item: 'strawberrysweet', quantity: 1 }, { item: 'lovesweet', quantity: 2 }] })
  const coins = evolving({ species: 'gimmighoul', level: 20, money: 1500 })
  // A Pikachu with a Thunder Stone: Raichu or an Alolan Raichu, the player's pick (decision 392).
  const forms = evolving({ species: 'pikachu', level: 30, bag: [{ item: 'thunderstone', quantity: 1 }] })
  const states: Record<JoinArgs['step'], GuestState | undefined> = {
    code: undefined,
    reaching: { at: 'reaching' },
    hostAway: { at: 'hostAway' },
    // The campaign has a cutscene: it comes onto the den with the campaign's title while a character is chosen (decision 573). The other has none: its panel is the empty one.
    choosing: { at: 'choosing', invitation: { campaign: CAMPAIGN, dataPackVersion: pack.version, rules: sampleRules(pack, 4), look: { cutscenes: ['pokewood-24', 'pokewood-39'], scene: 'forest' } } },
    choosingNone: { at: 'choosing', invitation: { campaign: { id: 'another-campaign', name: 'Night Shift' }, dataPackVersion: pack.version, rules: sampleRules(pack, 4) } },
    asking: { at: 'asking' },
    waiting: { at: 'waiting' },
    in: { at: 'in', party, linked: true, hostThere: true },
    inResting: { at: 'in', party: resting, linked: true, hostThere: true },
    inRewarded: { at: 'in', party, linked: true, hostThere: true, rewards: { encounter: 'La carrière', exp: 412, money: 2880, level: { from: 11, to: 12 } } },
    inGranted: {
      at: 'in',
      party,
      linked: true,
      hostThere: true,
      granted: { exp: 300, money: -150, items: [{ item: 'superpotion', quantity: 2 }, { item: 'thunderstone', quantity: 1 }, { item: 'revive', quantity: -1 }], level: { from: 11, to: 12 } },
    },
    inHostAway: { at: 'in', party, linked: true, hostThere: false },
    inLineDown: { at: 'in', party, linked: false, hostThere: true },
    inEvolvingSweet: { at: 'in', party: sweets, linked: true, hostThere: true },
    inEvolvingMoney: { at: 'in', party: coins, linked: true, hostThere: true },
    inEvolvingForms: { at: 'in', party: forms, linked: true, hostThere: true },
    out: { at: 'out', ...(OUTS[out] ?? { why: 'ended' }) },
  }
  const nothing = (): void => undefined
  return (
    <Phone>
      <div className="sb-tools">
        <button type="button" onClick={() => setReach({ at: 'reaching', answersIn: 60 })}>
          Enter a code: reached at once
        </button>
        <button type="button" onClick={() => setReach({ at: 'reaching', answersIn: 1500 })}>
          Enter a code: reached in 1.5 s
        </button>
        <button type="button" onClick={() => setReach({ at: 'reaching', answersIn: 6000 })}>
          Enter a code: reached in 6 s
        </button>
        <button type="button" onClick={() => setReach({ at: 'waiting' })}>
          Ask, and be let in after 1.5 s
        </button>
        <button type="button" onClick={() => setReach(undefined)}>
          Back to the step set
        </button>
      </div>
      <Device width={412} height={660}>
        {/* The app's own frame, so that going from one step to the next moves as it does in the app. */}
        <DualScreenFrame route="session" depth={1}>
          <JoinSession
            // A code entered is another visit: what the last one saw is not this one's. A request and its answer are one visit.
            key={reach === undefined ? 'set' : reach.at === 'waiting' || reach.at === 'in' ? 'asked' : 'entered'}
            pack={pack}
            code={step === 'code' ? undefined : CODE}
            state={states[step]}
            characters={characters.slice(0, 2)}
            brought={characters[1]}
            latency={step === 'inLineDown' ? undefined : 48}
            // The board has no camera: the key shows, and brings a picture with nothing in it.
            camera={() => <div className="dn-camera" />}
            onCode={nothing}
            onChoose={nothing}
            onCreate={nothing}
            onCancel={nothing}
            onLeave={nothing}
            onRewardsRead={nothing}
            onGrantedRead={nothing}
            onOpen={nothing}
            onChange={() => undefined}
            onAgain={nothing}
            onHome={nothing}
          />
        </DualScreenFrame>
      </Device>
    </Phone>
  )
}

/** The party as a member reads it: everyone on a wheel, each with its sheet. */
function Team() {
  const pack = usePack()
  const characters = heroes(pack).map((character) => ({ ...character, campaign: { ...CAMPAIGN, rulesVersion: 1 } }))
  const members = characters.map((character, index) => ({
    character: index === 3 ? { ...character, hp: 0, condition: { state: 'dead' as const } } : character,
    present: index !== 2,
    resting: false,
  }))
  const party: Party = { revision: 5, campaign: CAMPAIGN, you: characters[1]?.id ?? '', members }
  const [opened, setOpened] = useState<string>()
  const [looked, setLooked] = useState<string>()
  /** One more each time the party is come back to: the screen is then a new one, as after a sheet. */
  const [visit, setVisit] = useState(0)
  return (
    <Phone>
      <div className="sb-tools">
        <button type="button" onClick={() => setVisit(visit + 1)}>
          Come back from a sheet
        </button>
      </div>
      <Device width={412} height={660}>
        <DualScreenFrame route="team" depth={2}>
          <TeamScreen key={visit} pack={pack} party={party} looked={looked} onLook={setLooked} onOpen={setOpened} onBack={() => undefined} />
        </DualScreenFrame>
      </Device>
      <Note>
        ÉQUIPE, from the hub (decision 367): everyone in the session on a wheel, in the order of their names, the reader’s own with
        its lamp lit; the Pokédex’s top screen shows the one the wheel rests on. Along the bottom, who the one in the middle is, whether
        its player is here, and DEAD or DOWN when it is; SHEET opens its sheet (opened here: {opened ?? 'none'}). A teammate’s sheet has
        no Share, and no Bag while it stands. Back from a sheet, the wheel is on the one it was left on (decision 370): turn it, then
        press the button above.
      </Note>
    </Phone>
  )
}

const meta = { title: 'Screens/Session' } satisfies Meta
export default meta

/** The game master hosting: the join code, who asks to come in, who is in. */
export const Join: StoryObj<JoinArgs> = {
  args: { step: 'code', out: 'refusedFull' },
  argTypes: {
    step: { control: 'select', options: ['code', 'reaching', 'hostAway', 'choosing', 'choosingNone', 'asking', 'waiting', 'in', 'inResting', 'inRewarded', 'inGranted', 'inHostAway', 'inLineDown', 'inEvolvingSweet', 'inEvolvingMoney', 'inEvolvingForms', 'out'] },
    out: { control: 'select', options: Object.keys(OUTS) },
  },
  render: (args) => (
    <>
      <Joining {...args} />
      <Note>
        A player’s side, from the home’s JOIN (decisions 357 to 363). Set <code>step</code> to walk it. “code”: the den turned red,
        halos round it, and under it the code’s six cells with BACK, JOIN and the kit’s QR key (decision 373). “reaching”: the den
        bursts and stays covered for as long as the session takes to reach, while the bottom screen goes to the burst’s red and stays
        that red (decision 374); after two seconds a popup says the session is being reached, with BACK. The buttons above enter a
        code and have the session answer at once, in 1.5 s or in 6 s: the burst then draws back onto the waiting room, and the choice
        comes back from the red with it: the den dry, lit by the hour of this device, and below the player’s characters made for the
        campaign, dead or alive, as the list of characters shows them, with CHOOSE and CREATE (decision 128; “choosingNone” has
        none). New with the campaigns (decision 573): on “choosing” the campaign’s cutscene and its title come onto the den, and
        leave it as the player is let in; a campaign with no cutscene (“choosingNone”) has the empty panel. “asking” and “waiting”: the one chosen is on the plain, and WAITING
        FOR APPROVAL comes over the choice, its dots coming one by one, with CANCEL. “Ask, and be let in” plays what follows
        (decision 377): the box shrinks away, the den’s light pours down the bottom screen in squares, and breaks up onto the hub,
        which is inside the den as the code and the choice were, and no screen of the Pokédex. “in”: the party round the den and the hub below
        (the strip with the player’s Pokédollars beside the time, decision 371; the options, MOVES first, decision 680, EXIT SESSION last and red in their
        strip, decision 372); “inResting”, “inRewarded” and “inGranted” drop an event into the opening over the options; “inHostAway” and “inLineDown” say so there.
        New, to be approved: “inEvolvingSweet”, the player’s Milcery holds a Strawberry Sweet and two Love Sweets; open EVOLVE, and before
        the question comes “Which one will it use?” with one key a Sweet and NOT NOW (decision 405), then the question says which is
        used up. “inEvolvingMoney”, a Gimmighoul with 1,500 Pokédollars: the question says “Spent: 999 Pokédollars.” (decision 408).
        New with the forms, to be approved: “inEvolvingSweet” now asks the Sweet first, then which cream, each key named by the look the
        Sweet gives (“Ruby Cream Love Sweet Alcremie”, decision 427); “inEvolvingForms”, a Pikachu with a Thunder Stone, is offered
        Raichu and Alolan Raichu, each key named by what it gives (decision 392).
        With <code>step</code> on “out”, set <code>out</code> to read each way of
        being out: what is wrong with a code is said under its cells, the session closed has its own popup, every other way a popup
        with BACK and TRY AGAIN.
      </Note>
    </>
  ),
}

/** Everyone in the session, and the way to each one's sheet. */
export const TheParty: StoryObj = { name: 'The party', render: () => <Team /> }

export const Host: StoryObj<HostArgs> = {
  name: 'The game master’s hub',
  args: { line: 'up', party: 2, stale: false, dead: false, forms: true, music: true, fighting: false },
  argTypes: { line: { control: 'select', options: ['connecting', 'up', 'down', 'replaced', 'notHost', 'update', 'ended'] }, party: { control: { type: 'range', min: 0, max: 3 } } },
  render: (args) => <Hosting {...args} />,
}
