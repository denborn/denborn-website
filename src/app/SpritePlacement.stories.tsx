/**
 * The board of where a Pokémon stands and how large it is drawn (decision 482,
 * `tasks/SPRITE_PLACEMENT_PLAN.md`): each place a battle sprite is drawn, with
 * the panel of Pokémon the report measures, each in the place's own component
 * as the app shows it. Nothing here is part of the app; it changes none of it.
 *
 * Each Pokémon is wrapped in an element that says what it is
 * (`data-measure`, `data-place`, `data-url`), for the report's script
 * (`scripts/measure/sprite-placement.ts`) to measure on the page.
 */
import type { Meta, StoryObj } from '@storybook/react-vite'
import { type CSSProperties, type ReactElement, type ReactNode, use } from 'react'
import { battleSpriteUrl } from '../data/sprites'
import { BATTLE_BACKDROPS } from '../data/battle-backdrops'
import { sceneArt } from '../data/battle-scene'
import type { DataPack, SpriteSource } from '../data/types'
import { pokemonNow } from '../domain/pokemon-now'
import { sampleRules } from '../domain/samples'
import { sheetNumbers } from '../domain/sheet'
import { en } from '../i18n/en'
import { fr } from '../i18n/fr'
import type { CharacterDocument } from '../shared/schema/character'
import { CharacterList } from '../features/characters/CharacterList'
import { type CreationDraft, choose, emptyDraft } from '../features/creation/draft'
import { RecapScreen } from '../features/creation/RecapScreen'
import { recapOfCharacter } from '../features/creation/recap'
import { SpeciesStep } from '../features/creation/SpeciesStep'
import { sampleHero } from '../features/battle/samples'
import { EncounterEditor, type EncounterView } from '../features/encounters/EncounterEditor'
import { sampleEnemy } from '../features/encounters/samples'
import { PaperSheet } from '../features/sheet/PaperSheet'
import { Portrait } from '../features/sheet/Portrait'
import { Battler, Screen, SceneSpot, SceneWorld, type SceneSide, spriteScale } from '../ui'
import { sceneLayout } from '../ui/scene-camera'
import { TitleScene } from '../ui/title-scene'
import { Device, Note, useLocale, usePack } from '../ui/stories/board'

/** One Pokémon of the panel: its species, the form it is in, and whether its picture is the female's. */
interface Member {
  key: string
  species: string
  form?: string
  female?: boolean
  /** Why it is in the panel. */
  why: string
}

/** The panel the report measures (plan, section 4), the census's extremes in place of the plan's guesses (2026-12-06). */
export const PANEL: readonly Member[] = [
  { key: 'bulbasaur', species: 'bulbasaur', why: 'asked about' },
  { key: 'mewtwo', species: 'mewtwo', why: 'asked about; a tail to one side' },
  { key: 'pikachu', species: 'pikachu', why: 'the brief’s five' },
  { key: 'pikachu-f', species: 'pikachu', female: true, why: 'a female picture' },
  { key: 'charizard', species: 'charizard', why: 'the brief’s five' },
  { key: 'onix', species: 'onix', why: 'the brief’s five; a long one' },
  { key: 'charmeleon', species: 'charmeleon', why: 'a tail to one side' },
  { key: 'gastly', species: 'gastly', why: 'floats' },
  { key: 'swinub', species: 'swinub', why: 'the smallest from the front' },
  { key: 'lugia', species: 'lugia', why: 'the widest of the games; the widest from behind' },
  { key: 'blacephalon', species: 'blacephalon', why: 'the tallest; Showdown’s, not the games’' },
  { key: 'koraidon', species: 'koraidon', why: 'the largest; the pack’s' },
  { key: 'dondozo', species: 'dondozo', why: 'wide from behind; the pack’s' },
  { key: 'greninja', species: 'greninja', why: 'the pack’s, Generation 6' },
  { key: 'kingambit', species: 'kingambit', why: 'the brief’s five; the pack’s' },
  { key: 'dragapult', species: 'dragapult', why: 'the pack’s, Generation 8' },
  { key: 'giratina-origin', species: 'giratina', form: 'giratinaorigin', why: 'a form the games have' },
  { key: 'typhlosion-hisui', species: 'typhlosion', form: 'typhlosionhisui', why: 'a form of the pack' },
  { key: 'pikachu-belle', species: 'pikachu', form: 'pikachubelle', why: 'a form drawn still' },
  { key: 'wailord', species: 'wailord', why: 'long and flat' },
]

/** The places a battle sprite is drawn that this page can show (plan, section 4). */
const PLACES = ['fight', 'creation', 'recap', 'list', 'portrait', 'paper', 'plain', 'encounter-scene', 'encounter-hub', 'encounter-enemy'] as const
type Place = (typeof PLACES)[number]

interface Args {
  place: Place
  side: SceneSide
  backdrop: string
  width: 320 | 412 | 480
  /** Only these of the panel, by key, apart by spaces, commas or dots (a dot in the board's address); all when empty. */
  only: string
}

/** What a member is drawn as: its species or form now, as the app takes it. */
function spriteOf(pack: DataPack, member: Member): SpriteSource | undefined {
  return pokemonNow(pack, { species: member.species, gender: member.female ? 'F' : 'N', form: member.form })
}

/** A character of the member's Pokémon, made as the board's fights make them. */
function heroOf(pack: DataPack, member: Member): CharacterDocument {
  const rules = sampleRules(pack, 3, 4, 6)
  const hero = sampleHero(pack, rules, `hero-${member.key}`, member.species, 30, member.key, [], member.form ? { form: member.form } : {})
  return { ...hero, gender: member.female ? 'F' : hero.gender }
}

/** The wrapper the script reads: which member, in which place, and the picture it must be drawn with. */
function Measured({ member, place, url, children }: { member: Member; place: Place; url: string | undefined; children: ReactNode }) {
  return (
    <figure data-measure={member.key} data-place={place} data-url={url ?? ''} style={{ margin: 0, display: 'grid', gap: 4 }}>
      <figcaption className="sb-note" style={{ margin: 0 }}>
        {member.key} — {member.why}
      </figcaption>
      {children}
    </figure>
  )
}

/** A picture's numbers as the report's census read them (`scripts/measure/sprite-census.ts`, `Hold`). */
interface Hold {
  width: number
  height: number
  /** The games' origin in the picture, Black 2 and White 2's own. */
  games?: { x: number; y: number }
  /** The middle of the bottom of the pack's square frame in the picture, its side, and the pack's offset for it. */
  pack?: { x: number; y: number; side: number; offset: { x: number; y: number } }
}

interface Holds {
  /** Where Essentials holds a side's Pokémon, in DS pixels under its base's middle. */
  essentialsBelowBase: Record<SceneSide, number>
  pictures: Record<string, Hold>
}

/**
 * The census's numbers, when it has been taken on this machine (`node scripts/measure/sprite-placement.ts census`):
 * the board draws the rules from them; without them, it draws only today's place.
 */
const HOLD_FILES = import.meta.glob<{ default: Holds }>('../../tmp/sprite-placement/holds.json')
let holdsRead: Promise<Holds | undefined> | undefined
function useHolds(): Holds | undefined {
  holdsRead ??= Object.values(HOLD_FILES)[0]?.().then((module) => module.default) ?? Promise.resolve(undefined)
  return use(holdsRead)
}

const MARK: CSSProperties = { position: 'absolute', width: 0, height: 0, pointerEvents: 'none', zIndex: 5 }

/** A box over the scene, in DS pixels: a rule's place for the picture. */
function Outline({ box, colour, label, dashed = false }: { box: { x: number; y: number; width: number; height: number }; colour: string; label: string; dashed?: boolean }) {
  const at = (value: number): string => `calc(${value} * var(--dn-u))`
  return <span data-outline={label} style={{ position: 'absolute', left: at(box.x), top: at(box.y), width: at(box.width), height: at(box.height), border: `1px ${dashed ? 'dashed' : 'solid'} ${colour}`, boxSizing: 'border-box', pointerEvents: 'none', zIndex: 6 }} />
}

/** A cross at a point of the scene, in DS pixels. */
function Cross({ x, y, colour, label }: { x: number; y: number; colour: string; label: string }) {
  const arm = (horizontal: boolean): CSSProperties => ({
    position: 'absolute',
    background: colour,
    ...(horizontal ? { left: 'calc(-4 * var(--dn-u))', top: -0.5, width: 'calc(8 * var(--dn-u))', height: 1 } : { top: 'calc(-4 * var(--dn-u))', left: -0.5, height: 'calc(8 * var(--dn-u))', width: 1 }),
  })
  return (
    <span data-mark={label} style={{ ...MARK, left: `calc(${x} * var(--dn-u))`, top: `calc(${y} * var(--dn-u))` }}>
      <span style={arm(true)} />
      <span style={arm(false)} />
    </span>
  )
}

/** A fight's scene with one Pokémon on one side, the camera at rest, the base's middle and the point it stands on marked. */
function FightOf({ pack, member, side, backdrop }: { pack: DataPack; member: Member; side: SceneSide; backdrop: string }) {
  const art = sceneArt({ background: backdrop, hour: 12 })
  const sprite = spriteOf(pack, member)
  const layout = sceneLayout(art.backdrop)
  const laid = 192 / art.backdrop.own.height
  const base = { x: layout.backdrop.left + art.backdrop.bases[side].x * laid, y: art.backdrop.bases[side].y * laid }
  const stands = layout.feet[side]
  const holds = useHolds()
  const url = sprite && battleSpriteUrl(sprite, { back: side === 'near', female: member.female ?? false })
  const hold = url ? holds?.pictures[url] : undefined
  const scale = sprite ? spriteScale(side, sprite.sprite) : 1
  const sized = hold && { width: hold.width * scale, height: hold.height * scale }
  // The games' rule: the games' origin on the base's middle. Essentials': the pack's hold point on Essentials' point for the side, moved by the pack's offset.
  const games = hold?.games && sized && { x: base.x - hold.games.x * scale, y: base.y - hold.games.y * scale, ...sized }
  const essentialsAt = hold?.pack && holds && { x: base.x + hold.pack.offset.x, y: base.y + holds.essentialsBelowBase[side] + hold.pack.offset.y }
  const essentials = hold?.pack && sized && essentialsAt && { x: essentialsAt.x - hold.pack.x * scale, y: essentialsAt.y - hold.pack.y * scale, ...sized }
  const frame = hold?.pack && essentialsAt && { x: essentialsAt.x - (hold.pack.side * scale) / 2, y: essentialsAt.y - hold.pack.side * scale, width: hold.pack.side * scale, height: hold.pack.side * scale }
  return (
    <Screen kind="scene" label={`${member.key} on ${backdrop}`}>
      <SceneWorld backdrop={art.backdrop} url={art.url} hour={art.hour} shot="home">
        <SceneSpot side={side} id={member.key} scale={spriteScale(side, sprite?.sprite)}>
          {sprite && <Battler species={sprite} name={member.key} side={side === 'near' ? 'player' : 'foe'} female={member.female ?? false} scale={spriteScale(side, sprite.sprite)} />}
        </SceneSpot>
      </SceneWorld>
      <Cross x={base.x} y={base.y} colour="#ff2bd6" label="base" />
      <Cross x={stands.x} y={stands.y} colour="#00e5ff" label="stands" />
      {games && <Outline box={games} colour="#ff2bd6" label="games" />}
      {essentials && <Outline box={essentials} colour="#ffd400" label="essentials" />}
      {frame && <Outline box={frame} colour="#ffd400" label="essentials-frame" dashed />}
      {frame && <Cross x={frame.x + frame.width / 2} y={frame.y + frame.height / 2} colour="#ffd400" label="frame-middle" />}
    </Screen>
  )
}

const HEIGHT = { 320: 568, 412: 839, 480: 760 } as const

/** One member in one place, in the place's own component, at the window's width. */
function InPlace({ pack, member, place, side, backdrop, width }: { pack: DataPack; member: Member; place: Place; side: SceneSide; backdrop: string; width: Args['width'] }) {
  const locale = useLocale()
  const messages = locale === 'fr' ? fr : en
  const sprite = spriteOf(pack, member)
  const back = place === 'fight' && side === 'near'
  const url = sprite && battleSpriteUrl(sprite, { back, female: member.female ?? false })
  const rules = sampleRules(pack, 3, 4, 6)
  const hero = heroOf(pack, member)
  const numbers = sheetNumbers(hero, pack)
  const view = numbers && { pack, character: hero, numbers, language: locale, messages }
  let shown: ReactElement | undefined
  switch (place) {
    case 'fight':
      shown = <FightOf pack={pack} member={member} side={side} backdrop={backdrop} />
      break
    case 'creation': {
      const context = { pack, rules }
      const draft: CreationDraft = choose(emptyDraft, { choose: 'species', species: member.species }, context)
      const formed = member.form ? choose(draft, { choose: 'form', form: member.form }, context) : draft
      shown = (
        <Screen kind="dex" label="Species">
          <SpeciesStep pack={pack} language={locale} messages={messages} chrome={{ steps: null, next: null, onNext: () => undefined }} rules={rules} draft={formed} onChoose={() => undefined} />
        </Screen>
      )
      break
    }
    case 'recap':
      shown = numbers && (
        <Screen kind="dex" label="Recap">
          <RecapScreen pack={pack} recap={recapOfCharacter(hero, numbers, pack)} language={locale} messages={messages} />
        </Screen>
      )
      break
    case 'list':
      return (
        <Measured member={member} place={place} url={url}>
          <Device width={width} height={HEIGHT[width]}>
            <CharacterList
              pack={pack}
              entries={[{ id: hero.id, read: { ok: true, value: hero }, raw: '' }]}
              kept
              shown={hero.id}
              onShow={() => undefined}
              onBack={() => undefined}
              onNew={() => undefined}
              onImport={() => undefined}
              onOpen={() => undefined}
            />
          </Device>
        </Measured>
      )
    case 'portrait':
      shown = view && (
        <Screen kind="menu" label="Portrait">
          <Portrait {...view} />
        </Screen>
      )
      break
    case 'paper':
      shown = view && <PaperSheet {...view} origin="https://denborn.example" preview />
      break
    case 'plain':
      shown = sprite && (
        <Screen kind="scene" label="Plain">
          <TitleScene intro={false} still lightning={false} cast={[{ id: member.key, name: member.key, species: sprite, female: member.female ?? false, dead: false }]} />
        </Screen>
      )
      break
    case 'encounter-scene':
    case 'encounter-hub':
    case 'encounter-enemy': {
      const enemy = { ...sampleEnemy(pack, rules, `enemy-${member.key}`, member.species, 30, 'boss', false), ...(member.form ? { form: member.form } : {}), ...(member.female ? { gender: 'F' as const } : {}) }
      const encounter = { id: `encounter-${member.key}`, name: member.key, enemies: [enemy], bag: [] }
      const at: EncounterView = place === 'encounter-scene' ? { at: 'scene' } : place === 'encounter-hub' ? { at: 'hub' } : { at: 'enemy', id: enemy.id }
      return (
        <Measured member={member} place={place} url={url}>
          <Device width={width} height={HEIGHT[width]}>
            <EncounterEditor pack={pack} rules={rules} encounter={encounter} view={at} onView={() => undefined} newId={() => 'board'} onSave={() => ({ ok: true })} onRemove={() => undefined} onBack={() => undefined} />
          </Device>
        </Measured>
      )
    }
  }
  if (!shown) return <Note>{member.key}: not shown in {place}.</Note>
  return (
    <Measured member={member} place={place} url={url}>
      <div style={{ width }}>{shown}</div>
    </Measured>
  )
}

function Board({ place, side, backdrop, width, only }: Args) {
  const pack = usePack()
  const wanted = only.split(/[\s,.]+/).filter((key) => key !== '')
  const members = wanted.length > 0 ? PANEL.filter((member) => wanted.includes(member.key)) : PANEL
  return (
    <div style={{ padding: 16, display: 'grid', gap: 16 }}>
      <Note>
        Decision 482. The panel of the report, in the place <code>{place}</code>, each in the place’s own component as the app draws it today. On a
        fight, the camera at rest: the backdrop’s battle base’s middle (magenta cross) and the point the Pokémon stands on today (cyan cross);
        once the report’s census is taken on this machine, the two rules too: the games’ (magenta box: Black 2 and White 2’s own origin of the
        picture on the base’s middle) and Essentials’ with the fan pack’s numbers (yellow box; dashed, the pack’s square frame; yellow cross, its
        middle, where Essentials centres a move). Nothing here is decided: it is what the report measures.
      </Note>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'start' }}>
        {members.map((member) => (
          <InPlace key={member.key} pack={pack} member={member} place={place} side={side} backdrop={backdrop} width={width} />
        ))}
      </div>
    </div>
  )
}

const meta = {
  title: 'Screens/Sprite placement',
  render: (args: Args) => <Board {...args} />,
  args: { place: 'fight', side: 'far', backdrop: 'meadow', width: 480, only: '' },
  argTypes: {
    place: { control: 'select', options: PLACES },
    side: { control: 'inline-radio', options: ['far', 'near'] },
    backdrop: { control: 'select', options: BATTLE_BACKDROPS.map((one) => one.id) },
    width: { control: 'inline-radio', options: [320, 412, 480] },
  },
} satisfies Meta<Args>
export default meta

export const Places: StoryObj<typeof meta> = { name: 'The panel, place by place' }
