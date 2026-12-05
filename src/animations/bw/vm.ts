/**
 * A move's animation as Black and White 2 play it (decision 483): the battle's
 * effect machine running one of its move scripts, frame by frame at the
 * games' 60 a second, in a single battle. Each frame it runs the script's
 * commands as the games yield and wait, then its tasks (the Pokémon's
 * motions, the background's, delayed sounds), the fades, the camera, and
 * last the particles, drawn then stepped. What a frame shows is read from it
 * (`BwFrame`); nothing of a fight is decided here.
 *
 * The rules are read in the B2W2 decompilation (fuddlesworth/pokebw2 at commit
 * 0d9be105: `src/move_effect/move_effect_battle_view_effect_vm.c` and
 * `move_effect_battle_view_effect.c`, `src/battle/view/`), written anew; none
 * of its code is taken. Units are the games' own: positions in 4096ths of a
 * world unit, angles in 65536ths of a turn, colours RGB555, fade levels 0 to 16.
 */
import { type BwCamera, DEFAULT_CAMERA, SINGLE_POSITIONS, onOrthoScreen, presetCamera } from './camera'
import { SplRandom, type Vec, cosIdx, idiv, normalize, sinIdx } from './fixed'
import { Motion, motionType } from './motion'
import type { ParticleResource } from './particle-resource'
import { type ParticleQuad, particleQuads } from './particle-draw'
import { type Emitter, ParticleSystem, aimedAxis } from './particles'
import type { BwCheckedProgram } from './script'

/** A side of a single battle: the player's Pokémon 0, the foe 1. */
export type BwSide = 0 | 1

/** What the machine can have besides its script: another move's script (`ChangeScript`) and the particle sets. */
export interface BwWorld {
  program: (move: string) => BwCheckedProgram | undefined
  particles: (set: number) => ParticleResource | undefined
  /** The background's palette animations, by file: the palettes in turn and how long each lasts. */
  paletteAnimation: (file: number) => { palettes: number[]; durations: number[] } | undefined
}

export interface BwStart {
  program: BwCheckedProgram
  variant: number
  attacker: BwSide
  /** None for a move with no target: the other side then stands for it. */
  defender: BwSide | undefined
  /** Seeds the particles' random numbers: the same playing draws the same. */
  seed: number
}

/** A Pokémon's sprite as the script leaves it. */
export interface BwSprite {
  readonly home: Vec
  position: Vec
  /** Added to the position: a circle's or a shake's. */
  offset: Vec
  /** Its scale on top of its own, across and up: 4096 as it is drawn. */
  scale: [number, number]
  /** Clockwise, in 4096ths of a 65536th of a turn. */
  rotation: number
  /** 0 to 31. */
  alpha: number
  hidden: boolean
  savedHidden: boolean
  /** Its own animation stopped on its frame. */
  paused: boolean
  /** Its palette drawn towards a colour, 0 to 16. */
  fade: Fade
  /** Drawn in perspective, growing as the camera nears; else at its pixels, the camera moving it only. */
  depth: boolean
  shadow: boolean
}

export interface Fade {
  evy: number
  color: number
}

/** The background the script lays behind everything (its BG 3): which picture, where, and its colours. */
export interface BwBackground {
  file: number | undefined
  visible: boolean
  /** The DS's scroll: growing moves the picture left and up. */
  offset: [number, number]
  fade: Fade
  /** The palette its animation has put in place of its first, as `<animation>-<palette>`; none while none runs. */
  palette: string | undefined
  wave: { mode: number; amplitude: number; step: number; phase: number } | undefined
}

/** What a frame shows. */
export interface BwFrame {
  frame: number
  camera: BwCamera
  sprites: readonly [BwSprite, BwSprite]
  /** The ground and scenery: hidden, and drawn towards a colour. */
  stage: { hidden: boolean; fieldHidden: boolean; fade: Fade }
  background: BwBackground
  quads: ParticleQuad[]
}

/** A sound the script starts, at the frame it starts. */
export interface BwSound {
  frame: number
  sound: string
  /** Where it is heard from: −128 left, 127 right, 0 the sound's own. */
  pan: number
  volume: number
}

/** A cry the script plays, of the Pokémon on a side. */
export interface BwCry {
  frame: number
  side: BwSide
}

/** Codes of the script's targets (`btlv_effvm.inc`). */
const ATTACKER = 14
const ATTACKER_PARTNER = 15
const DEFENDER = 16
const DEFENDER_PARTNER = 17
const ALL = 18
const PLAYER_SIDE = 19
const ENEMY_SIDE = 20
/** Codes of an emitter's two points. */
const EMIT_EXPLICIT = 8
const EMIT_ATTACKER = 9
const EMIT_ATTACKER_MIRRORED = 10
const EMIT_DEFENDER = 11
const EMIT_DEFENDER_MIRRORED = 12
const EMIT_SCREEN_ATTACKER = 13
/** No script runs longer than this: a loop that never ends stops here. */
const LONGEST = 1800

type EmitMode = 'world' | 'project_mirror' | 'project' | 'project_start'

interface Task {
  /** One tick; true once done. */
  tick: () => boolean
  /** Ended by `End`. */
  script: boolean
  /** Counts for the waits on the Pokémon. */
  sprite?: boolean
  background?: boolean
  paletteAnimation?: boolean
  wave?: boolean
}

interface StepFade {
  current: number
  end: number
  wait: number
  counter: number
  color: number
  by: number
  started: boolean
}

interface CameraMove {
  position: Vec
  target: Vec
  step: number[]
  wait: number
  counter: number
  brake: number
}

export class BwPlayback {
  private readonly world: BwWorld
  private readonly attacker: BwSide
  private readonly defender: BwSide
  private readonly random: SplRandom
  private program: BwCheckedProgram
  private pc: number
  private yieldOn = true
  private waiting: (() => boolean) | undefined
  private ended = false
  frame = 0

  private readonly sprites: [BwSprite, BwSprite]
  private readonly spriteFades: [StepFade | undefined, StepFade | undefined] = [undefined, undefined]
  private readonly spriteTasks = new Map<string, Task>()
  private tasks: Task[] = []
  private camera: BwCamera = { position: [...DEFAULT_CAMERA.position], target: [...DEFAULT_CAMERA.target] }
  private cameraMove: CameraMove | undefined
  private shake: { motion: Motion; axis: 0 | 1 } | undefined
  private shakeOffset = 0
  private cameraReset = false
  private spriteCameraDepth = true
  private readonly stage = { hidden: false, fieldHidden: false, fade: { evy: 0, color: 0 } }
  private stageFade: StepFade | undefined
  private readonly background: BwBackground = { file: undefined, visible: false, offset: [0, 0], fade: { evy: 0, color: 0 }, palette: undefined, wave: undefined }
  private backgroundFade: StepFade | undefined
  private readonly systems: { id: number; system: ParticleSystem }[] = []
  private readonly pendingSounds = new Set<object>()
  readonly sounds: BwSound[] = []
  readonly cries: BwCry[] = []
  private shown: BwFrame | undefined

  constructor(world: BwWorld, start: BwStart) {
    this.world = world
    this.attacker = start.attacker
    this.defender = start.defender ?? ((1 - start.attacker) as BwSide)
    this.random = new SplRandom(start.seed)
    this.program = start.program
    this.pc = start.program.variants[start.variant] ?? start.program.variants[0] ?? 0
    const sprite = (side: BwSide): BwSprite => ({
      home: [...SINGLE_POSITIONS[side]],
      position: [...SINGLE_POSITIONS[side]],
      offset: [0, 0, 0],
      scale: [4096, 4096],
      rotation: 0,
      alpha: 31,
      hidden: false,
      savedHidden: false,
      paused: false,
      fade: { evy: 0, color: 0 },
      depth: false,
      shadow: true,
    })
    this.sprites = [sprite(0), sprite(1)]
  }

  /** Whether the script has ended. */
  get done(): boolean {
    return this.ended
  }

  /** The frame last stepped, as it is shown. */
  get shownFrame(): BwFrame | undefined {
    return this.shown
  }

  /** One frame; false once the script has ended. */
  step(): boolean {
    if (this.ended) return false
    this.runScript()
    for (const task of [...this.tasks]) if (task.tick()) this.tasks.splice(this.tasks.indexOf(task), 1)
    this.stepSpriteFades()
    this.stepStageFades()
    this.stepCamera()
    const camera = this.cameraNow()
    this.shown = {
      frame: this.frame,
      camera,
      sprites: [{ ...this.sprites[0], fade: { ...this.sprites[0].fade } }, { ...this.sprites[1], fade: { ...this.sprites[1].fade } }],
      stage: { hidden: this.stage.hidden, fieldHidden: this.stage.fieldHidden, fade: { ...this.stage.fade } },
      background: { ...this.background, offset: [...this.background.offset], fade: { ...this.background.fade } },
      quads: particleQuads(this.systems, camera),
    }
    for (const { system } of this.systems) system.update()
    this.frame += 1
    if (this.frame >= LONGEST) this.ended = true
    return !this.ended
  }

  /** Runs to the end without drawing anything, and says how many frames it lasts. */
  static length(world: BwWorld, start: BwStart): number {
    const playback = new BwPlayback(world, start)
    while (playback.step()) {
      // Nothing is drawn: only the length is wanted.
    }
    return playback.frame
  }

  private cameraNow(): BwCamera {
    if (!this.shake || this.shakeOffset === 0) return { position: [...this.camera.position], target: [...this.camera.target] }
    const axis = this.shake.axis === 1 ? 0 : 1
    const position: Vec = [...this.camera.position]
    const target: Vec = [...this.camera.target]
    position[axis] += this.shakeOffset
    target[axis] += this.shakeOffset
    return { position, target }
  }

  // --- The script ---------------------------------------------------------------------------------------------------

  private runScript(): void {
    if (this.waiting) {
      if (this.waiting()) this.waiting = undefined
      return
    }
    for (let guard = 0; guard < 500 && !this.ended; guard++) {
      const command = this.program.commands[this.pc]
      if (!command) {
        this.end()
        return
      }
      this.pc += 1
      const [op, ...args] = command
      if (this.run(op, args)) return
    }
  }

  private num(args: readonly (number | string)[], at: number): number {
    const value = args[at]
    return typeof value === 'number' ? value : 0
  }

  /** Runs one command; true when it ends the frame's run. */
  private run(op: string, args: readonly (number | string)[]): boolean {
    const n = (at: number): number => this.num(args, at)
    switch (op) {
      case 'SetYield':
        this.yieldOn = n(0) !== 0
        return this.yieldOn
      case 'Wait': {
        const kind = n(0)
        this.waiting = () => this.waitOver(kind)
        this.yieldOn = true
        return true
      }
      case 'WaitFrames': {
        let left = n(0)
        this.waiting = () => {
          left -= 1
          return left <= 0
        }
        this.yieldOn = true
        return true
      }
      case 'End':
        this.end()
        return true
      case 'Jump':
        this.pc = n(0)
        return this.yieldOn
      case 'IfVarConst': {
        const value = this.variable(n(0))
        const against = n(2)
        const cmp = n(1)
        const holds = [value === against, value !== against, value < against, value > against, value <= against, value >= against][cmp] ?? false
        if (holds) this.pc = n(3)
        return this.yieldOn
      }
      case 'ChangeScript': {
        const move = args[0]
        const next = typeof move === 'string' ? this.world.program(move) : undefined
        if (next) {
          this.program = next
          this.pc = next.variants[0] ?? 0
        }
        return this.yieldOn
      }
      case 'PlaySE':
        this.playSound(args)
        return this.yieldOn
      case 'PlayCry':
        this.playCry(args)
        return this.yieldOn
      case 'CameraMovePreset':
        this.cameraPreset(n(0), n(1), n(2), n(3), n(4))
        return this.yieldOn
      case 'CameraMove':
        this.cameraFree(n(0), [n(1), n(2), n(3)], [n(4), n(5), n(6)], n(7), n(8), n(9))
        return this.yieldOn
      case 'CameraShake':
        this.shake = { motion: new Motion('shake', [0], [n(1)], n(3), n(4), n(5)), axis: n(0) === 1 ? 1 : 0 }
        return this.yieldOn
      case 'ParticleLoad':
        return this.particleLoad(n(0))
      case 'ParticleDelete': {
        const at = this.systems.findIndex((each) => each.id === n(0))
        if (at >= 0) this.systems.splice(at, 1)
        return this.yieldOn
      }
      case 'EmitterAdd':
        this.addEmitter(n(0), n(1), 'world', { from: n(2), to: n(3) === EMIT_EXPLICIT ? n(2) : n(3), offset: [0, n(4), 0], scales: [n(7), n(8), n(9), n(10)] })
        return this.yieldOn
      case 'EmitterAddAt':
        this.addEmitter(n(0), n(1), 'world', { from: EMIT_EXPLICIT, to: EMIT_EXPLICIT, fromAt: [n(2), n(3), n(4)], toAt: [n(5), n(6), n(7)], offset: [0, n(8), 0], scales: [n(11), n(12), n(13), n(14)] })
        return this.yieldOn
      case 'EmitterAddOrtho': {
        const from = n(2)
        const mode: EmitMode = from === EMIT_SCREEN_ATTACKER ? 'project' : 'project_mirror'
        this.addEmitter(n(0), n(1), mode, { from: from === EMIT_SCREEN_ATTACKER ? EMIT_ATTACKER : from, to: n(3) === EMIT_EXPLICIT ? (from === EMIT_SCREEN_ATTACKER ? EMIT_ATTACKER : from) : n(3), offset: [n(4), n(5), n(6)], scales: [n(7), n(8), n(9), n(10)] })
        return this.yieldOn
      }
      case 'EmitterMove':
      case 'EmitterMoveOrtho': {
        const ortho = op === 'EmitterMoveOrtho'
        const scaleBoth = ortho ? 0xc00 : 0x1000
        this.addEmitter(n(0), n(1), ortho ? 'project_start' : 'world', {
          from: n(3),
          to: n(4),
          offset: [0, n(5), 0],
          scales: [scaleBoth, n(8), scaleBoth, n(9)],
          motion: { type: n(2), frames: n(6), height: n(7), turns: n(10) },
        })
        return this.yieldOn
      }
      case 'EmitterMoveFrom':
        this.addEmitter(n(0), n(1), 'world', {
          from: EMIT_EXPLICIT,
          to: n(6),
          fromAt: [n(3), n(4), n(5)],
          offset: [0, n(7), 0],
          scales: [0x1000, n(10), 0x1000, n(11)],
          motion: { type: n(2), frames: n(8), height: n(9), turns: n(12) },
        })
        return this.yieldOn
      case 'OrbitEmitters':
        this.orbitEmitter(n(0), n(1), n(2), n(3), n(4), n(5), n(6), n(7), n(9))
        return this.yieldOn
      case 'MultiCellSpriteMoveXY':
        for (const side of this.targets(n(0))) this.moveSprite(side, n(1), n(2), n(3), n(4), n(5), n(6))
        return this.yieldOn
      case 'MultiCellSpriteCircle':
        for (const side of this.targets(n(0))) this.circleSprite(side, n(1), n(2), n(3), n(4), n(5) >> 12, n(6) >> 12, n(7) >> 12, n(8))
        return this.yieldOn
      case 'MultiCellSpriteScale':
        for (const side of this.targets(n(0))) this.spriteMotion(side, 'scale', n(1), [n(2), n(3)], n(4), n(5), n(6), false)
        return this.yieldOn
      case 'MultiCellSpriteRotate':
        for (const side of this.targets(n(0))) this.spriteMotion(side, 'rotation', n(1), [n(2)], n(3), n(4), n(5), true)
        return this.yieldOn
      case 'MultiCellSpriteAlpha':
        for (const side of this.targets(n(0))) this.spriteMotion(side, 'alpha', n(1), [n(2) * 4096], n(3), n(4), n(5), false)
        return this.yieldOn
      case 'MultiCellSpriteSetVanish':
        for (const side of this.targets(n(0))) if (n(1) <= 1) this.sprites[side].paused = n(1) === 1
        return this.yieldOn
      case 'MultiCellSpritePaletteFade':
        for (const side of this.targets(n(0))) this.spriteFades[side] = { current: n(1), end: n(2), wait: (n(3) << 24) >> 24, counter: 0, color: n(4), by: 1, started: false }
        return this.yieldOn
      case 'MultiCellSpriteSetMode':
        for (const side of this.targets(n(0))) this.setMode(side, n(1))
        return this.yieldOn
      case 'MultiCellSpriteSetValue':
        for (const side of this.targets(n(0))) this.sprites[side].shadow = n(1) === 0
        return this.yieldOn
      case 'MultiCellSpriteCameraMode':
        if (n(1) === 0) {
          this.spriteCameraDepth = n(0) === 1
          for (const sprite of this.sprites) sprite.depth = this.spriteCameraDepth
        } else this.sprites[this.attacker].depth = n(0) === 1
        return this.yieldOn
      case 'SetVanish': {
        const what = n(0)
        const hide = n(1) !== 0
        if (what === 0) this.stage.hidden = hide
        else if (what === 1) this.stage.fieldHidden = hide
        else if (what === 2) this.background.visible = !hide
        return this.yieldOn
      }
      case 'PaletteFade':
        this.paletteFade(n(0) & 0xff, n(1) & 0xff, n(2) & 0xff, n(3) & 0xff, n(4) & 0xffff)
        return this.yieldOn
      case 'LoadBg':
        this.background.file = n(0)
        this.background.offset = [0, 0]
        this.background.palette = undefined
        return this.yieldOn
      case 'BgMove':
        this.moveBackground(n(0), n(1), n(2), n(3), n(4), n(5))
        return this.yieldOn
      case 'BgWave':
        this.waveBackground(n(0), n(1), n(2), n(3))
        return this.yieldOn
      case 'BgPaletteAnim':
        this.animatePalette(n(0), n(1))
        return this.yieldOn
      default:
        // Sound slides, gauges and the commands no move reaches show nothing here.
        return this.yieldOn
    }
  }

  private variable(id: number): number {
    if (id === 19) return this.attacker & 1
    return 0
  }

  private end(): void {
    this.ended = true
    this.systems.splice(0, this.systems.length)
    this.tasks = this.tasks.filter((task) => !task.script)
    this.pendingSounds.clear()
    for (const sprite of this.sprites) {
      const moved = sprite.position.some((value, at) => value !== sprite.home[at]) || sprite.offset.some((value) => value !== 0)
      if (moved) {
        sprite.position = [...sprite.home]
        sprite.offset = [0, 0, 0]
        sprite.hidden = true
      }
      sprite.shadow = true
    }
  }

  // --- Waits ------------------------------------------------------------------------------------------------------------

  private waitOver(kind: number): boolean {
    const cameraIdle = (): boolean => {
      if (this.cameraMove || this.shake) return false
      if (this.cameraReset) {
        this.cameraReset = false
        this.spriteCameraDepth = true
        for (const sprite of this.sprites) sprite.depth = false
      }
      return true
    }
    const particlesIdle = (): boolean => this.systems.every(({ system }) => !system.alive)
    const spritesIdle = (): boolean => !this.tasks.some((task) => task.sprite) && this.spriteFades.every((fade) => fade === undefined)
    const backgroundIdle = (): boolean => !this.tasks.some((task) => task.background)
    const stageIdle = (): boolean => this.stageFade === undefined
    const paletteIdle = (): boolean => this.backgroundFade === undefined
    const animationIdle = (): boolean => !this.tasks.some((task) => task.paletteAnimation)
    const waveIdle = (): boolean => !this.tasks.some((task) => task.wave)
    switch (kind) {
      case 0:
        return cameraIdle() && particlesIdle() && spritesIdle() && backgroundIdle() && stageIdle() && paletteIdle() && animationIdle() && waveIdle()
      case 1:
        return cameraIdle()
      case 2:
        return particlesIdle()
      case 3:
        return spritesIdle()
      case 5:
        return backgroundIdle()
      case 6:
      case 7:
      case 8:
        return stageIdle()
      case 9:
        return paletteIdle()
      case 10:
      case 11:
      case 12:
      case 13:
      case 14:
      case 15:
      case 16:
        return this.pendingSounds.size === 0
      case 18:
        return animationIdle()
      case 19:
        return waveIdle()
      default:
        return true
    }
  }

  // --- Sounds -----------------------------------------------------------------------------------------------------------

  private panOf(code: number): number {
    if (code === 0) return -128
    if (code === 1) return 127
    if (code === 2) return 0
    return this.position(code) === 1 ? 127 : -128
  }

  private playSound(args: readonly (number | string)[]): void {
    const sound = typeof args[0] === 'string' ? args[0] : `${args[0] ?? ''}`
    const wait = this.num(args, 3)
    const played = { sound, pan: this.panOf(this.num(args, 2)), volume: this.num(args, 5) }
    if (wait <= 1) {
      this.sounds.push({ frame: this.frame, ...played })
      return
    }
    let left = wait - 1
    const token = {}
    this.pendingSounds.add(token)
    this.tasks.push({
      script: true,
      tick: () => {
        left -= 1
        if (left > 0) return false
        this.pendingSounds.delete(token)
        this.sounds.push({ frame: this.frame, ...played })
        return true
      },
    })
  }

  private playCry(args: readonly (number | string)[]): void {
    const delay = this.num(args, 6)
    for (const side of this.targets(this.num(args, 0))) {
      if (delay <= 1) {
        this.cries.push({ frame: this.frame, side })
        continue
      }
      let left = delay - 1
      this.tasks.push({
        script: true,
        tick: () => {
          left -= 1
          if (left > 0) return false
          this.cries.push({ frame: this.frame, side })
          return true
        },
      })
    }
  }

  // --- Targets ----------------------------------------------------------------------------------------------------------

  /** The sides a sprite command acts on. */
  private targets(code: number): BwSide[] {
    if (code === 0 || code === 1) return [code]
    if (code === ATTACKER) return [this.attacker]
    if (code === DEFENDER) return [this.defender]
    if (code === ALL) return [0, 1]
    if (code === PLAYER_SIDE) return [0]
    if (code === ENEMY_SIDE) return [1]
    if (code === ATTACKER_PARTNER || code === DEFENDER_PARTNER) return []
    return []
  }

  /** The one side a sound or a background command names. */
  private position(code: number): BwSide {
    if (code === 0 || code === 1) return code
    if (code === ATTACKER) return this.attacker
    return this.defender
  }

  // --- Sprites ----------------------------------------------------------------------------------------------------------

  /** Starts a sprite's motion of a kind, ending the one of that kind it had (where it is, unsnapped). */
  private startSpriteTask(side: BwSide, kind: string, tick: () => boolean): void {
    const key = `${side} ${kind}`
    const before = this.spriteTasks.get(key)
    if (before) this.tasks.splice(this.tasks.indexOf(before), 1)
    const task: Task = {
      script: false,
      sprite: true,
      tick: () => {
        const done = tick()
        if (done) this.spriteTasks.delete(key)
        return done
      },
    }
    this.spriteTasks.set(key, task)
    this.tasks.push(task)
  }

  private moveSprite(side: BwSide, type: number, x: number, y: number, frames: number, wait: number, times: number): void {
    const sprite = this.sprites[side]
    const across = side === 1 ? -x : x
    const from: Vec = [...sprite.position]
    let motion: Motion
    if (type === 0) {
      sprite.position = [x, y, 0]
      return
    }
    if (type === 6) {
      sprite.position = [...sprite.home]
      return
    }
    if (type === 5) motion = new Motion('step', from, sprite.home, frames, wait, times)
    else if (type === 4) motion = new Motion('step', from, [x, y, 0], frames, wait, times)
    else if (type === 1) motion = new Motion('step', from, [from[0] + across, from[1] + y, from[2]], frames, wait, times)
    else motion = new Motion(motionType(type), from, [across, y, 0], frames, wait, times)
    this.startSpriteTask(side, 'position', () => {
      sprite.position = motion.tick() as Vec
      return motion.done
    })
  }

  private circleSprite(side: BwSide, mode: number, start: number, r1: number, r2: number, frames: number, wait: number, count: number, turnWait: number): void {
    if (count === 0) return
    const sprite = this.sprites[side]
    const reverse = (mode & 1) === 1
    const plane = (mode >> 1) & 3
    // The start is turned round on the foe's side, but for a start across on the planes that have none.
    const flipped = side === 1 && !((start === 2 || start === 3) && (plane === 0 || plane === 2)) ? start ^ 1 : start
    const speed = idiv(0x10000, Math.max(1, frames))
    let angle = reverse ? 0x10000 : 0
    let turns = count
    let waitCounter = 0
    let pause = 0
    this.startSpriteTask(side, 'position', () => {
      if (pause > 0) {
        pause -= 1
        return false
      }
      if (waitCounter > 0) {
        waitCounter -= 1
        return false
      }
      waitCounter = wait
      angle += reverse ? -speed : speed
      if (angle < 0 || angle > 0xffff) {
        angle = ((angle % 0x10000) + 0x10000) % 0x10000
        turns -= 1
        pause = turnWait
        if (turns <= 0) {
          sprite.offset = [0, 0, 0]
          return true
        }
      }
      const s = (turn: number): number => sinIdx(turn) / 4096
      const c = (turn: number): number => cosIdx(turn) / 4096
      const [a, b] =
        flipped === 0
          ? [r1 - r1 * s(angle + 0x4000), -r2 * c(angle + 0x4000)]
          : flipped === 1
            ? [r1 * s(angle + 0x4000) - r1, r2 * c(angle + 0x4000)]
            : flipped === 2
              ? [-r1 * s(angle), r2 - r2 * c(angle)]
              : [r1 * s(angle), r2 * c(angle) - r2]
      const offset: Vec = plane === 0 ? [0, b, a] : plane === 1 ? [a, 0, b] : [a, b, 0]
      sprite.offset = offset.map(Math.round) as Vec
      return false
    })
  }

  /** A sprite's scale, rotation or alpha moving: absolute for a jump or a step, an amplitude for a swing or a shake. */
  private spriteMotion(side: BwSide, kind: 'scale' | 'rotation' | 'alpha', type: number, values: number[], frames: number, wait: number, times: number, mirrored: boolean): void {
    const sprite = this.sprites[side]
    const read = (): number[] => (kind === 'scale' ? [...sprite.scale] : kind === 'rotation' ? [sprite.rotation] : [sprite.alpha * 4096])
    const write = (value: readonly number[]): void => {
      if (kind === 'scale') sprite.scale = [value[0] ?? 4096, value[1] ?? 4096]
      else if (kind === 'rotation') sprite.rotation = value[0] ?? 0
      else sprite.alpha = Math.floor((value[0] ?? 0) / 4096)
    }
    const kindOf = motionType(type)
    const amplitude = (kindOf === 'swing' || kindOf === 'shake') && mirrored && side === 1 ? values.map((value) => -value) : values
    const motion = new Motion(kindOf, read(), amplitude, frames, wait, times)
    this.startSpriteTask(side, kind, () => {
      write(motion.tick())
      return motion.done
    })
  }

  private setMode(side: BwSide, mode: number): void {
    const sprite = this.sprites[side]
    if (mode === 0) sprite.hidden = false
    else if (mode === 1) sprite.hidden = true
    else if (mode === 2) sprite.hidden = !sprite.hidden
    else if (mode === 3) {
      sprite.savedHidden = sprite.hidden
      sprite.hidden = true
    } else if (mode === 4) sprite.hidden = sprite.savedHidden
  }

  private stepSpriteFades(): void {
    this.spriteFades.forEach((fade, side) => {
      if (!fade) return
      const sprite = this.sprites[side as BwSide]
      if (stepFade(fade)) this.spriteFades[side] = undefined
      sprite.fade = { evy: fade.current, color: fade.color }
    })
  }

  // --- Stage, field, background ---------------------------------------------------------------------------------------------

  private paletteFade(target: number, evy: number, end: number, wait: number, color: number): void {
    if (target === 0 || target === 1 || target === 2 || target === 4) this.stageFade = { current: evy, end, wait, counter: 0, color, by: 1, started: false }
    if ((target === 3 || target === 4) && !this.backgroundFade) {
      // The background's colours go by two, the second step in the command's own frame.
      this.backgroundFade = { current: evy, end, wait, counter: 0, color, by: 2, started: false }
    }
  }

  private stepStageFades(): void {
    if (this.stageFade) {
      if (stepFade(this.stageFade)) {
        this.stage.fade = { evy: this.stageFade.current, color: this.stageFade.color }
        this.stageFade = undefined
      } else this.stage.fade = { evy: this.stageFade.current, color: this.stageFade.color }
    }
    if (this.backgroundFade) {
      const done = stepFade(this.backgroundFade)
      this.background.fade = { evy: this.backgroundFade.current, color: this.backgroundFade.color }
      if (done) this.backgroundFade = undefined
    }
  }

  private moveBackground(mode: number, x: number, y: number, frames: number, wait: number, count: number): void {
    const across = mode === 4 && this.attacker === 1 ? -x : x
    if (mode === 4) {
      let left = frames + 1
      this.tasks.push({
        script: false,
        background: true,
        tick: () => {
          this.background.offset = [this.background.offset[0] + across, this.background.offset[1] + y]
          left -= 1
          return left <= 0
        },
      })
      return
    }
    const kind = motionType(mode)
    const from = [...this.background.offset]
    const motion = new Motion(kind, from, kind === 'step' ? [(from[0] ?? 0) + across, (from[1] ?? 0) + y] : [across, y], frames, wait, count)
    this.tasks.push({
      script: false,
      background: true,
      tick: () => {
        const value = motion.tick()
        this.background.offset = [value[0] ?? 0, value[1] ?? 0]
        return motion.done
      },
    })
  }

  private waveBackground(mode: number, amplitude: number, step: number, frames: number): void {
    let left = frames
    this.background.wave = { mode, amplitude, step, phase: 0 }
    this.tasks.push({
      script: false,
      wave: true,
      tick: () => {
        left -= 1
        if (this.background.wave) this.background.wave = { ...this.background.wave, phase: this.background.wave.phase + 1 }
        if (left > 0) return false
        this.background.wave = undefined
        return true
      },
    })
  }

  private animatePalette(file: number, loops: number): void {
    const animation = this.world.paletteAnimation(file)
    if (!animation || animation.palettes.length === 0) return
    let at = 0
    let left = 0
    let passes = Math.max(1, loops)
    const named = (palette: number | undefined): string | undefined => (palette === undefined ? undefined : `${file}-${palette}`)
    this.background.palette = named(animation.palettes[0])
    left = Math.max(0, (animation.durations[0] ?? 1) - 1)
    this.tasks.push({
      script: true,
      paletteAnimation: true,
      tick: () => {
        if (left > 0) {
          left -= 1
          return false
        }
        at += 1
        if (at >= animation.palettes.length) {
          at = 0
          passes -= 1
          if (passes <= 0) return true
        }
        this.background.palette = named(animation.palettes[at])
        left = Math.max(0, (animation.durations[at] ?? 1) - 1)
        return false
      },
    })
  }

  // --- Camera -----------------------------------------------------------------------------------------------------------

  private cameraPreset(type: number, preset: number, frames: number, wait: number, brake: number): void {
    const id = preset === 13 ? 8 : preset
    if ([8, 14, 15, 16, 17].includes(id)) this.cameraReset = true
    else for (const sprite of this.sprites) sprite.depth = this.spriteCameraDepth
    if (id === 20) {
      for (const sprite of this.sprites) sprite.depth = false
      return
    }
    const goal = presetCamera(id, this.attacker, this.defender)
    if (!goal) return
    this.moveCameraTo(type, goal.position, goal.target, frames, wait, brake)
  }

  private cameraFree(type: number, position: Vec, target: Vec, frames: number, wait: number, brake: number): void {
    for (const sprite of this.sprites) sprite.depth = this.spriteCameraDepth
    const by = type === 2
    const now = this.cameraNow()
    this.moveCameraTo(
      by ? 1 : type,
      by ? (now.position.map((value, at) => value + (position[at] ?? 0)) as Vec) : position,
      by ? (now.target.map((value, at) => value + (target[at] ?? 0)) as Vec) : target,
      frames,
      wait,
      brake,
    )
  }

  private moveCameraTo(type: number, position: Vec, target: Vec, frames: number, wait: number, brake: number): void {
    if (type === 0) {
      this.camera = { position: [...position], target: [...target] }
      this.cameraMove = undefined
      return
    }
    const steps = [...this.camera.position, ...this.camera.target].map((value, at) => {
      const goal = [...position, ...target][at] ?? value
      if (goal === value) return 0
      const step = Math.floor(((goal - value) * 4096) / (Math.max(1, frames) * 4096) + 0.5)
      return step === 0 ? Math.sign(goal - value) : step
    })
    this.cameraMove = { position: [...position], target: [...target], step: steps, wait, counter: wait, brake }
  }

  private stepCamera(): void {
    const move = this.cameraMove
    if (move) {
      if (move.counter > 0) move.counter -= 1
      else {
        move.counter = move.wait
        if (move.brake > 0) {
          move.brake -= 1
          if (move.brake === 0) move.step = move.step.map((step) => (step >> 1 === 0 ? step : step >> 1))
        }
        const now = [...this.camera.position, ...this.camera.target]
        const goal = [...move.position, ...move.target]
        const next = now.map((value, at) => {
          const end = goal[at] ?? value
          const step = move.step[at] ?? 0
          const moved = value + step
          return step === 0 || (step > 0 ? moved >= end : moved <= end) ? end : moved
        })
        this.camera = { position: [next[0] ?? 0, next[1] ?? 0, next[2] ?? 0], target: [next[3] ?? 0, next[4] ?? 0, next[5] ?? 0] }
        if (next.every((value, at) => value === goal[at])) this.cameraMove = undefined
      }
    }
    if (this.shake) {
      this.shakeOffset = this.shake.motion.tick()[0] ?? 0
      if (this.shake.motion.done) {
        this.shake = undefined
        this.shakeOffset = 0
      }
    }
  }

  // --- Particles ----------------------------------------------------------------------------------------------------------

  private particleLoad(id: number): boolean {
    if (this.systems.some((each) => each.id === id)) return true
    const resource = this.world.particles(id)
    if (resource && this.systems.length < 16) this.systems.push({ id, system: new ParticleSystem(resource, this.random) })
    // The set's pictures go up in the V-blank after: the script goes on a frame later.
    let checked = false
    this.waiting = () => {
      if (checked) return true
      checked = true
      return true
    }
    return true
  }

  private systemOf(id: number): ParticleSystem | undefined {
    return this.systems.find((each) => each.id === id)?.system
  }

  /** Where an emitter's point is: a side's place in the world, or the one written, and whether it mirrors the emitter's spin. */
  private emitPoint(code: number, at: Vec | undefined, asTarget: boolean): { point: Vec; flip: boolean; side: BwSide | undefined } {
    if (code === EMIT_EXPLICIT) return { point: at ? [...at] : [0, 0, 0], flip: false, side: undefined }
    if (code === 0 || code === 1) return { point: [...SINGLE_POSITIONS[code]], flip: false, side: code }
    if (code === EMIT_ATTACKER || (asTarget && code === EMIT_ATTACKER_MIRRORED)) return { point: [...SINGLE_POSITIONS[this.attacker]], flip: code === EMIT_ATTACKER_MIRRORED, side: this.attacker }
    if (code === EMIT_DEFENDER || (asTarget && code === EMIT_DEFENDER_MIRRORED)) return { point: [...SINGLE_POSITIONS[this.defender]], flip: code === EMIT_DEFENDER_MIRRORED, side: this.defender }
    return { point: [...SINGLE_POSITIONS[this.defender]], flip: false, side: this.defender }
  }

  private addEmitter(
    set: number,
    index: number,
    mode: EmitMode,
    how: { from: number; to: number; fromAt?: Vec; toAt?: Vec; offset: Vec; scales: [number, number, number, number]; motion?: { type: number; frames: number; height: number; turns: number } },
  ): void {
    const system = this.systemOf(set)
    if (!system) return
    if (mode !== 'world') system.ortho = true
    const camera = this.cameraNow()
    system.createEmitter(index, (emitter) => {
      const from = this.emitPoint(how.from, how.fromAt, false)
      const to = this.emitPoint(how.to, how.toAt, true)
      const explicit = how.from === EMIT_EXPLICIT || how.to === EMIT_EXPLICIT
      let start: Vec = [...from.point]
      let end: Vec = [...to.point]
      start[2] += 0x500
      end[2] += 0x500
      let projectedStart: Vec | undefined
      if (mode === 'world') {
        start[1] += how.offset[1]
        end[1] += how.offset[1]
      } else if (mode === 'project' || mode === 'project_mirror') {
        start = onOrthoScreen([start[0] + how.offset[0], start[1] + how.offset[1], start[2] + how.offset[2]], camera)
        end = onOrthoScreen([end[0] + how.offset[0], end[1] + how.offset[1], end[2] + how.offset[2]], camera)
        end[1] += how.offset[1]
      } else {
        projectedStart = onOrthoScreen([start[0] + how.offset[0], start[1] + how.offset[1], start[2] + how.offset[2]], camera)
        start[1] += how.offset[1]
        end[1] += how.offset[1]
      }
      if (how.motion && how.motion.type !== 0) this.moveAlong(emitter, mode, start, end, how.motion, camera)
      const differ = start.some((value, at) => value !== end[at])
      if (!explicit && differ) {
        const toward: Vec = [end[0] - start[0], end[1] - start[1], end[2] - start[2]]
        system.overrides.set(index, { ...system.overrides.get(index), magnetTarget: toward, convergenceTarget: toward })
        const { axis, angle } = aimedAxis(emitter.axis, toward)
        emitter.axis = to.flip || from.flip ? [-axis[0], axis[1], -axis[2]] : axis
        if (emitter.data.spinBehavior) system.overrides.set(index, { ...system.overrides.get(index), spinAxis: angle < 0x2000 || angle > 0x6000 ? 'x' : 'z' })
      }
      const [radiusScale, lifeScale, scaleScale, cameraScale] = how.scales
      const scaled = mode !== 'project_mirror' || from.side === 1
      if (scaled) {
        if (radiusScale !== 0) {
          emitter.radius = fxmulRound(emitter.radius, radiusScale)
          emitter.length = fxmulRound(emitter.length, radiusScale)
        }
        if (lifeScale !== 0) emitter.particleLifeTime = Math.floor(fxmulRound(emitter.particleLifeTime * 4096, lifeScale) / 4096)
        if (scaleScale !== 0) emitter.baseScale = s16(fxmulRound(s16(emitter.baseScale), scaleScale))
        if (cameraScale !== 0) {
          emitter.initVelPositionAmplifier = s16(fxmulRound(s16(emitter.initVelPositionAmplifier), cameraScale))
          emitter.initVelAxisAmplifier = s16(fxmulRound(s16(emitter.initVelAxisAmplifier), cameraScale))
        }
      }
      const base = emitter.data.emitterBasePos
      const at = projectedStart ?? start
      emitter.position = [at[0] + base.x, at[1] + base.y, at[2] + base.z]
    })
  }

  /** An emitter's path from one point to another: straight, an arc, or a wave along the line (`MoveEmitterArc`). */
  private moveAlong(emitter: Emitter, mode: EmitMode, start: Vec, end: Vec, motion: { type: number; frames: number; height: number; turns: number }, camera: BwCamera): void {
    let from = [...start] as Vec
    let to = [...end] as Vec
    const radius = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / 2
    if (motion.type === 4) {
      const was = from
      from = [...to]
      to = [was[0] + to[0], was[1] + to[1], was[2] + to[2]]
    }
    let frames = motion.frames >> 12
    if (frames <= 0) return
    const step = Math.max(1, Math.floor((motion.type === 3 ? 0x6000 : 0x8000) * 4096 / frames))
    const turns = motion.turns === 0 ? 4096 : motion.turns
    const step2 = Math.floor((idiv(0x10000, frames) * turns) / 4096) * 4096
    const height = motion.type === 1 || motion.type === 4 ? 0 : motion.height
    // The path's frame: +x turned onto the direction from start to end.
    const dir = normalize([to[0] - from[0], to[1] - from[1], to[2] - from[2]])
    const rotate = rotationOnto(dir)
    let angle = 0
    let angle2 = 0
    let waitStep = 0
    let waitAccum = 0
    let waitLeft = 0
    const base = emitter.data.emitterBasePos
    emitter.onUpdate = (moving) => {
      if (frames <= 0) return
      if (motion.type === 3 && waitLeft > 0) {
        waitLeft -= 1
        return
      }
      if (motion.type === 3) {
        waitStep += 12
        waitAccum += waitStep
        waitLeft = waitAccum >> 12
      }
      frames -= 1
      angle += step
      angle2 += step2
      const theta = (((angle >> 12) + 0xc000) % 0x10000 + 0x10000) % 0x10000
      const theta2 = (((angle2 >> 12) + 0xc000) % 0x10000 + 0x10000) % 0x10000
      const along = (sinIdx(theta) / 4096) * radius + radius
      let up = (cosIdx(theta) / 4096) * height
      let side = 0
      if (motion.type === 5) up = (cosIdx(theta2) / 4096) * height
      if (motion.type === 6) {
        side = (cosIdx(theta2) / 4096) * height
        up = 0
      }
      const local: Vec = [along, up, side]
      const world: Vec = [0, 1, 2].map((axis) => Math.round(local[0] * (rotate[0][axis] ?? 0) + local[1] * (rotate[1][axis] ?? 0) + local[2] * (rotate[2][axis] ?? 0)) + (from[axis] ?? 0)) as Vec
      const at = mode === 'world' ? world : onOrthoScreen(world, camera)
      moving.position = [at[0] + base.x, at[1] + base.y, at[2] + base.z]
    }
  }

  private orbitEmitter(set: number, index: number, type: number, radiusX: number, radiusZ: number, offsetY: number, frames: number, wait: number, delay: number): void {
    const system = this.systemOf(set)
    if (!system) return
    const centreSide: BwSide | undefined = type <= 1 ? this.attacker : type <= 3 ? this.defender : undefined
    const centre: Vec = centreSide === undefined ? [0, offsetY, 0] : [SINGLE_POSITIONS[centreSide][0], SINGLE_POSITIONS[centreSide][1] + offsetY, SINGLE_POSITIONS[centreSide][2]]
    const reverse = type % 2 === 1
    const step = idiv(0x10000, Math.max(1, frames)) * (reverse ? -1 : 1)
    let angle = centreSide === 1 ? 0x8000 : 0
    let left = frames
    let waitLeft = 0
    let delayLeft = delay
    system.createEmitter(index, (emitter) => {
      const base = emitter.data.emitterBasePos
      emitter.onUpdate = (moving) => {
        if (delayLeft > 0) {
          delayLeft -= 1
          return
        }
        if (waitLeft > 0) {
          waitLeft -= 1
          return
        }
        waitLeft = wait
        angle = (angle + step + 0x10000) % 0x10000
        moving.position = [centre[0] + Math.round((sinIdx(angle) * radiusX) / 4096) + base.x, centre[1] + base.y, centre[2] + Math.round((cosIdx(angle) * radiusZ) / 4096) + base.z]
        left -= 1
        if (left <= 0) {
          left = frames
          delayLeft = delay
        }
      }
    })
  }
}

/** A fade towards a colour by one level (or two) every `wait + 1` frames, its first level in its first frame; true once its last is applied. */
function stepFade(fade: StepFade): boolean {
  if (!fade.started) {
    fade.started = true
    fade.counter = fade.wait
    // The background's engine steps by two, and once more in its first frame.
    if (fade.by === 2) fade.current = approach(fade.current, fade.end, 2)
    return fade.current === fade.end
  }
  if (fade.counter > 0) {
    fade.counter -= 1
    return false
  }
  fade.counter = fade.wait
  fade.current = approach(fade.current, fade.end, fade.by)
  return fade.current === fade.end
}

/** A level moved towards another by so much, never past it. */
const approach = (from: number, to: number, by: number): number => (to > from ? Math.min(to, from + by) : Math.max(to, from - by))

const fxmulRound = (a: number, b: number): number => Math.floor((a * b + 2048) / 4096)
const s16 = (value: number): number => ((((Math.round(value) % 65536) + 65536) % 65536) << 16) >> 16

/** The rows of a rotation turning +x onto `dir` (the games' path frame). */
function rotationOnto(dir: Vec): [Vec, Vec, Vec] {
  const d = dir.map((value) => value / 4096) as Vec
  const c = d[0]
  const axis: Vec = [0, -d[2], d[1]]
  const size = Math.hypot(axis[1], axis[2])
  if (size < 1e-9) return c >= 0 ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : [[-1, 0, 0], [0, -1, 0], [0, 0, 1]]
  const [x, y, z] = [axis[0] / size, axis[1] / size, axis[2] / size]
  const s = Math.sqrt(Math.max(0, 1 - c * c))
  const t = 1 - c
  // Row-vector form: a point p becomes p · M.
  return [
    [t * x * x + c, t * x * y + s * z, t * x * z - s * y],
    [t * x * y - s * z, t * y * y + c, t * y * z + s * x],
    [t * x * z + s * y, t * y * z - s * x, t * z * z + c],
  ]
}
