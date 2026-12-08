import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useState } from 'react'
import { BattlePlate, MessageBox, OrderBar, type PingLevel, ScenePlate, type SceneSide, Screen, StatusBadge, TopStrip, pingLevel, useBattery, useClock } from '..'
import { bwWorld, prepareBwMoves, readyBwProgram } from '../../animations/bw/files'
import { type BwPlaying, useBwPlayback } from '../../animations/bw/use-bw-playback'
import { type AnimationList, loadAnimationList } from '../../animations/list'
import { MISSING_SPRITE_URL, battleSpriteUrl } from '../../data/sprites'
import { IDLE_WAIT } from '../../scene3d/idle'
import { CANDIDATES, SCENES, type SceneName } from '../../scene3d/layout'
import { WEATHERS, type Weather } from '../../scene3d/moods'
import { FightScene, type SceneFighter } from '../fight-scene'
import { Note, Phone, Section, useBattleText, useLocale, usePack } from './board'

/** One line of the strip's story: a ping, and a battery or none. */
interface StripCase {
  milliseconds: number | undefined
  battery?: { percent: number; charging: boolean }
}

const STRIPS: readonly StripCase[] = [
  { milliseconds: 48, battery: { percent: 87, charging: false } },
  { milliseconds: 210, battery: { percent: 34, charging: true } },
  { milliseconds: 640, battery: { percent: 6, charging: false } },
  { milliseconds: undefined },
]

function Strip() {
  const text = useBattleText().strip
  const clock = useClock(useLocale())
  const here = useBattery()
  const pingOf = (milliseconds: number | undefined): { level: PingLevel; text: string; label: string } => {
    const level = pingLevel(milliseconds)
    return milliseconds === undefined || level === 'none' ? { level: 'none', text: text.noPing, label: text.pingLabel.none } : { level, text: text.ping(milliseconds), label: text.pingLabel[level](milliseconds) }
  }
  const batteryOf = (battery: StripCase['battery']) => battery && { ...battery, text: text.battery(battery.percent), label: text.batteryLabel(battery.percent, battery.charging) }
  return (
    <Phone>
      <Section title="The strip of a fight’s bottom screen">
        <Note>
          Across the top of a fight’s bottom screen (decision 249), as on the games’ touch screen: the device’s time; the ping to the relay,
          a small square and a figure in one colour (green up to 120 ms, yellow up to 300 ms, red past that: Denborn’s own figures), the
          square darker toward its edges (decision 262) and also as full as the line is good; then the battery, where the browser tells it (Chrome and Edge do; Safari and Firefox do not, so
          an iPhone shows none). Nothing in it is pressed. The last screen below is this device’s own, as the app would show it with no
          ping known yet.
        </Note>
        {STRIPS.map((strip) => (
          <Screen key={String(strip.milliseconds)} kind="touch" label="Strip">
            <TopStrip clock={clock} ping={pingOf(strip.milliseconds)} battery={batteryOf(strip.battery)} />
          </Screen>
        ))}
        <Screen kind="touch" label="Strip">
          <TopStrip clock={clock} ping={pingOf(undefined)} battery={batteryOf(here)} />
        </Screen>
      </Section>
    </Phone>
  )
}

interface SceneArgs {
  place: SceneName
  weather: Weather
  /** The hour of the day, from 0 to 23. */
  hour: number
  /** When: a command being chosen, locked and waiting on others, a round told, or Flamethrower played again and again. */
  shot: 'choosing' | 'locked' | 'round' | 'Flamethrower'
  /** The board's own: the 15 seconds of waiting already gone, to see the idle camera at once. */
  idleNow: boolean
  trickRoom: boolean
  /** How many Pokémon each line has. */
  far: number
  near: number
  /** The played Pokémon's HP. */
  hp: number
  /** The Agony stacks left to the near line's third Pokémon. */
  stacks: number
  /** Which side's Pokémon is Dynamaxed: changing it plays the Dynamax beginning or ending. */
  giant: 'none' | 'far' | 'near' | 'both'
  /** The far Pokémon is the playtest's boss, Meowth, Gigantamaxed when giant. */
  boss: boolean
  /** How many times wider the camera sees while a giant is on the scene: the candidates. */
  pullBack: number
}

/** How long Flamethrower is given before it starts again. */
const LOOP = 4500

/** Flamethrower from the near Pokémon on the far one, again and again, as Denborn's player plays it. */
function useFlamethrower(on: boolean): BwPlaying | undefined {
  const [list, setList] = useState<AnimationList | undefined>(undefined)
  const [round, setRound] = useState(0)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (on) void loadAnimationList().then(setList)
  }, [on])
  useEffect(() => {
    if (!on || !list) return
    prepareBwMoves(['flamethrower'], list)
    const wait = setInterval(() => {
      if (readyBwProgram('flamethrower', list)) setReady(true)
    }, 100)
    const again = setInterval(() => setRound((n) => n + 1), LOOP)
    return () => {
      clearInterval(wait)
      clearInterval(again)
    }
  }, [on, list])
  const program = on && list && ready ? readyBwProgram('flamethrower', list) : undefined
  return program && list ? { key: `flamethrower-${String(round)}`, world: bwWorld(list), start: { program, variant: 0, attacker: 0, defender: 1, seed: round + 1 } } : undefined
}

interface Member {
  id: string
  level: number
  gender: 'M' | 'F'
}

// The first of each line stands on the ground: one that floats (Geodude, Zubat, Gastly) rises over its base as its animation goes.
const FAR: readonly Member[] = [
  { id: 'machop', level: 13, gender: 'M' },
  { id: 'onix', level: 14, gender: 'F' },
  { id: 'zubat', level: 11, gender: 'M' },
  { id: 'geodude', level: 12, gender: 'M' },
  { id: 'gastly', level: 15, gender: 'F' },
  { id: 'rhyhorn', level: 16, gender: 'M' },
]
/** The playtest's boss (decision 559). */
const BOSS: Member = { id: 'meowth', level: 30, gender: 'M' }
const NEAR: readonly Member[] = [
  { id: 'pikachu', level: 16, gender: 'F' },
  { id: 'charmeleon', level: 17, gender: 'M' },
  { id: 'ivysaur', level: 16, gender: 'M' },
  { id: 'wartortle', level: 18, gender: 'F' },
  { id: 'eevee', level: 15, gender: 'F' },
  { id: 'snorlax', level: 20, gender: 'M' },
]

function Scene({ place, weather, hour, shot, idleNow, trickRoom, far, near, hp, stacks, giant, boss, pullBack }: SceneArgs) {
  const pack = usePack()
  const locale = useLocale()
  const text = useBattleText()
  const name = (id: string): string => pack.species[id]?.name[locale] ?? id
  const lines = { far: boss ? [BOSS, ...FAR.slice(0, far - 1)] : FAR.slice(0, far), near: NEAR.slice(0, near) }
  const [asked, setAsked] = useState<Record<SceneSide, string | undefined>>({ far: undefined, near: undefined })
  const shownOf = (side: SceneSide): Member | undefined => lines[side].find((member) => member.id === asked[side]) ?? lines[side][0]
  /** The played Pokémon: the first of the near line. */
  const played = NEAR[0]?.id
  const frame = useBwPlayback(useFlamethrower(shot === 'Flamethrower'))
  /** One side's Pokémon as the scene draws it: the near line's third is downed. */
  const fighter = (side: SceneSide): SceneFighter | undefined => {
    const member = shownOf(side)
    const dynamaxed = giant === side || giant === 'both'
    // The boss Gigantamaxes: its Gigantamax picture while it is giant.
    const species = member && ((member === BOSS && dynamaxed ? pack.forms.meowthgmax : undefined) ?? pack.species[member.id])
    if (!member || !species) return undefined
    const url = battleSpriteUrl(species, { back: side === 'near', female: member.gender === 'F' })
    return { id: member.id, url: url ?? MISSING_SPRITE_URL, mirrored: side === 'near' && url === undefined, pose: side === 'near' && member.id === NEAR[2]?.id ? 'downed' : 'standing', giant: dynamaxed }
  }
  const plate = (side: SceneSide) => {
    const member = shownOf(side)
    const index = member ? lines[side].indexOf(member) : -1
    const downed = side === 'near' && index === 2
    return (
      <ScenePlate side={side} id={member?.id}>
        {member && (
          <BattlePlate
            side={side}
            letter={'ABCDEF'.charAt(index)}
            name={name(member.id)}
            level={member.level}
            gender={member.gender}
            hp={side === 'near' ? (member.id === played ? hp : 22) : index === 1 ? 9 : 30}
            maxHp={side === 'near' ? 46 : 36}
            text={text}
            own={side === 'near' && member.id === played}
            {...(downed ? { agony: { stacks, text: text.agony, label: text.agonyLabel(stacks, 3) } } : {})}
          >
            {side === 'far' && index === 0 && <StatusBadge status="par" text={text.status.par.badge} label={text.status.par.name} />}
          </BattlePlate>
        )}
      </ScenePlate>
    )
  }
  /** A line as the command screen shows it: by the round's order for the party, by its places for the foes. */
  const bar = (side: SceneSide) => (
    <OrderBar
      entries={lines[side].map((member, index) => ({
        id: member.id,
        ...(side === 'near' ? { rank: index + 1 } : { letter: 'ABCDEF'.charAt(index) }),
        num: pack.species[member.id]?.num ?? 0,
        label: text.field.slot('ABCDEF'.charAt(index), name(member.id)),
        current: member.id === played,
        shown: member.id === shownOf(side)?.id,
        down: side === 'near' && index === 2,
      }))}
      label={side === 'near' ? text.choosing.orderLabel('') : text.choosing.foesLineLabel('')}
      onPick={(id) => setAsked({ ...asked, [side]: id })}
    />
  )
  return (
    <Phone>
      <Section title="A fight’s scene">
        <Note>
          The fight’s top screen (decisions 484 to 486, 499 to 524): Quaternius’s Stylized Nature MegaKit (CC0) in Black 2 and White 2’s world,
          seen through the games’ own camera at 256 × 192, every Pokémon and animation drawn in it. One Pokémon of each line, where the games
          stand it, at their size: the far one a DS pixel to a pixel of its picture, the near one two (decision 501). The control{' '}
          <code>shot</code> is when (decision 499): <code>choosing</code>, a command being chosen, the camera on the command zoom; <code>locked</code>,
          the choice made and others not yet, the camera at its default; in both, after 15 seconds the games’ six idle scripts play, never the same
          twice running (<code>idleNow</code> skips the 15 seconds, for the board only). <code>round</code> is the default camera while a round is
          told; <code>Flamethrower</code> plays it again and again. The battle circles stay clear in every place and weather (decision 516); the
          desert’s stones stop at their edge (517). <code>weather</code>: every weather in the world (514); <code>trickRoom</code>: the world’s
          colours turn negative (518); <code>hour</code>: the sun keeps its angle, its colour and strength and the sky’s step with the games’ own
          periods and colours (522). With less motion nothing sways, no wind line passes, a weather stands still and the camera keeps to its rest.
          The plates are where the games put theirs and never move (decision 278); nothing on this screen is pressed (decision 272): a press on a
          Pokémon in the lines below puts it on the scene. The near line’s third Pokémon is downed: its Agony (decisions 266 and 280) is the badge
          AGN among its conditions and three bars in the HP bar’s place (the control <code>stacks</code>). The kit comes from the release{' '}
          <code>scenes-1</code> (decision 520). New, to be approved: <code>giant</code> Dynamaxes the Pokémon of a side; changing it plays
          the Dynamax beginning or ending, Denborn’s own as no source draws one (the pink gathers on it and its glow on the ground, it grows
          from its feet in three steps, its clouds come down onto their turn; ending, they rise away and it comes back to its size). While a
          giant is on the scene the camera pulls back to show its size (the owner’s ask of 2026-12-08), as it changes:{' '}
          <code>pullBack</code> is how many times wider it then sees: 1.8, as decision 569 ruled (the others were its candidates; 1 keeps it where it is). <code>boss</code> puts the
          playtest’s boss on the far line, Meowth, Gigantamaxed while giant.
        </Note>
        <Screen kind="scene" label="Scene">
          <FightScene
            place={place}
            hour={hour}
            weather={weather}
            trickRoom={trickRoom}
            waiting={shot === 'choosing' || shot === 'locked' ? shot : undefined}
            waited={idleNow ? IDLE_WAIT : 0}
            near={fighter('near')}
            far={fighter('far')}
            bw={frame}
            pullBack={pullBack}
            label={[shownOf('far'), shownOf('near')].flatMap((member) => (member ? [name(member.id)] : [])).join(', ')}
          />
          {plate('far')}
          {plate('near')}
          <div className="dn-scene__message">
            <MessageBox text={text.messages.prompt(name(played ?? 'pikachu'))} />
          </div>
        </Screen>
        <Screen kind="touch" label="Lines">
          <div className="dn-commands">
            <div className="dn-commands__bar dn-commands__bar--above">{bar('far')}</div>
            <div className="dn-commands__bar dn-commands__bar--below">{bar('near')}</div>
          </div>
        </Screen>
      </Section>
    </Phone>
  )
}

const meta = { title: 'Components/Fight' } satisfies Meta
export default meta

export const TheStrip: StoryObj = { render: () => <Strip /> }

export const TheScene: StoryObj<typeof Scene> = {
  render: (args) => <Scene {...args} />,
  args: { place: 'forest', weather: 'clear', hour: 12, shot: 'choosing', idleNow: false, trickRoom: false, far: 3, near: 3, hp: 37, stacks: 2, giant: 'none', boss: false, pullBack: 1.8 },
  argTypes: {
    place: { control: 'select', options: [...SCENES, ...CANDIDATES] },
    weather: { control: 'select', options: WEATHERS },
    hour: { control: { type: 'range', min: 0, max: 23, step: 1 } },
    shot: { control: 'inline-radio', options: ['choosing', 'locked', 'round', 'Flamethrower'] },
    far: { control: { type: 'range', min: 1, max: 6, step: 1 } },
    near: { control: { type: 'range', min: 1, max: 6, step: 1 } },
    hp: { control: { type: 'range', min: 0, max: 46, step: 1 } },
    stacks: { control: { type: 'range', min: 0, max: 3, step: 1 } },
    giant: { control: 'inline-radio', options: ['none', 'far', 'near', 'both'] },
    pullBack: { control: 'inline-radio', options: [1, 1.15, 1.3, 1.45, 1.6, 1.8] },
  },
}
