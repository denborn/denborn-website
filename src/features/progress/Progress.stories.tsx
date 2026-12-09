import type { Meta, StoryObj } from '@storybook/react-vite'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import type { DataPack } from '../../data/types'
import { maxHpOf } from '../../domain/character-check'
import { formChangeOffers, formChanged } from '../../domain/form-change'
import { type PokemonHolder, pokemonNow } from '../../domain/pokemon-now'
import { sheetNumbers } from '../../domain/sheet'
import { SAMPLE_CAMPAIGN, sampleRules } from '../../domain/samples'
import { expForLevel } from '../../game-rules/exp'
import { PARTY_MAX } from '../../game-rules/party'
import { useLanguage, useMessages } from '../../i18n'
import { type SheetChange, encodeMessage } from '../../shared/protocol/session'
import { CAMPAIGN_SCHEMA_VERSION, type CampaignDocument } from '../../shared/schema/campaign'
import { DEFAULT_LOOK } from '../../shared/schema/look'
import type { CharacterDocument } from '../../shared/schema/character'
import { newId } from '../../storage/ids'
import { HUB_ICONS, itemSheetIcon } from '../../data/sprites'
import { DenInside, DualScreen, PokemonIcon, PokemonSprite, Screen, StepHeader } from '../../ui'
import { DURATION, EASE } from '../../ui/motion'
import { skyAt } from '../../ui/sky'
import { Note, Phone, usePack } from '../../ui/stories/board'
import { sampleHero } from '../battle/samples'
import { castOfCharacters } from '../characters/cast'
import { DEN, DenScreen } from '../home/DenScreen'
import { type HostSession, type HostStep, hostStep, partyFor } from '../session/host'
import { useDeviceStrip } from '../battle/device-strip'
import { SessionHub } from '../session/SessionHub'
import { Portrait } from '../sheet/Portrait'
import { FormOfferView } from './FormOfferView'
import { FormScreen } from './FormScreen'
import { GrantScreen } from './GrantScreen'
import { ProgressScreen, type ProgressView } from './ProgressScreen'

/** The device whose seat the board shows. */
const YOU = 'peer-you'
const zero = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
const even = { strength: 50, dexterity: 50, endurance: 50, perception: 50, charisma: 50, intelligence: 50 }
const none = { strength: 0, dexterity: 0, endurance: 0, perception: 0, charisma: 0, intelligence: 0 }

/** A hero with a few changes, at the HP its changed sheet gives it unless the changes say otherwise. */
function hero(pack: DataPack, id: string, species: string, level: number, nickname: string, changes: Partial<CharacterDocument> = {}): CharacterDocument {
  const made: CharacterDocument = { ...sampleHero(pack, sampleRules(pack, 4), id, species, level, nickname), exp: expForLevel(level) + 40, ...changes }
  return 'hp' in changes ? made : { ...made, hp: maxHpOf(made, pack) ?? made.hp }
}

type Who = 'braise' | 'volt' | 'ombre' | 'mousse'

/**
 * The party of the board, with the seat shown first. Braise has points to
 * place and its evolution's level; Volt has a Thunder Stone and a Bag worth
 * opening; Ombre lacks the Linking Cord; Mousse is down, its Bag open to the
 * others, unless `mousseUp`.
 */
function partyOf(pack: DataPack, seat: Who, mousseUp = false): CharacterDocument[] {
  const all: Record<Who, CharacterDocument> = {
    braise: hero(pack, 'hero-braise-0001', 'charmander', 18, 'Braise', {
      ivs: { ...zero, hp: 6, atk: 10, spe: 5 },
      evs: { ...zero, atk: 40, spe: 20 },
      attributes: { creation: even, gained: { ...none, strength: 6, dexterity: 4 } },
      bag: [{ item: 'potion', quantity: 2 }],
      status: 'psn',
    }),
    volt: hero(pack, 'hero-volt-00001', 'pikachu', 18, 'Volt', {
      ivs: { ...zero, spe: 31, spa: 2 },
      evs: { ...zero, spe: 91 },
      attributes: { creation: even, gained: { ...none, dexterity: 17 } },
      heldItem: 'oranberry',
      bag: [
        { item: 'potion', quantity: 3 },
        { item: 'ether', quantity: 1 },
        { item: 'ppup', quantity: 2 },
        { item: 'thunderstone', quantity: 1 },
        { item: 'leftovers', quantity: 1 },
        { item: 'xattack', quantity: 1 },
      ],
    }),
    ombre: hero(pack, 'hero-ombre-0001', 'haunter', 26, 'Ombre', { ivs: { ...zero, spa: 31, spe: 17 }, evs: { ...zero, spa: 132 }, attributes: { creation: even, gained: { ...none, intelligence: 25 } }, bag: [] }),
    mousse: hero(pack, 'hero-mousse-0001', 'bulbasaur', 12, 'Mousse', {
      ivs: { ...zero, hp: 22 },
      evs: { ...zero, hp: 61 },
      attributes: { creation: even, gained: { ...none, endurance: 11 } },
      bag: [
        { item: 'revive', quantity: 1 },
        { item: 'superpotion', quantity: 4 },
      ],
      ...(mousseUp ? {} : { hp: 0, condition: { state: 'downed', stacks: 2 } }),
    }),
  }
  const hurt = (character: CharacterDocument, by: number): CharacterDocument => ({ ...character, hp: Math.max(1, character.hp - by), moves: character.moves.map((slot, at) => (at < 2 ? { ...slot, pp: Math.max(0, slot.pp - 7) } : slot)) })
  all.braise = hurt(all.braise, 21)
  all.volt = hurt(all.volt, 9)
  return [all[seat], ...(Object.keys(all) as Who[]).filter((who) => who !== seat).map((who) => all[who])]
}

/** A session of the board's campaign with that party in it; when asked, the game master has just started a rest for the seat's character. */
function sessionOf(pack: DataPack, characters: CharacterDocument[], resting: boolean): HostSession {
  const campaign: CampaignDocument = { kind: 'denborn.campaign', schemaVersion: CAMPAIGN_SCHEMA_VERSION, ...SAMPLE_CAMPAIGN, revision: 1, dataPackVersion: pack.version, look: DEFAULT_LOOK, rulesHistory: [sampleRules(pack, 4)], characters, encounters: [] }
  const session: HostSession = { campaign, revision: 1, requests: [], party: characters.map((character, index) => ({ peer: index === 0 ? YOU : `peer-${index}`, character, present: true })) }
  return resting && characters[0] ? hostStep(session, { on: 'rest', character: characters[0].id }, pack).session : session
}

interface Seat {
  session: HostSession
  /** What the game master's side last answered to the seat. */
  changed?: { id: string; refused?: string }
}

/** What the seat's device would hear of a step of the game master's side. */
function heard(seat: Seat, step: HostStep): Seat {
  const answer = step.send.flatMap(({ to, message }) => (to.includes(YOU) && message.t === 'changeAnswer' ? [message] : [])).at(-1)
  return { session: step.session, ...(answer ? { changed: { id: answer.id, ...(answer.refused ? { refused: answer.refused } : {}) } } : seat.changed ? { changed: seat.changed } : {}) }
}

interface PlayerArgs {
  view: ProgressView
  who: Who
  resting: boolean
  /** Shows what is said while the game master's side cannot be asked. */
  hostAway: boolean
  /** The seat's first move has no PP left. */
  spent?: boolean
}

/** A player's seat, played by the real logic of the game master's side: what a button asks is answered as a session would answer it. */
function Player({ view, who, resting, hostAway, spent = false }: PlayerArgs) {
  const pack = usePack()
  const messages = useMessages()
  const [seat, setSeat] = useState<Seat>(() => {
    const [mine, ...others] = partyOf(pack, who)
    const shown = mine && spent ? { ...mine, moves: mine.moves.map((slot, at) => (at === 0 ? { ...slot, pp: 0 } : slot)) } : mine
    return { session: sessionOf(pack, shown ? [shown, ...others] : others, resting) }
  })
  const member = seat.session.party[0]
  if (!member) return null
  const ask = (change: SheetChange): string => {
    const id = newId()
    setSeat(heard(seat, hostStep(seat.session, { on: 'message', from: YOU, body: encodeMessage({ t: 'change', id, change }) }, pack)))
    return id
  }
  return (
    <Phone>
      <ProgressScreen
        pack={pack}
        party={partyFor(seat.session, member)}
        view={view}
        rules={seat.session.campaign.rulesHistory[0]}
        changed={seat.changed}
        unreachable={hostAway ? messages.session.join.hostGone : undefined}
        onChange={ask}
        onBack={() => undefined}
      />
    </Phone>
  )
}

const playerArgTypes = {
  view: { table: { disable: true } },
  who: { control: 'inline-radio', options: ['braise', 'volt', 'ombre', 'mousse'] },
  resting: { table: { disable: true } },
} as const

const meta = { title: 'Screens/Progress' } satisfies Meta
export default meta

/** Points a level brought, placed by the character's player. */
export const Points: StoryObj<PlayerArgs> = {
  args: { view: 'points', who: 'braise', resting: false, hostAway: false },
  argTypes: playerArgTypes,
  render: (args) => (
    <>
      <Player key={`${args.who}-${args.hostAway}`} {...args} />
      <Note>
        PLACE POINTS, from the session screen (decisions 8, 9, 95 and 96). Each kind of point shows while the character has some left: IVs, EVs, and
        the roleplay points of its levels. A total starts where the sheet has it and cannot go under: the − button stops there, and a lower
        number that is typed is brought back up to it. The top screen shows the stats as they would be, or the roleplay attributes while those are being moved.
        PLACE asks first, since placed points stay for good; the safe answer is the highlighted one, as everywhere in the app. Braise has all three
        kinds; set <code>who</code> to Volt to see a character with nothing to place. Set <code>hostAway</code> to see what is said while the game
        master’s side cannot be asked.
      </Note>
    </>
  ),
}

/** Its moves outside a fight, each use spending a PP. */
export const Moves: StoryObj<PlayerArgs> = {
  args: { view: 'moves', who: 'volt', resting: false, hostAway: false, spent: false },
  argTypes: { ...playerArgTypes, spent: { control: 'boolean' } },
  render: (args) => (
    <>
      <Player key={`${args.who}-${args.hostAway}-${String(args.spent)}`} {...args} />
      <Note>
        MOVES, the hub’s first option (decision 680): the sheet’s own moves, in the Pokédex, standing by themselves, each with its PP left
        of its most and, beside the wheel, what the move in the middle is and does. Outside a fight too, a move used spends a PP. USE asks
        first, YES or NO, NO put forward; YES spends one PP of the move in the middle, as the game master’s side makes it, and says “Volt
        used Vacuum Wave!” along the keys. What the move does is the game master’s to say. USE is off for a move with no PP left (set
        <code> spent</code>) and for a Pokémon that is down (set <code>who</code> to Mousse), and the line says why. Set{' '}
        <code>hostAway</code> to see what is said while the game master’s side cannot be asked.
      </Note>
    </>
  ),
}

/** The Bag outside a fight, with a fallen teammate's Bag under it. */
export const Bag: StoryObj<PlayerArgs> = {
  args: { view: 'bag', who: 'volt', resting: false, hostAway: false },
  argTypes: playerArgTypes,
  render: (args) => (
    <>
      <Player key={`${args.who}-${args.hostAway}`} {...args} />
      <Note>
        The BAG during a session, outside a fight (decisions 6, 12, 175, 179 and 364): the sheet’s own Bag, in the Pokédex, standing by
        itself. The bar across the top goes from the player’s Bag to that of each teammate who is downed or dead, each under its
        Pokémon’s icon; the top screen shows whose Bag it is. Along the bottom, what the item in the middle of the wheel offers: USE and
        HOLD, or PUT AWAY for the item held, in one’s own Bag; USE and TAKE in a fallen teammate’s. Who an item is used on (those it
        would do nothing for cannot be chosen), which move a PP item is for, and how many are taken, are asked in a tray over the
        screen. What the last request became is said along the keys. Set <code>hostAway</code> to see what is said while the game
        master’s side cannot be asked.
      </Note>
    </>
  ),
}

/** A rest at a Pokémon Center: the Ability and the moves, chosen again. */
export const Rest: StoryObj<PlayerArgs> = {
  args: { view: 'rest', who: 'braise', resting: true, hostAway: false },
  argTypes: { ...playerArgTypes, resting: { control: 'boolean' } },
  render: (args) => (
    <>
      <Player key={`${args.who}-${args.resting}-${args.hostAway}`} {...args} />
      <Note>
        POKÉMON CENTER, once the game master started a rest for the character (spec section 3; decisions 3 and 11). Its Ability among those of its
        species, and up to six of the moves it may know at its level under the campaign’s rules. A move it knows is marked and keeps its PP;
        dropping one that has PP Ups says they are lost before it happens. CONFIRM ends the rest. With <code>resting</code> off, what is shown
        when no rest is open.
      </Note>
    </>
  ),
}

/** The Shed Shell's cell of the item sheet: the icon a hub option or event has when its picture cannot be drawn. */
const FORM_ICON = 437

interface FormsArgs {
  /** A Wash Rotom of level 30 that knows Hydro Pump, or a Kyurem of level 50 knowing six moves, Glaciate among them. */
  who: 'rotom' | 'kyurem'
  /** A Zekrom is in the party, which Black Kyurem needs (decision 393). */
  partner: boolean
  /** The campaign lets forms change freely, its default (decision 389), or only on the game master's offer. */
  campaign: 'free' | 'offered'
}

/** Where the board's walk is: the game master ticking forms, or the player's hub, with the forms offered if any. */
type FormsStep = { at: 'gm' } | { at: 'hub'; offered: readonly (string | undefined)[] | undefined }

/** A form changed in a session, played on the board by the domain's own change, as the game master's side makes it. */
function FormsInASession({ who, partner, campaign }: FormsArgs) {
  const pack = usePack()
  const language = useLanguage()
  const messages = useMessages()
  const strip = useDeviceStrip(48)
  const rules = sampleRules(pack, 4)
  const slot = (id: string) => ({ id, ppUps: 0, pp: pack.moves[id]?.pp ?? 0 })
  const [character, setCharacter] = useState<CharacterDocument>(() =>
    who === 'rotom'
      ? hero(pack, 'hero-rotom-0001', 'rotom', 30, 'Lessive', { form: 'rotomwash', ability: 'levitate', moves: ['hydropump', 'thundershock', 'confuseray', 'electroball', 'thunderwave'].map(slot) })
      : hero(pack, 'hero-kyurem-001', 'kyurem', 50, 'Givre', { ability: 'pressure', moves: ['glaciate', 'scaryface', 'icebeam', 'dragonpulse', 'slash', 'endeavor'].map(slot) }),
  )
  const [at, setAt] = useState<FormsStep>(campaign === 'free' ? { at: 'hub', offered: undefined } : { at: 'gm' })
  const [open, setOpen] = useState(false)
  // A form changed: the den plays it from the Pokémon it was (decisions 375 and 436), and says so once it has changed.
  const [change, setChange] = useState<{ serial: number; from: PokemonHolder }>()
  const [said, setSaid] = useState<{ serial: number; text: string }>()
  const [refused, setRefused] = useState<string>()
  const [shown, setShown] = useState<{ id: string; direction: 1 | -1 }>()
  // The rest of the party, on the plain round the den with it.
  const [others] = useState(() => partyOf(pack, 'volt').slice(0, 3))
  // A change made in the Pokédex, given to the den once it is back on the top screen: the den plays what it is told while it is there.
  const [pending, setPending] = useState<{ character: CharacterDocument; from: PokemonHolder }>()
  const onHub = !open && at.at === 'hub'
  useEffect(() => {
    if (!pending || !onHub) return
    const played = window.setTimeout(() => {
      setCharacter(pending.character)
      setChange((was) => ({ serial: (was?.serial ?? 0) + 1, from: pending.from }))
      setPending(undefined)
    }, DURATION.move * 1000)
    return () => window.clearTimeout(played)
  }, [pending, onHub])
  const context = { teammates: partner ? [{ species: 'zekrom', gender: 'N' as const }] : [], rules }
  const all = formChangeOffers(character, pack, context)
  const offered = at.at === 'hub' ? at.offered : undefined
  const hub = messages.session.hub
  // The silhouette of another form: the first of those it may take (decision 436).
  const other = all[0] && pokemonNow(pack, { species: character.species, gender: character.gender, form: all[0].form })
  const silhouette = other && {
    large: (
      <span className="dn-silhouette">
        <PokemonSprite species={other} name={other.name[language]} scale={0.5} room={{ width: 48, height: 48 }} exact frozen decorative />
      </span>
    ),
    small: (
      <span className="dn-silhouette">
        <PokemonIcon num={other.iconCell} scale={0.5} />
      </span>
    ),
  }
  const options = [
    { id: 'bag', name: hub.options.bag, icon: itemSheetIcon(HUB_ICONS.bag) },
    // FORM while the campaign lets forms change freely and there is a form to change into; the game master's offer is an event.
    ...(campaign === 'free' && silhouette ? [{ id: 'form', name: messages.progress.formOffer.option, icon: itemSheetIcon(FORM_ICON), picture: silhouette }] : []),
    { id: 'sheet', name: hub.options.sheet, icon: itemSheetIcon(HUB_ICONS.sheet) },
    { id: 'exit', name: hub.options.exit, icon: itemSheetIcon(HUB_ICONS.exit), tone: 'red' as const },
  ]
  const events = offered ? [{ id: 'forms', name: messages.progress.formOffer.event, icon: itemSheetIcon(FORM_ICON), picture: silhouette?.small, tone: 'blue' as const }] : []
  const numbers = sheetNumbers(character, pack)
  // One choice spends the game master's offer, staying as it is too.
  const spent = (): void => {
    setOpen(false)
    setAt({ at: 'hub', offered: undefined })
  }
  const title = messages.progress.formOffer.title(character.nickname)
  // The change of form is a Pokédex of its own, as placing points is: both of its screens.
  if (open) {
    return (
      <Phone>
        <FormScreen
          pack={pack}
          character={character}
          offers={offered ? all.filter((one) => offered.includes(one.form)) : all}
          offered={offered !== undefined}
          context={context}
          onChoose={(choice) => {
            const result = formChanged(character, choice, pack, context)
            if (result.ok) {
              setPending({ character: result.character, from: { species: character.species, gender: character.gender, form: character.form } })
              setRefused(undefined)
            } else setRefused(result.problem)
            spent()
          }}
          onStay={spent}
          onBack={() => setOpen(false)}
        />
      </Phone>
    )
  }
  const evolvingFrom = change && pokemonNow(pack, change.from)
  return (
    <Phone>
      <DualScreen>
        {at.at === 'gm' ? (
          // The game master's page for one character, as GIVE OR TAKE's: the character's portrait on the top screen.
          <Screen kind="scene" label={character.nickname}>
            {numbers && <Portrait pack={pack} character={character} numbers={numbers} language={language} messages={messages} />}
          </Screen>
        ) : (
          // The player's session: the den, the party on its plain, as JoinSession draws it.
          <DenScreen
            key={DEN}
            label={hub.title}
            light="den"
            weather="clear"
            sky={skyAt(12)}
            cast={castOfCharacters([character, ...others], pack)}
            stage={PARTY_MAX}
            evolution={change && evolvingFrom ? { id: character.id, from: evolvingFrom, serial: change.serial } : undefined}
            onEvolved={() => change && setSaid({ serial: change.serial, text: messages.progress.form.done(character.nickname) })}
          >
            <MotionConfig reducedMotion="user">
              <AnimatePresence>
                {said && said.serial === change?.serial && (
                  <motion.p
                    key={said.serial}
                    className="dn-den-said"
                    role="status"
                    initial={{ y: '100%' }}
                    animate={{ y: 0, transition: { duration: DURATION.move, ease: EASE.out } }}
                    exit={{ y: '100%', transition: { duration: DURATION.quick, ease: EASE.in } }}
                  >
                    {said.text}
                  </motion.p>
                )}
              </AnimatePresence>
            </MotionConfig>
          </DenScreen>
        )}
        {at.at === 'gm' ? (
          <Screen key="gm" kind="menu" label={title} scrolls>
            <StepHeader title={title} />
            <FormOfferView pack={pack} character={character} offers={all} onOffer={(forms) => setAt({ at: 'hub', offered: forms })} onBack={() => undefined} />
          </Screen>
        ) : (
          <Screen key="hub" kind="den" label={hub.title}>
            <DenInside />
            <SessionHub
              title={hub.title}
              strip={strip}
              events={events}
              said={refused}
              options={options}
              shown={shown?.id}
              direction={shown?.direction ?? 1}
              still={false}
              labels={{ options: hub.title, previous: hub.previous, next: hub.next, all: hub.all, events: hub.events }}
              onShow={(id, direction) => setShown({ id, direction })}
              onOpen={(id) => id === 'form' && setOpen(true)}
              onEvent={() => setOpen(true)}
            />
          </Screen>
        )}
      </DualScreen>
    </Phone>
  )
}

/** A form changed in a session: from the silhouette, on a wheel of every form, after ARE YOU SURE? */
export const FormsInASessionStory: StoryObj<FormsArgs> = {
  name: 'Forms in a session',
  args: { who: 'rotom', partner: false, campaign: 'free' },
  argTypes: { who: { control: 'inline-radio', options: ['rotom', 'kyurem'] }, partner: { control: 'boolean' }, campaign: { control: 'inline-radio', options: ['free', 'offered'] } },
  render: (args) => (
    <>
      <FormsInASession key={`${args.who}-${args.partner}-${args.campaign}`} {...args} />
      <Note>
        <strong>Changing form in a session (decision 436).</strong> While the campaign lets forms change freely (its default, decision 389), the
        hub has FORM, drawn as the silhouette of another form, as creation’s silhouette is; shown only to a Pokémon that has a form to change
        into. It opens the Pokédex, as LEVEL UP does: on the bottom screen the form in the middle of the wheel stands in its frame, as at
        creation, beside a wheel of every form it may take, its own lit, even where there is only one other; on the top screen the character
        as that form would make it, each stat higher or lower than now in the colours a nature raises and lowers with, its Ability at its
        place. OK asks ARE YOU SURE?, with what it does: its Ability at the same place, the moves it forgets, the moves the change teaches; NO is the
        highlighted answer, as everywhere in the app. A taught move goes into a free place; where none is free, the player picks which move
        it replaces, or not to learn it, as the games ask. A fusion says which partner it lacks and cannot be taken until one is in the party
        (set <code>who</code> to Kyurem, then <code>partner</code>). With <code>campaign</code> set to <code>offered</code>: the game
        master ticks the forms its player may take, once (FORMS on a member of the party); the player’s hub then has a FORMS event with the
        silhouette, which opens the same wheel with the forms ticked and its own look, picking which spends the offer too. On the board the
        change is made at once; in the app it is asked of the game master’s side. Back on the hub, the den plays it as it plays an evolution
        (decision 375), the party round it on its plain, and says “Lessive has changed form!”.
      </Note>
    </>
  ),
}

/** The game master giving a character items, Pokédollars and EXP, or taking them. */
function Granting({ who }: { who: Who }) {
  const pack = usePack()
  const [session, setSession] = useState(() => sessionOf(pack, partyOf(pack, who, true), false))
  const [told, setTold] = useState<string>()
  const member = session.party[0]
  if (!member) return null
  return (
    <>
      <Phone>
        <GrantScreen
          key={member.character.revision}
          pack={pack}
          character={member.character}
          onGrant={(grant) => {
            const step = hostStep(session, { on: 'grant', character: member.character.id, grant }, pack)
            setSession(step.session)
            const granted = step.send.flatMap(({ message }) => (message.t === 'granted' ? [message.granted] : [])).at(-1)
            setTold(granted ? JSON.stringify(granted) : undefined)
            return step.refused
          }}
          onDone={() => undefined}
        />
      </Phone>
      {told && <Note>Told to the player’s device: {told}</Note>}
    </>
  )
}

export const GiveOrTake: StoryObj<{ who: Who }> = {
  args: { who: 'volt' },
  argTypes: { who: { control: 'inline-radio', options: ['braise', 'volt', 'ombre', 'mousse'] } },
  render: (args) => (
    <>
      <Granting key={args.who} {...args} />
      <Note>
        GIVE OR TAKE, from a member of the party on the hosting screen (decisions 5 and 170). EXP is only ever given, and says the level it
        reaches. The Pokédollars and the Bag are set to what they should be: the difference is what is given or taken. Nothing changes before
        CONFIRM; the player is then told what they got and what they lost (on the board, the message appears under the phone, and the screen
        starts again from the changed sheet).
      </Note>
    </>
  ),
}
