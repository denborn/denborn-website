/**
 * A step's animation on a fight's scene (decisions 438, 468 to 471, 476): which
 * animation answers the step, decided once as the step begins, how long it
 * makes the step, and, while it plays, where its pictures and the two
 * Pokémon are drawn and when its sounds are heard. A doll moves as Black and
 * White move it: it comes and goes on its own steps, and steps aside for its
 * Pokémon to act and back after (src/animations/doll.ts). It shows; it decides
 * nothing of the fight. Off in the Options (Battle Scene), nothing plays; for
 * a device that asks for less motion, only the sounds do. A doll that stands
 * is shown either way.
 */
import { useAnimationFrame } from 'motion/react'
import { type RefObject, useEffect, useRef, useState } from 'react'
import { ANIMATION_FPS, type AnimationData } from '../../animations/animation'
import { bwWorld, prepareBwMoves, readyBwProgram } from '../../animations/bw/files'
import { seedOf } from '../../animations/bw/fixed'
import { type SceneAnchor, bwSceneMap } from '../../animations/bw/scene-map'
import { BW_FPS, useBwPlayback } from '../../animations/bw/use-bw-playback'
import { BwPlayback, type BwSide, type BwStart } from '../../animations/bw/vm'
import { type DollFrame, type DollMoment, dollAt, dollLength } from '../../animations/doll'
import { decodeAhead, fetchAnimations, forgetDecoded, loadedAnimationFile, prepareAnimations } from '../../animations/files'
import { type AnimationList, NO_ANIMATIONS, loadAnimationList } from '../../animations/list'
import type { AnimationStage, ScenePoint, SceneSide } from '../../animations/place'
import { useAnimationClock } from '../../animations/use-animation-clock'
import { SHARED_ANIMATIONS, animationsOfMove, bwVariant, chooseAnimation, playablePart } from '../../animations/which'
import { battleSpriteUrl } from '../../data/sprites'
import { sound } from '../../sound/sound'
import { type AnimationView, type SpriteCopy, battlerAnimated, dollAnimated } from '../../ui/animation-slots'
import { type BwView, bwBattlerAnimated } from '../../ui/bw-scene'
import type { HeldLayer } from '../../ui/battle-scene'
import { VANISHING_POINT } from '../../ui/scene-camera'
import type { BattlerAnimated, BattlerHandle } from '../../ui/battler'
import type { Fighter } from './fighters'
import type { Step } from './round-script'

/** The doll's picture, by the side it is seen from (Showdown's Gen 5 doll, decision 471). */
const DOLL_PICTURE: Record<SceneSide, string> = { near: 'doll-back', far: 'doll-front' }
/**
 * Moves Black and White play without a doll stepping aside (`BattleViewEffectVM_Start`): Transform takes the target's
 * picture. (Its others, Mirror Move and Nature Power, play the move they call; Future Sight's blow plays no move here.)
 */
const NO_STEP_ASIDE = new Set(['transform'])
/** Moves after which the doll does not step back: the Pokémon leaves. */
const NO_STEP_BACK = new Set(['batonpass'])
/** The Pokémon out of its doll's place between its doll's two moves: as it stands. */
const OUT_OF_ITS_DOLL: DollFrame = { shows: 'pokemon', x: 0, y: 0, scaleX: 1, opacity: 1, darken: 0 }

/** The fan project's animation a step plays. */
interface FanPlay {
  /** The animation's name in the list. */
  name: string
  data: AnimationData
  /** Who stands where for the animation: the real user and target, or swapped for the foe's own version. */
  roles: { user?: string; target: string }
  /** Under less motion, only its sounds play. */
  drawn: boolean
  /** The species whose cry a sound with no name is. */
  cry: string | undefined
  /** When it begins after the step does, in milliseconds: once a doll has stepped aside. */
  delay: number
}

/** Black and White's doll moves a step plays: on whom, and when each begins after the step does. */
interface DollPlay {
  id: string
  side: SceneSide
  moments: readonly { moment: DollMoment; at: number }[]
  /** After stepping aside, the Pokémon stays out for the rest of the step: it leaves (Baton Pass). */
  staysOut: boolean
}

/** Black and White 2's own animation a step plays (decision 483). */
interface BwPlay {
  start: BwStart
  /** How long it lasts, in milliseconds. */
  length: number
  /** When it begins after the step does, in milliseconds: once a doll has stepped aside. */
  delay: number
  /** The fan project's sounds for the move, from the moment the games start theirs, in milliseconds. */
  sounds: { at: number; sound: string | null; volume: number; pitch: number }[]
  /** The species whose cry a sound with no name is, and each side's, for the cries the games' script plays. */
  cry: string | undefined
  cries: Record<BwSide, string | undefined>
}

/** What was decided for a step as it began. */
interface Decision {
  beat: string
  fan: FanPlay | undefined
  bw: BwPlay | undefined
  doll: DollPlay | undefined
}

/** Where the two Pokémon stand on the scene, as the frame came. */
type Geometry = Partial<Record<SceneSide, { centre: ScenePoint; copy: SpriteCopy | undefined }>>

export interface StepAnimationSetup {
  step: Step | undefined
  beat: string
  playing: boolean
  /** The two on the scene. */
  scene: Partial<Record<SceneSide, Fighter>>
  /** Everyone, by id, as the step leaves them. */
  fighterOf: (id: string) => Fighter | undefined
  /** Which side of the scene a line is on. */
  sideOf: (fighter: Fighter) => SceneSide
  /** The moves of everyone in the fight, to get their animations ready. */
  moves: readonly string[]
  terrain: string | undefined
  /** Off in the Options: nothing plays. */
  on: boolean
  reduced: boolean
  /** The two Pokémon's handles and the scene's box, measured as each frame comes. */
  refs: { near: RefObject<BattlerHandle | null>; far: RefObject<BattlerHandle | null>; stage: RefObject<HTMLSpanElement | null> }
  /** Where each side's Pokémon stands at rest, at its feet, and its pixels' size: Black and White's screen is laid on them. */
  anchors: Record<SceneSide, SceneAnchor>
}

export interface StepAnimationShow {
  /** How long the step lasts for its animation, in milliseconds, asked as it begins. */
  lengthOf: (step: Step, at: number) => number
  view: AnimationView | undefined
  animatedOf: (id: string) => BattlerAnimated | undefined
  /** Whether the step's own lunge stands aside for its animation. */
  animates: (id: string) => boolean
  /** The step's animation plays a stat's change with its own sound: the round's cue for it is not heard twice. */
  soundsStat: boolean
  /** Showdown's pictures of what lasts over the field, by their id. */
  pictures: Readonly<Record<string, string>>
  /** Which picture stands for a Pokémon while its doll moves; nothing when its doll does not move. */
  dollMoving: (id: string) => DollFrame['shows'] | undefined
  /** The doll's picture, seen from that side. */
  dollPicture: (side: SceneSide) => string | undefined
  /** Black and White's own animation at the frame shown. */
  bwView: BwView | undefined
  /** Where Black and White's camera holds the scene's two layers while its animation plays. */
  held: Record<SceneSide, HeldLayer> | undefined
}

/** How long the fan project's animation lasts: its frames, or under less motion until its last sound is heard. */
function fanLength(fan: FanPlay): number {
  if (fan.drawn) return (fan.data.frames.length * 1000) / ANIMATION_FPS
  const last = Math.max(0, ...fan.data.timings.filter((timing) => timing.kind === 'sound').map((timing) => timing.frame))
  return (last * 1000) / ANIMATION_FPS
}

export function useStepAnimation(setup: StepAnimationSetup): StepAnimationShow {
  const { step, beat, playing, scene, fighterOf, sideOf, moves, terrain, on, reduced, refs, anchors } = setup
  const [list, setList] = useState<AnimationList>(NO_ANIMATIONS)
  useEffect(() => {
    let current = true
    void loadAnimationList().then((loaded) => current && setList(loaded))
    return () => {
      current = false
    }
  }, [])
  // The doll is shown even with Battle Scene off: its pictures are made ready whatever the Options say.
  useEffect(() => {
    for (const id of Object.values(DOLL_PICTURE)) {
      const url = list.pictures[id]
      if (url) decodeAhead(url)
    }
  }, [list])
  // What was decoded ahead is let go when the fight ends.
  useEffect(() => forgetDecoded, [])
  // Every move of the fight, as either side plays it, made ready as the fight comes.
  const movesKey = moves.join(' ')
  useEffect(() => {
    if (!on || list === NO_ANIMATIONS) return
    const names = movesKey.split(' ').filter(Boolean).flatMap(animationsOfMove)
    prepareAnimations([...names, ...animationsOfMove('struggle')], list, (ids) => sound.prepare(ids))
    prepareBwMoves([...movesKey.split(' ').filter(Boolean), 'struggle'], list)
    fetchAnimations(SHARED_ANIMATIONS, list, (ids) => sound.prepare(ids))
  }, [movesKey, list, on])

  const sideOfId = (id: string | undefined): SceneSide | undefined => (id === undefined ? undefined : scene.near?.id === id ? 'near' : scene.far?.id === id ? 'far' : undefined)

  /** The fan project's animation that answers a step, and how it is drawn. */
  const decideFan = (forStep: Step): FanPlay | undefined => {
    const animation = forStep.animation
    if (!animation) return undefined
    const index = { has: (name: string) => name in list.animations }
    const loadedPart = (name: string, part: number): AnimationData | undefined => {
      const file = loadedAnimationFile(name)
      return file?.parts[playablePart(part, file.parts.length)]
    }
    if (animation.kind === 'field') {
      // Over the whole field: the two on the scene stand in their places.
      const user = scene.near?.id ?? scene.far?.id
      const target = scene.far?.id ?? user
      const chosen = chooseAnimation(animation, 'near', index)
      const data = chosen && loadedPart(chosen.name, chosen.part)
      if (!chosen || !data || !target) return undefined
      return { name: chosen.name, data, roles: { ...(user ? { user } : {}), target }, drawn: !reduced, cry: undefined, delay: 0 }
    }
    const user = fighterOf(animation.user)
    if (!user) return undefined
    const chosen = chooseAnimation(animation, sideOf(user), index, { terrain, userSpecies: user.species?.id, userTypes: user.species?.types })
    if (!chosen) return undefined
    const data = loadedPart(chosen.name, chosen.part)
    if (!data) return undefined
    const target = chosen.onUser ? animation.user : (animation.target ?? animation.user)
    const roles = chosen.onUser ? { user: animation.user, target: animation.user } : chosen.swapped ? { user: target, target: animation.user } : { user: animation.user, target }
    return { name: chosen.name, data, roles, drawn: !reduced, cry: user.species?.id, delay: 0 }
  }

  /** Black and White's doll moves a step plays: none under less motion, where the doll stands still. `animated` is how long the move's animation lasts, if one is drawn. */
  const decideDoll = (forStep: Step, animated: number | undefined): DollPlay | undefined => {
    if (reduced) return undefined
    if (forStep.doll) {
      const side = sideOfId(forStep.doll.id)
      return side ? { id: forStep.doll.id, side, moments: [{ moment: forStep.doll.stands ? 'comes' : 'goes', at: 0 }], staysOut: false } : undefined
    }
    const animation = forStep.animation
    if (animation?.kind !== 'move' || !animation.behindDoll || animated === undefined) return undefined
    const side = sideOfId(animation.user)
    if (!side || NO_STEP_ASIDE.has(animation.move)) return undefined
    const aside = dollLength('aside')
    const staysOut = NO_STEP_BACK.has(animation.move)
    return { id: animation.user, side, moments: [{ moment: 'aside', at: 0 }, ...(staysOut ? [] : [{ moment: 'back' as const, at: aside + animated }])], staysOut }
  }

  /** Black and White 2's own animation of a move's step, when all of it is here (decision 483); none for a move on an ally (decision 469), nor under less motion. */
  const decideBw = (forStep: Step, at: string, fan: FanPlay | undefined): BwPlay | undefined => {
    const animation = forStep.animation
    if (reduced || animation?.kind !== 'move') return undefined
    const program = readyBwProgram(animation.move, list)
    const user = fighterOf(animation.user)
    if (!program || !user) return undefined
    const target = animation.target === undefined ? undefined : fighterOf(animation.target)
    if (target && target.id !== user.id && target.side === user.side) return undefined
    const attacker: BwSide = sideOf(user) === 'near' ? 0 : 1
    const start: BwStart = {
      program,
      variant: Math.min(bwVariant(animation, { terrain, userTypes: user.species?.types }), program.variants.length - 1),
      attacker,
      defender: (1 - attacker) as BwSide,
      seed: seedOf(`${at} ${animation.move}`),
    }
    const sounds = (fan?.data.timings ?? []).flatMap((timing) => (timing.kind === 'sound' ? [{ at: (timing.frame * 1000) / ANIMATION_FPS, sound: timing.sound, volume: timing.volume, pitch: timing.pitch }] : []))
    return {
      start,
      length: (BwPlayback.length(bwWorld(list), start) * 1000) / BW_FPS,
      delay: 0,
      sounds,
      cry: user.species?.id,
      cries: { 0: scene.near?.species?.id, 1: scene.far?.species?.id },
    }
  }

  /** What answers a step, and how it is drawn: asked as the step begins. */
  const decide = (forStep: Step | undefined, at: string): Decision | undefined => {
    if (!on || !forStep) return undefined
    const chosen = decideFan(forStep)
    const games = decideBw(forStep, at, chosen)
    const drawn = games ? games.length : chosen?.drawn ? fanLength(chosen) : undefined
    const doll = decideDoll(forStep, drawn)
    // The Pokémon acts once its doll has stepped aside.
    const aside = doll?.moments[0]?.moment === 'aside' ? dollLength('aside') : 0
    const bw = games && { ...games, delay: aside }
    const fan = bw ? undefined : chosen && { ...chosen, delay: aside }
    return fan || bw || doll ? { beat: at, fan, bw, doll } : undefined
  }
  // Decided once, as the step begins: a file that loads during the step does not start it halfway.
  const [decided, setDecided] = useState<{ beat: string; decision: Decision | undefined } | undefined>(undefined)
  let decision = decided?.decision
  if (decided?.beat !== beat) {
    decision = playing ? decide(step, beat) : undefined
    setDecided({ beat, decision })
  }
  const fan = decision?.fan

  const measure = (): Geometry => {
    const ground = refs.stage.current?.getBoundingClientRect()
    const unit = ground ? ground.width / 256 : 0
    const place = (side: SceneSide, handle: BattlerHandle | null) => {
      const box = handle?.box()
      const fighter = scene[side]
      if (!box || !ground || !unit || !fighter?.species) return undefined
      const url = battleSpriteUrl(fighter.species, { back: side === 'near', female: fighter.gender === 'F' })
      return {
        centre: { x: (box.left + box.width / 2 - ground.left) / unit, y: (box.top + box.height / 2 - ground.top) / unit },
        copy: url ? { url, width: box.width / unit, height: box.height / unit } : undefined,
      }
    }
    return { near: place('near', refs.near.current), far: place('far', refs.far.current) }
  }
  const clock = useAnimationClock(
    decision && fan ? { key: decision.beat, data: fan.data, delay: fan.delay } : undefined,
    (due) => {
      for (const timing of due) {
        if (timing.sound !== null) sound.cue({ cue: 'animation', sound: timing.sound, volume: timing.volume, pitch: timing.pitch })
        else if (fan?.cry) sound.cue({ cue: 'cry', species: fan.cry, lowered: false })
      }
    },
    measure,
  )

  // Black and White's own animation, on the games' clock; the fan project's sound for the move starts where the games start theirs.
  const soundTimers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => {
    const timers = soundTimers.current
    return () => {
      for (const timer of timers.splice(0)) clearTimeout(timer)
    }
  }, [beat])
  const bw = decision?.bw
  const bwFrame = useBwPlayback(bw && decision ? { key: decision.beat, world: bwWorld(list), start: bw.start, delay: bw.delay } : undefined, {
    onFirstSound: () => {
      for (const timing of bw?.sounds ?? []) {
        soundTimers.current.push(
          setTimeout(() => {
            if (timing.sound !== null) sound.cue({ cue: 'animation', sound: timing.sound, volume: timing.volume, pitch: timing.pitch })
            else if (bw?.cry) sound.cue({ cue: 'cry', species: bw.cry, lowered: false })
          }, timing.at),
        )
      }
    },
    onCry: (side) => {
      const species = bw?.cries[side]
      if (species) sound.cue({ cue: 'cry', species, lowered: false })
    },
  })
  const bwMap = bwFrame && bwSceneMap(anchors, bwFrame, VANISHING_POINT)
  const bwView: BwView | undefined = bwFrame && bwMap ? { frame: bwFrame, map: bwMap } : undefined

  // The doll's moves, on their own clock: Black and White count 60 frames a second, the fan project 20.
  const [dollShown, setDollShown] = useState<{ beat: string; id: string; frame: DollFrame } | undefined>(undefined)
  const dollRun = useRef<{ beat: string; start: number | undefined; frame: DollFrame | undefined } | undefined>(undefined)
  useAnimationFrame((time) => {
    const doll = decision?.doll
    if (!decision || !doll) return
    if (dollRun.current?.beat !== decision.beat) dollRun.current = { beat: decision.beat, start: undefined, frame: undefined }
    const run = dollRun.current
    run.start ??= time
    const elapsed = time - run.start
    const now = doll.moments.find(({ moment, at }) => elapsed >= at && elapsed < at + dollLength(moment))
    const end = Math.max(...doll.moments.map(({ moment, at }) => at + dollLength(moment)))
    const out = elapsed < end || doll.staysOut ? OUT_OF_ITS_DOLL : undefined
    const frame = now ? dollAt(now.moment, doll.side, elapsed - now.at) : out
    // Nothing drawn anew while the Pokémon stands out of its doll's place, nor once its doll stands still again.
    if (frame === run.frame) return
    run.frame = frame
    setDollShown(frame ? { beat: decision.beat, id: doll.id, frame } : undefined)
  })
  const dollFrameOf = (id: string): DollFrame | undefined => (dollShown && dollShown.beat === decision?.beat && dollShown.id === id ? dollShown.frame : undefined)

  const geometry = clock?.measured
  const placeOf = (id: string | undefined) => {
    const side = sideOfId(id)
    const at = side && geometry?.[side]
    return side && at ? { side, ...at } : undefined
  }
  const userAt = placeOf(fan?.roles.user)
  const targetAt = placeOf(fan?.roles.target) ?? userAt
  const animationStage: AnimationStage | undefined = targetAt && { ...(userAt ? { user: { centre: userAt.centre, side: userAt.side } } : {}), target: { centre: targetAt.centre, side: targetAt.side } }
  const view: AnimationView | undefined =
    fan?.drawn && clock && animationStage && targetAt ? { data: fan.data, frame: clock.frame, stage: animationStage, sheets: list.sheets, copies: { user: userAt?.copy, target: targetAt.copy } } : undefined

  return {
    lengthOf: (begun) => {
      const chosen = decide(begun, '')
      if (!chosen) return 0
      const fanEnds = chosen.fan ? chosen.fan.delay + fanLength(chosen.fan) : chosen.bw ? chosen.bw.delay + chosen.bw.length : 0
      const dollEnds = Math.max(0, ...(chosen.doll?.moments ?? []).map(({ moment, at }) => at + dollLength(moment)))
      return Math.max(fanEnds, dollEnds)
    },
    view,
    animatedOf: (id) => {
      const dollFrame = dollFrameOf(id)
      if (dollFrame && dollFrame !== OUT_OF_ITS_DOLL) return dollAnimated(dollFrame)
      const side = sideOfId(id)
      if (bwMap && side) return bwBattlerAnimated(bwMap.sprites[side])
      if (!view || !fan) return undefined
      const slot = id === fan.roles.user ? 0 : id === fan.roles.target ? 1 : undefined
      return slot === undefined || !side ? undefined : battlerAnimated(view, slot, geometry?.[side]?.centre)
    },
    animates: (id) => (fan?.drawn === true || bw !== undefined) && step?.motion?.attack === id,
    soundsStat: fan !== undefined && (fan.name === 'Common:StatUp' || fan.name === 'Common:StatDown'),
    pictures: list.pictures,
    dollMoving: (id) => dollFrameOf(id)?.shows,
    dollPicture: (side) => list.pictures[DOLL_PICTURE[side]],
    bwView,
    held: bwMap?.layers,
  }
}
