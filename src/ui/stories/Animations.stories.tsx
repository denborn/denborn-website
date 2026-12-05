import type { Meta, StoryObj } from '@storybook/react-vite'
import { useAnimationFrame } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import standIns from '../../../data-sources/animation-stand-ins.json'
import { type AnimationData, type AnimationFile, animationFile } from '../../animations/animation'
import { type DollFrame, type DollMoment, dollAt } from '../../animations/doll'
import { seedOf } from '../../animations/bw/fixed'
import { bwWorld, prepareBwMoves, readyBwProgram } from '../../animations/bw/files'
import { bwSceneMap } from '../../animations/bw/scene-map'
import type { BwCheckedProgram } from '../../animations/bw/script'
import { useBwPlayback } from '../../animations/bw/use-bw-playback'
import { type AnimationList, loadAnimationList } from '../../animations/list'
import type { AnimationStage, ScenePoint } from '../../animations/place'
import { useAnimationClock } from '../../animations/use-animation-clock'
import { sceneArt } from '../../data/battle-scene'
import { battleSpriteUrl } from '../../data/sprites'
import { sound } from '../../sound/sound'
import { Battler, type BattlerHandle, OptionButton, SceneSpot, SceneWorld, Screen, spriteScale, useDsUnit } from '..'
import { AnimationLayerView, type AnimationView, type SpriteCopy, battlerAnimated, dollAnimated } from '../animation-slots'
import { BwLayerView, bwBattlerAnimated } from '../bw-scene'
import { LastingFieldView } from '../lasting-field'
import { VANISHING_POINT, sceneLayout } from '../scene-camera'
import { Note, Phone, Section, usePack } from './board'

/** The five kinds the plan puts on the board first (section 6, item 1), each a move the fan project animates. */
const KINDS = [
  { label: 'Contact: Tackle', move: 'TACKLE' },
  { label: 'Beam: Hyper Beam', move: 'HYPERBEAM' },
  { label: 'On itself: Swords Dance', move: 'SWORDSDANCE' },
  { label: 'Whole field: Earthquake', move: 'EARTHQUAKE' },
  { label: 'Several hits: Double Kick', move: 'DOUBLEKICK' },
] as const

/** The seven moves drawn as Showdown draws them (decision 475), with the fan project's sounds proposed for each. */
const SHOWDOWN = [
  ['BLAZINGTORQUE', 'Shift Gear, then Flame Charge'],
  ['COMBATTORQUE', 'Shift Gear, then Close Combat'],
  ['MAGICALTORQUE', 'Shift Gear, then Dazzling Gleam'],
  ['NOXIOUSTORQUE', 'Shift Gear, then Poison Jab'],
  ['WICKEDTORQUE', 'Shift Gear, then Night Slash'],
  ['HARDPRESS', 'Heavy Slam'],
  ['IVYCUDGEL', 'Wood Hammer'],
] as const

/** The weathers and terrains, by the engine's id, with the fan project's name for their animation. */
const WEATHERS = [
  ['raindance', 'Rain'], ['sunnyday', 'Sun'], ['sandstorm', 'Sandstorm'], ['snow', 'Snow'], ['hail', 'Hail'],
  ['primordialsea', 'HeavyRain'], ['desolateland', 'HarshSun'], ['deltastream', 'StrongWinds'],
] as const
const TERRAINS = [['electricterrain', 'ElectricTerrain'], ['grassyterrain', 'GrassyTerrain'], ['mistyterrain', 'MistyTerrain'], ['psychicterrain', 'PsychicTerrain']] as const

type Acting = 'near' | 'far'

/** What is asked to play: a file of the list by its name, played part after part, from one side. */
interface Asked {
  key: string
  name: string
  acting: Acting
}

/** One moment of the doll's board, played after the one before: an animation, a move of the doll, a hit on it. */
type DollItem = { kind: 'animation'; name: string; acting: Acting } | { kind: 'doll'; side: Acting; moment: DollMoment } | { kind: 'hit'; side: Acting }
/** Whether the doll stands once a moment of it is over: set as the moment begins, which hides it while it plays. */
const STANDS_AFTER: Record<DollMoment, boolean> = { comes: true, aside: false, back: true, goes: false }
/** The blink of a Pokémon hit, as the Battler plays it. */
const BLINK_MS = 420

/** The animation's file the list names, checked as the app checks it. */
async function fileOf(list: AnimationList, name: string): Promise<AnimationFile | undefined> {
  const url = list.animations[name]
  if (!url) return undefined
  const response = await fetch(url)
  return response.ok ? animationFile.parse(await response.json()) : undefined
}

const soundsOf = (parts: readonly AnimationData[]): string[] => [...new Set(parts.flatMap((part) => part.timings.flatMap((timing) => (timing.kind === 'sound' && timing.sound ? [timing.sound] : []))))]

const NEAR = 'pikachu'
const FAR = 'machop'

interface StageProps {
  list: AnimationList
  asked: Asked | undefined
  lasting: { weather?: string; terrain?: string }
  /** Which side stands behind a doll. */
  dolls?: Record<Acting, boolean>
  /** A move of a doll to play. */
  dollAsked?: { key: string; side: Acting; moment: DollMoment } | undefined
  /** A side whose Pokémon, or doll, is hit. */
  hit?: { key: string; side: Acting } | undefined
  /** What was asked is over, by its key. */
  onDone?: (key: string) => void
}

function Stage({ list, asked, lasting, dolls = { near: false, far: false }, dollAsked, hit, onDone }: StageProps) {
  const pack = usePack()
  const unit = useDsUnit()
  const art = sceneArt({ background: 'meadow', hour: 12 })
  const near = useRef<BattlerHandle>(null)
  const far = useRef<BattlerHandle>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const [loaded, setLoaded] = useState<{ key: string; parts: AnimationData[]; swapped: boolean } | undefined>(undefined)
  const [part, setPart] = useState(0)

  useEffect(() => {
    if (!asked) return
    let current = true
    // The far side acting plays the foe's own version when there is one: Essentials then draws its user in the target's place.
    const opp = asked.name.startsWith('Move:') ? asked.name.replace(/^Move:/, 'OppMove:') : undefined
    const name = asked.acting === 'far' && opp && list.animations[opp] ? opp : asked.name
    void fileOf(list, name).then((file) => {
      if (!current || !file) return
      sound.prepare(soundsOf(file.parts))
      setPart(0)
      setLoaded({ key: asked.key, parts: file.parts, swapped: name !== asked.name })
    })
    return () => {
      current = false
    }
  }, [asked, list])

  const playing = loaded && asked?.key === loaded.key ? loaded.parts[part] : undefined
  /** The user, as the animation's places see it: the near Pokémon, unless the far one acts with no version of its own. */
  const userSide: Acting = !asked || asked.acting === 'near' || loaded?.swapped ? 'near' : 'far'
  const frame = useAnimationClock(playing && loaded ? { key: `${loaded.key} ${part}`, data: playing } : undefined, (due) => {
    for (const timing of due) {
      if (timing.sound === null) sound.cue({ cue: 'cry', species: userSide === 'near' ? NEAR : FAR, lowered: false })
      else sound.cue({ cue: 'animation', sound: timing.sound, volume: timing.volume, pitch: timing.pitch })
    }
  })?.frame
  // Once a part is over, the next one plays: a move's later hits.
  useEffect(() => {
    if (playing && frame === undefined && loaded && part + 1 < loaded.parts.length) {
      const next = setTimeout(() => setPart(part + 1), 150)
      return () => clearTimeout(next)
    }
    return undefined
  }, [frame, playing, loaded, part])
  // Once its last part is over, what was asked is.
  const seen = useRef<string>(undefined)
  useEffect(() => {
    if (!asked || !loaded || asked.key !== loaded.key) return
    if (frame !== undefined) seen.current = `${asked.key} ${part}`
    else if (seen.current === `${asked.key} ${part}` && part + 1 >= loaded.parts.length) onDone?.(asked.key)
  }, [asked, loaded, frame, part, onDone])

  // A doll's move, on Black and White's own clock.
  const [dollFrame, setDollFrame] = useState<{ key: string; side: Acting; frame: DollFrame } | undefined>(undefined)
  const dollStart = useRef<{ key: string; start: number | undefined } | undefined>(undefined)
  useAnimationFrame((time) => {
    if (!dollAsked) return
    if (dollStart.current?.key !== dollAsked.key) dollStart.current = { key: dollAsked.key, start: undefined }
    const run = dollStart.current
    if (run.start === -1) return
    run.start ??= time
    const frame = dollAt(dollAsked.moment, dollAsked.side, time - run.start)
    if (frame) setDollFrame({ key: dollAsked.key, side: dollAsked.side, frame })
    else {
      run.start = -1
      setDollFrame(undefined)
      onDone?.(dollAsked.key)
    }
  })
  const dollMoving = (side: Acting): DollFrame | undefined => (dollFrame && dollFrame.key === dollAsked?.key && dollFrame.side === side ? dollFrame.frame : undefined)
  const dollOf = (side: Acting): string | undefined => ((dollMoving(side)?.shows ?? (dolls[side] ? 'doll' : 'pokemon')) === 'doll' ? list.pictures[side === 'near' ? 'doll-back' : 'doll-front'] : undefined)

  const species = { near: pack.species[NEAR], far: pack.species[FAR] }
  const sides = { user: userSide, target: userSide === 'near' ? 'far' : 'near' } as const
  /** Where the two Pokémon's sprites are, measured as an animation starts: the camera is at rest on this board. */
  const [geometry, setGeometry] = useState<Record<Acting, { centre: ScenePoint; copy: SpriteCopy | undefined }> | undefined>(undefined)
  useLayoutEffect(() => {
    if (!loaded) return
    const stageBox = probe.current?.getBoundingClientRect()
    const measure = (side: Acting, handle: BattlerHandle | null) => {
      const box = handle?.box()
      const source = pack.species[side === 'near' ? NEAR : FAR]
      const url = source && battleSpriteUrl(source, { back: side === 'near', female: false })
      if (!box || !stageBox) return undefined
      return {
        centre: { x: (box.left + box.width / 2 - stageBox.left) / unit, y: (box.top + box.height / 2 - stageBox.top) / unit },
        copy: url ? { url, width: box.width / unit, height: box.height / unit } : undefined,
      }
    }
    const measured = { near: measure('near', near.current), far: measure('far', far.current) }
    if (measured.near && measured.far) setGeometry({ near: measured.near, far: measured.far })
  }, [loaded, part, unit, pack])
  const stage: AnimationStage | undefined = geometry && {
    user: { centre: geometry[sides.user].centre, side: sides.user },
    target: { centre: geometry[sides.target].centre, side: sides.target },
  }
  const view: AnimationView | undefined =
    playing && frame !== undefined && stage && geometry
      ? { data: playing, frame, stage, sheets: list.sheets, copies: { user: geometry[sides.user].copy, target: geometry[sides.target].copy } }
      : undefined
  const animatedOf = (side: Acting) => {
    const moving = dollMoving(side)
    return moving ? dollAnimated(moving) : battlerAnimated(view, side === sides.user ? 0 : 1, geometry?.[side].centre)
  }
  const cueOf = (side: Acting) => (hit?.side === side ? { move: 'hit' as const, beat: hit.key } : undefined)

  return (
    <Screen kind="scene" label="Animation">
      <SceneWorld backdrop={art.backdrop} url={art.url} hour={art.hour} shot="home">
        <span ref={probe} className="dn-animation__probe" aria-hidden="true" />
        <LastingFieldView weather={lasting.weather} terrain={lasting.terrain} pictures={list.pictures} moving />
        <AnimationLayerView layer="back" view={view} />
        <SceneSpot side="far" id={FAR} scale={spriteScale('far', species.far?.sprite)}>
          {species.far && (
            <Battler ref={far} species={species.far} name={FAR} side="foe" scale={spriteScale('far', species.far.sprite)} animated={animatedOf('far')} doll={dollOf('far')} cue={cueOf('far')} />
          )}
        </SceneSpot>
        <AnimationLayerView layer="middle" view={view} />
        <SceneSpot side="near" id={NEAR} scale={spriteScale('near', species.near?.sprite)}>
          {species.near && (
            <Battler ref={near} species={species.near} name={NEAR} side="player" scale={spriteScale('near', species.near.sprite)} animated={animatedOf('near')} doll={dollOf('near')} cue={cueOf('near')} />
          )}
        </SceneSpot>
        <AnimationLayerView layer="front" view={view} />
      </SceneWorld>
    </Screen>
  )
}

/** Substitute's doll on its own scene (decisions 471 and 472): each button plays its moments one after the other. */
function DollBoard({ list }: { list: AnimationList }) {
  const [dolls, setDolls] = useState<Record<Acting, boolean>>({ near: false, far: false })
  const [queue, setQueue] = useState<{ key: string; items: readonly DollItem[]; at: number } | undefined>(undefined)
  const [runs, setRuns] = useState(0)
  /** Begins a moment: a doll's standing is set as its move begins, so that it shows as it should once the move is over. */
  const begin = (item: DollItem | undefined): void => {
    if (item?.kind === 'doll') setDolls((before) => ({ ...before, [item.side]: STANDS_AFTER[item.moment] }))
  }
  const run = (items: readonly DollItem[]): void => {
    setRuns(runs + 1)
    setQueue({ key: `doll ${runs + 1}`, items, at: 0 })
    begin(items[0])
  }
  const current = queue?.items[queue.at]
  const key = queue ? `${queue.key} ${queue.at}` : ''
  const done = (finished: string): void => {
    if (!queue || finished !== key) return
    begin(queue.items[queue.at + 1])
    setQueue(queue.at + 1 < queue.items.length ? { ...queue, at: queue.at + 1 } : undefined)
  }
  // A hit is over once its blink is.
  useEffect(() => {
    if (current?.kind !== 'hit') return undefined
    const over = setTimeout(() => done(key), BLINK_MS)
    return () => clearTimeout(over)
  })
  const asked = current?.kind === 'animation' ? { key, name: current.name, acting: current.acting } : undefined
  const dollAsked = current?.kind === 'doll' ? { key, side: current.side, moment: current.moment } : undefined
  const hit = current?.kind === 'hit' ? { key, side: current.side } : undefined
  const opp = (move: string, side: Acting): string => (side === 'far' && list.animations[`OppMove:${move}`] ? `OppMove:${move}` : `Move:${move}`)
  return (
    <Section title="Substitute's doll (decisions 471 and 472)">
      <Note>
        Black and White&rsquo;s own moves, read in the games&rsquo; decompiled effect scripts at their 60 frames a second, each place seen through their battle
        camera: as it comes, the fan project&rsquo;s Substitute plays, then the Pokémon is squeezed to a line and the doll falls in from above; to act, the doll
        steps out to the side and the Pokémon steps in, then back after the move; a hit on the doll blinks it; as it goes, it darkens and fades and the
        Pokémon slides back in from the side. The doll is Showdown&rsquo;s picture of Black and White&rsquo;s. These moves are silent: Black and White&rsquo;s own
        sounds for them are not among the sources. With Battle Scene off or a device asking for less motion, the doll stands still.
      </Note>
      <Stage list={list} asked={asked} lasting={{}} dolls={dolls} dollAsked={dollAsked} hit={hit} onDone={done} />
      {(['near', 'far'] as const).map((side) => (
        <div key={side} className="dn-row">
          <OptionButton onClick={() => run([{ kind: 'animation', name: opp('SUBSTITUTE', side), acting: side }, { kind: 'doll', side, moment: 'comes' }])}>Substitute, {side}</OptionButton>
          <OptionButton onClick={() => run([{ kind: 'doll', side, moment: 'aside' }, { kind: 'animation', name: opp('TACKLE', side), acting: side }, { kind: 'doll', side, moment: 'back' }])}>
            Tackle from behind it
          </OptionButton>
          <OptionButton onClick={() => run([{ kind: 'hit', side }])}>Hit</OptionButton>
          <OptionButton onClick={() => run([{ kind: 'doll', side, moment: 'goes' }])}>It goes</OptionButton>
        </div>
      ))}
    </Section>
  )
}

/** Black and White 2's own animation of a move, on its own scene (decision 483), with the fan project's sound where the games start theirs. */
function BwStage({ list, asked }: { list: AnimationList; asked: Asked | undefined }) {
  const pack = usePack()
  const art = sceneArt({ background: 'meadow', hour: 12 })
  const layout = sceneLayout(art.backdrop)
  const species = { near: pack.species[NEAR], far: pack.species[FAR] }
  const [ready, setReady] = useState<{ key: string; program: BwCheckedProgram } | undefined>(undefined)
  const [fanSounds, setFanSounds] = useState<{ key: string; timings: { frame: number; sound: string }[] } | undefined>(undefined)
  useEffect(() => {
    if (!asked) return undefined
    const move = asked.name
    prepareBwMoves([move], list)
    // The fan project's sound for the move: started where the games start theirs.
    void fileOf(list, `Move:${move.toUpperCase()}`).then((file) => {
      const timings = (file?.parts[0]?.timings ?? []).flatMap((timing) => (timing.kind === 'sound' && timing.sound ? [{ frame: timing.frame, sound: timing.sound }] : []))
      sound.prepare(timings.map((timing) => timing.sound))
      setFanSounds({ key: asked.key, timings })
    })
    const poll = setInterval(() => {
      const program = readyBwProgram(move, list)
      if (!program) return
      clearInterval(poll)
      setReady({ key: asked.key, program })
    }, 100)
    return () => clearInterval(poll)
  }, [asked, list])
  const playing =
    ready && asked && ready.key === asked.key
      ? { key: asked.key, world: bwWorld(list), start: { program: ready.program, variant: 0, attacker: asked.acting === 'near' ? (0 as const) : (1 as const), defender: asked.acting === 'near' ? (1 as const) : (0 as const), seed: seedOf(asked.key) } }
      : undefined
  const frame = useBwPlayback(playing, {
    onFirstSound: () => {
      if (fanSounds?.key !== asked?.key) return
      for (const timing of fanSounds?.timings ?? []) setTimeout(() => sound.cue({ cue: 'animation', sound: timing.sound, volume: 100, pitch: 100 }), timing.frame * 50)
    },
    onCry: (side) => sound.cue({ cue: 'cry', species: side === 0 ? NEAR : FAR, lowered: false }),
  })
  const anchors = { near: { feet: layout.feet.near, pixel: spriteScale('near', species.near?.sprite) }, far: { feet: layout.feet.far, pixel: spriteScale('far', species.far?.sprite) } }
  const map = frame && bwSceneMap(anchors, frame, VANISHING_POINT)
  const view = frame && map ? { frame, map } : undefined
  return (
    <Screen kind="scene" label="Black and White's animation">
      <SceneWorld backdrop={art.backdrop} url={art.url} hour={art.hour} shot="home" held={map?.layers}>
        <BwLayerView layer="back" view={view} />
        <SceneSpot side="far" id={FAR} scale={spriteScale('far', species.far?.sprite)}>
          {species.far && <Battler species={species.far} name={FAR} side="foe" scale={spriteScale('far', species.far.sprite)} animated={map && bwBattlerAnimated(map.sprites.far)} />}
        </SceneSpot>
        <BwLayerView layer="middle" view={view} />
        <SceneSpot side="near" id={NEAR} scale={spriteScale('near', species.near?.sprite)}>
          {species.near && <Battler species={species.near} name={NEAR} side="player" scale={spriteScale('near', species.near.sprite)} animated={map && bwBattlerAnimated(map.sprites.near)} />}
        </SceneSpot>
        <BwLayerView layer="front" view={view} />
      </SceneWorld>
    </Screen>
  )
}

/** The moves first shown of Black and White's own, as the fan project's five kinds were. */
const BW_KINDS = [
  { label: 'Tackle', move: 'tackle' },
  { label: 'Flamethrower', move: 'flamethrower' },
  { label: 'Thunderbolt', move: 'thunderbolt' },
  { label: 'Hyper Beam', move: 'hyperbeam' },
  { label: 'Swords Dance', move: 'swordsdance' },
] as const

function BwBoard({ list }: { list: AnimationList }) {
  const [asked, setAsked] = useState<Asked | undefined>(undefined)
  const [runs, setRuns] = useState(0)
  const [any, setAny] = useState('surf')
  const play = (move: string, acting: Acting): void => {
    setRuns(runs + 1)
    setAsked({ key: `bw ${runs + 1}`, name: move, acting })
  }
  const moves = Object.keys(list.bw.moves).sort()
  return (
    <Section title="Black and White 2's own animations (decision 483)">
      <Note>
        The games&rsquo; own animation of each move of Generations 1 to 5, played from their own scripts and particles (read in the decompilation of
        Black 2 and White 2) at their 60 frames a second, their camera moving the scene and the Pokémon; the fan project&rsquo;s sound for the move
        starts where the games start theirs. {moves.length} moves; the others keep the fan project&rsquo;s.
      </Note>
      <BwStage list={list} asked={asked} />
      {BW_KINDS.map((kind) => (
        <div key={kind.move} className="dn-row">
          <OptionButton onClick={() => play(kind.move, 'near')}>{kind.label}, near</OptionButton>
          <OptionButton onClick={() => play(kind.move, 'far')}>far</OptionButton>
        </div>
      ))}
      <div className="dn-row">
        <select value={any} onChange={(event) => setAny(event.target.value)} aria-label="Any move of Black and White's">
          {moves.map((move) => (
            <option key={move} value={move}>
              {move}
            </option>
          ))}
        </select>
        <OptionButton onClick={() => play(any, 'near')}>Play, near</OptionButton>
        <OptionButton onClick={() => play(any, 'far')}>far</OptionButton>
      </div>
    </Section>
  )
}

function Board() {
  const [list, setList] = useState<AnimationList | undefined>(undefined)
  const [asked, setAsked] = useState<Asked | undefined>(undefined)
  const [any, setAny] = useState('Move:THUNDERBOLT')
  const [lasting, setLasting] = useState<{ weather?: string; terrain?: string }>({})
  useEffect(() => {
    void loadAnimationList().then(setList)
  }, [])
  const play = (name: string, acting: Acting): void => setAsked({ key: `${Date.now()}`, name, acting })
  if (!list || Object.keys(list.animations).length === 0) {
    return (
      <Phone>
        <Note>No animations here yet: run <code>node scripts/assets/pin-animations.ts</code> on the owner's machine, then reload.</Note>
      </Phone>
    )
  }
  const replaced = Object.entries(standIns.animations)
  const sounds = Object.entries(standIns.sounds)
  return (
    <Phone>
      <BwBoard list={list} />
      <Section title="A move's animation on the scene">
        <Note>
          The fan &ldquo;Gen 9 Move Animation Project&rdquo; (decision 438), converted once and played by Denborn&rsquo;s own player at Essentials&rsquo; 20
          frames a second, its sounds through the game&rsquo;s sound at the effects volume (tap once first: the browser plays nothing before). The near
          Pokémon acts with the move&rsquo;s own animation; the far one with the foe&rsquo;s version when the fan project has one (decision 469). Pictures that
          are added light the scene; those taken away are drawn as their opposite multiplied, CSS having no subtraction: to be judged. To look at: the
          places, the sizes round the near Pokémon (drawn half again as large as Essentials draws it), the layers, the sounds.
        </Note>
        <Stage list={list} asked={asked} lasting={lasting} />
        {KINDS.map((kind) => (
          <div key={kind.move} className="dn-row">
            <OptionButton onClick={() => play(`Move:${kind.move}`, 'near')}>{kind.label}, near</OptionButton>
            <OptionButton onClick={() => play(`Move:${kind.move}`, 'far')}>far</OptionButton>
          </div>
        ))}
        <div className="dn-row">
          <select value={any} onChange={(event) => setAny(event.target.value)} aria-label="Any animation">
            {Object.keys(list.animations).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <OptionButton onClick={() => play(any, 'near')}>Play, near</OptionButton>
          <OptionButton onClick={() => play(any, 'far')}>far</OptionButton>
        </div>
      </Section>
      <Section title="Weather and terrain (decision 473)">
        <Note>
          A weather or a terrain plays the fan project&rsquo;s animation as it comes (and again at each round&rsquo;s end while it lasts), and
          Showdown&rsquo;s picture of it stays on the scene behind the Pokémon: the weather at half strength (nine tenths for the legends&rsquo; three)
          falling in from above, the terrain rising from the ground. Press one to bring it in with its animation, NONE to take it away.
        </Note>
        {WEATHERS.map(([id, name]) => (
          <div key={id} className="dn-row">
            <OptionButton
              onClick={() => {
                setLasting({ ...lasting, weather: id })
                play(`Common:${name}`, 'near')
              }}
            >
              {name}
            </OptionButton>
          </div>
        ))}
        {TERRAINS.map(([id, name]) => (
          <div key={id} className="dn-row">
            <OptionButton
              onClick={() => {
                setLasting({ ...lasting, terrain: id })
                play(`Common:${name}`, 'near')
              }}
            >
              {name}
            </OptionButton>
          </div>
        ))}
        <div className="dn-row">
          <OptionButton onClick={() => setLasting({ ...lasting, weather: undefined })}>NONE (weather)</OptionButton>
          <OptionButton onClick={() => setLasting({ ...lasting, terrain: undefined })}>NONE (terrain)</OptionButton>
        </div>
      </Section>
      <DollBoard list={list} />
      <Section title="The moves the fan project lacks (decision 475)">
        <Note>
          Drawn as Pokémon Showdown draws them, translated from its table of move animations (CC0) and played by the same player; Showdown&rsquo;s are
          silent, so each carries sounds of the fan project, my proposals, for the owner&rsquo;s ear. Tera Blast is Showdown&rsquo;s Scald, so it plays the
          fan project&rsquo;s own Scald (below, with the other stand-ins).
        </Note>
        {SHOWDOWN.map(([move, sounds]) => (
          <div key={move} className="dn-row">
            <OptionButton onClick={() => play(`Move:${move}`, 'near')}>
              {move} ({sounds}), near
            </OptionButton>
            <OptionButton onClick={() => play(`Move:${move}`, 'far')}>far</OptionButton>
          </div>
        ))}
      </Section>
      <Section title="Stand-ins (decisions 466, 475, 478, 480)">
        <Note>
          Whole animations put in place of one drawn on a sheet named as RPG Maker&rsquo;s, and Scald for Tera Blast: each plays here under its own name.
          Then each sound put in place of one named as RPG Maker&rsquo;s, or missing from the archive: press to hear the stand-in. All are my proposals,
          the fan project&rsquo;s own first (Pokémon Reborn&rsquo;s); the owner keeps or changes each.
        </Note>
        {replaced.map(([name, standIn]) => (
          <div key={name} className="dn-row">
            <OptionButton onClick={() => play(name, name.startsWith('OppMove:') ? 'far' : 'near')}>
              {name} → {standIn}
            </OptionButton>
          </div>
        ))}
        {sounds.map(([from, to]) => {
          const id = to.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
          return (
            <div key={from} className="dn-row">
              <OptionButton
                onClick={() => {
                  sound.prepare([id])
                  setTimeout(() => sound.cue({ cue: 'animation', sound: id, volume: 100, pitch: 100 }), 120)
                }}
              >
                {from} → {to}
              </OptionButton>
            </div>
          )
        })}
      </Section>
    </Phone>
  )
}

const meta = { title: 'Screens/Animations' } satisfies Meta
export default meta

export const Moves: StoryObj = { render: () => <Board /> }
