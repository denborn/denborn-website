/**
 * A fight's top screen (decisions 484 to 486, 499 to 524): the place in Black 2 and White 2's world, seen through the
 * games' camera at 256 × 192, everything drawn in it (decision 519). The two Pokémon as the Battler drew them (sliding in
 * and out, their poses, lunge and blink, a move's animation moving, toning and tinting them, the Substitute doll, MissingNo.)
 * with their shadows; the fan project's pictures of a move and its planes; Black and White's particles, background and the
 * stage's fade; the terrain; the weather; Trick Room. Its code and three.js load when it is first shown, never with the app.
 * It decides nothing: it draws what the fight says.
 */
import { useAnimationFrame } from 'motion/react'
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { SHEET_CELL, SHEET_COLUMNS } from '../animations/animation'
import { type AnimationView, type BattlerAnimated, type BattlerCue, type BattlerPose, type SpriteCopy, placedCells } from '../animations/battler-animated'
import { type BwCamera, DEFAULT_CAMERA } from '../animations/bw/camera'
import { bwBackground, bwParticlePicture, bwParticleResource } from '../animations/bw/files'
import { rgbOf } from '../animations/bw/fixed'
import type { BwBackground, BwFrame } from '../animations/bw/vm'
import type { ScenePoint, SceneSide } from '../animations/place'
import { type PlaneState, planesAt } from '../animations/timeline'
import { loadSpritePoints, spritePointOf } from '../data/sprite-points'
import { MISSING_SPRITE_URL } from '../data/sprites'
import { type Track, follow, gone, lookAt } from '../scene3d/battler-motion'
import { type CameraMove, type ChangeAt, CLOUDS, GIANT, cameraMoveOf, changeAt, cloudsAt, glowAt, motesAt, wideAt } from '../scene3d/dynamax'
import { frameAt } from '../scene3d/gif'
import { type Waiting, startWaiting, waitFrame } from '../scene3d/idle'
import { CIRCLE_RADIUS, GROUNDS, GROUND_TOP, type SceneName } from '../scene3d/layout'
import type { Weather } from '../scene3d/moods'
import type { Flat, Wrap } from '../scene3d/overlay'
import { pictureFrames } from '../scene3d/pictures'
import { COMMAND_ZOOM, type Picture, type Quad, UNMOVED, depthSlack, groundQuad, particleKey, particleQuads, pokemonQuad, shadowQuad, widened } from '../scene3d/projection'
import type { SceneView } from '../scene3d/renderer'
import { DURATION } from './motion'
import { usePrefersReducedMotion } from './reduced-motion'

/** A Pokémon on the scene, as the fight says it stands. */
export interface SceneFighter {
  /** Who it is: another id is another Pokémon, which comes in as this one leaves. */
  id: string
  /** Its battle picture (from behind on the near side), or MissingNo.'s. */
  url: string
  /** MissingNo. seen from behind is drawn the other way round. */
  mirrored?: boolean
  pose: BattlerPose
  cue?: BattlerCue | undefined
  /** What a move's animation or its doll does to it at the frame shown (Black and White's own are read from `bw`). */
  animated?: BattlerAnimated | undefined
  /** The doll standing in its place (Substitute, decision 471), drawn instead of it. */
  doll?: string | undefined
  /** Dynamaxed, or giant by its form (Eternamax): drawn larger, under its clouds, in its glow (decisions 276, 559 and 567). */
  giant?: boolean | undefined
  /** It becomes giant, or stops being, on the step shown, and this was its picture before: its change plays even where it is shown only now. */
  resizedFrom?: string | undefined
}

/** Where each Pokémon stands on the screen, as it stands before a move's animation moves it: what the fan project's pictures are placed by. */
export type SceneGeometry = Partial<Record<SceneSide, { centre: ScenePoint; copy: SpriteCopy | undefined }>>

export interface FightSceneHandle {
  measure: () => SceneGeometry
}

export interface FightSceneProps {
  place: SceneName
  /** The encounter's hour, 0 to 23 (decision 522). */
  hour: number
  weather: Weather
  trickRoom?: boolean
  /** While a command is chosen (the command zoom) or once it is locked (the default camera): the idle camera plays after 15 seconds (decision 499). A round being told when left out. */
  waiting?: 'choosing' | 'locked' | undefined
  /** Frames already waited: the board starts at 900 to show the idle camera at once. */
  waited?: number
  near?: SceneFighter | undefined
  far?: SceneFighter | undefined
  /** Black and White's own animation at the frame shown: its camera, its Pokémon, its particles, its background. */
  bw?: BwFrame | undefined
  /** The fan project's animation at the frame shown. */
  fan?: AnimationView | undefined
  /** The terrain's picture over the field (decision 473). */
  terrain?: string | undefined
  /** Whether a Dynamax's beginning and end are played (Battle Scene on in the Options); else a Pokémon is giant or not at once. */
  changes?: boolean
  /** How many times wider the camera sees while a giant is on the scene (`GIANT.wide`): the board tries others. */
  pullBack?: number
  /** Every other picture the fight may show, put into the scene ahead: a Pokémon coming onto it is drawn at once, never covered while its picture comes. */
  pictures?: readonly string[]
  /** What the scene shows, for those who do not see it. */
  label: string
  /**
   * Told whether everything the scene shows has come (its place, and each Pokémon's picture or MissingNo.), or what has not
   * cannot (a place that cannot come is said where the scene would be, decision 530): a fight covers its screens until then
   * (decision 558).
   */
  onReady?: ((ready: boolean) => void) | undefined
  ref?: Ref<FightSceneHandle>
}

const FPS = 60
const CATCH_UP = 120
/** A scene drawn without a graphics chip is drawn at most this often, in milliseconds, so that the page stays quick. */
const SOFTWARE_FRAME = 100
/** Essentials' screen is twice the scene: a square of a sheet is 96 DS pixels. */
const TO_SCENE = 0.5
/** How deep Essentials draws each side's Pokémon (place.ts): the near one over the far one. */
const DEPTH: Readonly<Record<SceneSide, number>> = { near: 50, far: 45 }
const SIDES: readonly SceneSide[] = ['near', 'far']
const WHITE = 'white'
const BACKGROUND = 'bw-background'
const GLOW = 'dynamax-glow'
/** The pinks of a giant's light (decision 276, chosen by eye on Sword and Shield's pictures): a mote before it, one behind it. */
const MOTE_BEFORE = [255, 156, 203, 255] as const
const MOTE_BEHIND = [248, 48, 140, 255] as const
/** How far a Pokémon is drawn towards that pink at the height of its Dynamax's change. */
const PINK_MOST = 0.7
const CANVAS: Partial<CSSStyleDeclaration> = { display: 'block', width: '100%', height: '100%', imageRendering: 'pixelated' }
const ease = (t: number): number => t * t * (3 - 2 * t)

/** A loaded battle picture: its frames' delays, its size and the point it is held by. */
interface Loaded {
  delays: { delay: number }[]
  width: number
  height: number
  origin: { x: number; y: number }
}

/** A quad over the whole screen, on the flat layer. */
function screenQuad(texture: string, alpha: number, uv: readonly [number, number, number, number] = [0, 0, 1, 1], dy = 0): Quad {
  const [u0, v0, u1, v1] = uv
  const top = 1 - (dy / 192) * 2
  return { texture, corners: [[-1, top, 0], [1, top, 0], [1, top - 2, 0], [-1, top - 2, 0]], uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], color: [1, 1, 1], alpha, world: false }
}

/** A picture drawn about its middle, in DS pixels: grown, turned (degrees counter-clockwise) and mirrored. */
function cellQuad(texture: string, x: number, y: number, width: number, height: number, scaleX: number, scaleY: number, angle: number, mirror: boolean, uv: readonly [number, number, number, number], alpha: number): Quad {
  const turn = (-angle * Math.PI) / 180
  const corner = (lx: number, ly: number): [number, number, number] => {
    const sx = lx * scaleX * (mirror ? -1 : 1)
    const sy = ly * scaleY
    return [(x + sx * Math.cos(turn) - sy * Math.sin(turn)) / 128 - 1, 1 - (y + sx * Math.sin(turn) + sy * Math.cos(turn)) / 96, 0]
  }
  const [u0, v0, u1, v1] = uv
  return {
    texture,
    corners: [corner(-width / 2, -height / 2), corner(width / 2, -height / 2), corner(width / 2, height / 2), corner(-width / 2, height / 2)],
    uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]],
    color: [1, 1, 1],
    alpha,
    world: false,
  }
}

/** The glow on a giant's base: a disc of two pinks, its middle lighter (decision 276), laid on the ground in perspective. */
function glowPicture(): HTMLCanvasElement {
  const glow = Object.assign(document.createElement('canvas'), { width: 32, height: 32 })
  const context = glow.getContext('2d')
  if (!context) return glow
  for (const [scale, colour] of [[1, 'rgba(232, 40, 128, 0.6)'], [0.55, 'rgba(255, 150, 205, 0.85)']] as const) {
    context.fillStyle = colour
    context.beginPath()
    context.arc(16, 16, 16 * scale, 0, 2 * Math.PI)
    context.fill()
  }
  return glow
}

/** A quad's box on the screen, in DS pixels. */
function boxOf(quad: Quad): { x: number; y: number; width: number; height: number } {
  const xs = quad.corners.map(([cx]) => (cx + 1) * 128)
  const ys = quad.corners.map(([, cy]) => (1 - cy) * 96)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

/** Black and White's background as the DS shows it this frame: its scroll wrapped, each line shifted by its wave. */
function drawBackground(canvas: HTMLCanvasElement, shown: BwBackground): boolean {
  const context = canvas.getContext('2d')
  const picture = shown.file === undefined ? undefined : bwBackground(shown.file, shown.palette)
  if (!context || !shown.visible || !picture) return false
  context.clearRect(0, 0, 256, 192)
  const [ox, oy] = shown.offset
  const wrap = (value: number, size: number): number => ((value % size) + size) % size
  const width = picture.naturalWidth
  const height = picture.naturalHeight
  for (let line = 0; line < 192; line++) {
    const wave = shown.wave ? Math.trunc((shown.wave.amplitude / 4096) * Math.sin(((((line + shown.wave.phase) * shown.wave.step) % 360) * Math.PI) / 180)) : 0
    const sx = wrap(ox + (shown.wave?.mode === 0 ? wave : 0), width)
    const sy = wrap(oy + line + (shown.wave?.mode === 1 ? wave : 0), height)
    for (let x = -sx; x < 256; x += width) context.drawImage(picture, 0, sy, width, 1, x, line, width, 1)
  }
  if (shown.fade.evy > 0) {
    const [r, g, b] = rgbOf(shown.fade.color)
    context.fillStyle = `rgb(${String(r)} ${String(g)} ${String(b)} / ${String(shown.fade.evy / 16)})`
    context.fillRect(0, 0, 256, 192)
  }
  return true
}

/**
 * Starts loading what a fight's scene shows before the scene is drawn: its place's models and textures, and the pictures of its
 * Pokémon (decision 526). A fight calls it as it starts, while its entry plays. What fails is said by the scene that needs it: a
 * picture that cannot come is MissingNo. there.
 */
export function prepareFightScene(place: SceneName, pictures: readonly (string | undefined)[]): void {
  import('../scene3d/renderer')
    .then(({ prepareScene }) => prepareScene(place))
    .catch(() => undefined)
  for (const url of pictures) if (url) pictureFrames(url).catch(() => undefined)
}

export function FightScene({ place, hour, weather, trickRoom = false, waiting, waited = 0, near, far, bw, fan, terrain, changes = true, pullBack = GIANT.wide, pictures = [], label, onReady, ref }: FightSceneProps) {
  const reduced = usePrefersReducedMotion()
  const holder = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement | undefined>(undefined)
  const [view, setView] = useState<SceneView | undefined>(undefined)
  const [failed, setFailed] = useState<string | undefined>(undefined)
  /** The scene is built and each Pokémon it shows has its picture: what a fight waits for after its entry (decision 526). */
  const [whole, setWhole] = useState(false)
  const ready = whole || failed !== undefined
  // The fight hears when everything has come, and when it no longer has (another place, another Pokémon's picture).
  useEffect(() => onReady?.(ready), [ready, onReady])
  const loaded = useRef(new Map<string, Loaded | 'loading'>())
  const images = useRef(new Set<string>())
  const tracks = useRef<Record<SceneSide, { track: Track; fighter: SceneFighter }[]>>({ near: [], far: [] })
  const idle = useRef<{ key: string; state: Waiting; frame: number; start: number } | undefined>(undefined)
  const negative = useRef<{ amount: number; time: number | undefined }>({ amount: 0, time: undefined })
  const field = useRef<{ terrain: string | undefined; since: number }>({ terrain: undefined, since: 0 })
  /** Whether each Pokémon is giant, and since when: it grows or shrinks as it changes, with the picture drawn before (`before`) until the pink covers it; `last`, the picture drawn last. */
  const giants = useRef(new Map<string, { giant: boolean; since: number; before: string; last: string }>())
  /** How many times wider the camera sees: pulled back while a giant is on the scene, moving as the giant changes. */
  const pulled = useRef<{ from: number; to: number; since: number; move: CameraMove } | undefined>(undefined)
  const geometry = useRef<SceneGeometry>({})
  const background = useRef<HTMLCanvasElement | undefined>(undefined)
  const drawn = useRef(-Infinity)
  useImperativeHandle(ref, () => ({ measure: () => geometry.current }), [])
  // The Pokémon's pictures are fetched as soon as they are known, alongside the scene, not once it is built.
  const nearPicture = near && (near.doll ?? near.url)
  const farPicture = far && (far.doll ?? far.url)
  useEffect(() => {
    for (const url of [nearPicture, farPicture]) if (url) pictureFrames(url).catch(() => undefined)
  }, [nearPicture, farPicture])
  // What the scene shows, for those who do not see it, on whichever canvas draws it now.
  useEffect(() => {
    canvas.current?.setAttribute('aria-label', label)
  })

  useEffect(() => {
    const box = holder.current
    if (!box) return
    // A canvas of its own for each scene: a canvas has one WebGL context, and a scene let go gives its context back. React
    // may start a scene and let it go at once (as it does twice in development): it must not take the next one's context.
    const element = document.createElement('canvas')
    element.width = 256
    element.height = 192
    Object.assign(element.style, CANVAS)
    element.setAttribute('role', 'img')
    // Named from its first moment: an image with no name is a fault for a screen reader.
    element.setAttribute('aria-label', label)
    box.append(element)
    canvas.current = element
    let alive = true
    let made: SceneView | undefined
    setFailed(undefined)
    import('../scene3d/renderer')
      .then(({ createScene }) => createScene(element, { scene: place, weather, still: reduced, hour }))
      .then((created) => {
        made = created
        if (!alive) {
          created.dispose()
          return
        }
        created.size(256, 192)
        const white = document.createElement('canvas')
        white.width = 1
        white.height = 1
        const context = white.getContext('2d')
        if (context) {
          context.fillStyle = '#fff'
          context.fillRect(0, 0, 1, 1)
        }
        created.texture(WHITE, white)
        created.texture(GLOW, glowPicture(), { s: 'clamp', t: 'clamp' })
        loaded.current = new Map()
        images.current = new Set()
        setView(created)
      })
      .catch((error: unknown) => {
        if (alive) setFailed(error instanceof Error ? error.message : String(error))
      })
    return () => {
      alive = false
      made?.dispose()
      element.remove()
      if (canvas.current === element) canvas.current = undefined
      setView(undefined)
    }
    // The weather is changed in place; a new place, hour or wish for motion builds the scene anew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, hour, reduced])

  /** A battle picture, its frames put into the scene; undefined until it is. */
  const pictureOf = (url: string): Loaded | undefined => {
    const known = loaded.current.get(url)
    if (known === 'loading' || !view) return undefined
    if (known) return known
    loaded.current.set(url, 'loading')
    // A picture that cannot be had is drawn as MissingNo. (decisions 181 and 185), under its own name.
    const frames = pictureFrames(url).catch(() => pictureFrames(MISSING_SPRITE_URL))
    Promise.all([frames, loadSpritePoints()])
      .then(([got, points]) => {
        got.frames.forEach((each, i) => view.texture(`${url}:${String(i)}`, each.image))
        // A doll and MissingNo. stand on the middle of their picture's bottom; a sprite by its pinned point.
        const origin = spritePointOf(points, url, got) ?? { x: got.width / 2, y: got.height }
        loaded.current.set(url, { delays: got.frames.map(({ delay }) => ({ delay })), width: got.width, height: got.height, origin })
      })
      .catch((error: unknown) => setFailed(error instanceof Error ? error.message : String(error)))
    return undefined
  }
  /** A still picture (a sheet, a terrain), put into the scene once; false until it is. */
  const image = (url: string, wrap: Wrap = { s: 'repeat', t: 'repeat' }): boolean => {
    if (!view) return false
    if (view.has(url)) return true
    if (images.current.has(url)) return false
    images.current.add(url)
    const picture = new Image()
    picture.onload = () => view.texture(url, picture, wrap)
    picture.src = url
    return false
  }

  useAnimationFrame((time) => {
    if (!view) {
      if (whole) setWhole(false)
      return
    }
    if (view.software) {
      if (time - drawn.current < SOFTWARE_FRAME) return
      drawn.current = time
    }
    view.weather(weather)
    for (const url of pictures) pictureOf(url)
    const flip = negative.current
    const seconds = flip.time === undefined ? 0 : (time - flip.time) / 1000
    flip.time = time
    flip.amount = reduced ? Number(trickRoom) : Math.min(1, Math.max(0, flip.amount + Math.sign(Number(trickRoom) - flip.amount) * (seconds / 1)))
    view.trickRoom(ease(flip.amount))

    // The camera: a move's, else the idle camera while the fight waits (decision 499), else at rest.
    const rest: BwCamera = waiting === 'choosing' ? COMMAND_ZOOM : DEFAULT_CAMERA
    let camera = bw?.camera ?? rest
    if (waiting && !bw && !reduced) {
      const key = `${waiting}:${String(waited)}`
      if (idle.current?.key !== key) idle.current = { key, state: { ...startWaiting(rest), waited }, frame: 0, start: time }
      const run = idle.current
      const reached = Math.floor(((time - run.start) * FPS) / 1000)
      run.frame = Math.max(run.frame, reached - CATCH_UP)
      for (; run.frame < reached; run.frame++) run.state = waitFrame(run.state, Math.random)
      camera = run.state.camera
    } else idle.current = undefined

    // Pulled back while a giant is on the scene, to show its size: at once for one there from the first, else as it changes.
    const wanted: Record<SceneSide, SceneFighter | undefined> = { near, far }
    const giantShown = SIDES.some((side) => wanted[side]?.giant)
    const wideWanted = giantShown ? pullBack : 1
    const widthOf = (run: NonNullable<typeof pulled.current>): number => wideAt(run.from, run.to, (time - run.since) / 1000, run.move, reduced)
    if (pulled.current?.to !== wideWanted) {
      // One that changes on the scene moves it as it changes; one that comes giant onto it, or leaves it, plainly.
      const changing = SIDES.some((side) => {
        const shown = wanted[side]
        const known = shown && giants.current.get(shown.id)
        return shown !== undefined && known !== undefined && known.giant !== Boolean(shown.giant)
      })
      const move = !changes ? { delay: 0, length: 0 } : cameraMoveOf(changing ? (giantShown ? 'grows' : 'shrinks') : 'none')
      pulled.current = { from: pulled.current ? widthOf(pulled.current) : wideWanted, to: wideWanted, since: pulled.current ? time : -Infinity, move }
    }
    const wide = widthOf(pulled.current)

    const shadows: Quad[] = []
    const back: Flat[] = []
    const flat: Flat[] = []
    const front: Flat[] = []
    const measured: SceneGeometry = {}

    // The terrain rises from below as it comes (decision 473), at once with less motion.
    if (terrain !== field.current.terrain) field.current = { terrain, since: time }
    if (terrain && image(terrain, { s: 'clamp', t: 'clamp' })) {
      const t = reduced ? 1 : Math.min(1, (time - field.current.since) / (DURATION.slow * 1000))
      back.push({ quad: screenQuad(terrain, 0.5, [0, 0, 1, 1], 192 * (1 - ease(t))), depth: 0 })
    }
    // Black and White's stage: hidden, its background, its fade (move_effect: the BG 3 behind both Pokémon).
    if (bw && (bw.stage.hidden || bw.stage.fieldHidden)) back.push({ quad: screenQuad(WHITE, 1), depth: 0, flash: [0, 0, 0, 255] })
    if (bw?.background.visible) {
      background.current ??= Object.assign(document.createElement('canvas'), { width: 256, height: 192 })
      if (drawBackground(background.current, bw.background)) {
        view.texture(BACKGROUND, background.current, { s: 'clamp', t: 'clamp' })
        back.push({ quad: screenQuad(BACKGROUND, 1), depth: 0 })
      }
    }
    if (bw && !bw.stage.hidden && !bw.stage.fieldHidden && bw.stage.fade.evy > 0) back.push({ quad: screenQuad(WHITE, bw.stage.fade.evy / 16), depth: 0, flash: [...rgbOf(bw.stage.fade.color), 255] })

    // The two Pokémon, each with the one leaving its place.
    for (const side of SIDES) {
      const fighter = wanted[side]
      const list = tracks.current[side]
      const current = list.at(-1)
      if (fighter && current?.track.key === fighter.id && current.track.left === undefined) {
        current.track = follow(current.track, fighter.id, side, fighter.pose, fighter.cue, time)
        current.fighter = fighter
      } else {
        if (current && current.track.left === undefined) current.track = { ...current.track, left: time }
        if (fighter) list.push({ track: follow(undefined, fighter.id, side, fighter.pose, fighter.cue, time), fighter })
      }
      tracks.current[side] = list.filter(({ track }) => !gone(track, time, reduced))
      const index = side === 'near' ? 0 : 1
      const sprite = bw?.sprites[index]
      for (const { track, fighter: shown } of tracks.current[side]) {
        const giant = Boolean(shown.giant)
        const own = shown.doll ?? shown.url
        const known = giants.current.get(shown.id)
        // A Pokémon first seen giant is so at once; one that grows or comes back to its size does so before the eyes.
        if (!known && shown.resizedFrom !== undefined) giants.current.set(shown.id, { giant, since: time, before: shown.resizedFrom, last: shown.resizedFrom })
        else if (!known || known.giant !== giant) giants.current.set(shown.id, { giant, since: known ? time : -Infinity, before: known?.last ?? own, last: own })
        const state = giants.current.get(shown.id)
        const change = changeAt(giant, (time - (state?.since ?? -Infinity)) / 1000, reduced || !changes)
        // A Gigantamax picture comes, or goes, under the pink at its height: it is made ready meanwhile.
        const url = change.before && state ? state.before : own
        if (state) state.last = url
        if (url !== own) pictureOf(own)
        const picture = pictureOf(url)
        if (!picture) continue
        // A Pokémon not standing, or under less motion, keeps the frame it was on.
        const frozen = reduced || shown.pose !== 'standing'
        const frame = frameAt(picture.delays, frozen ? Math.max(0, track.posed) : time)
        const drawn: Picture = { key: `${url}:${String(frame)}`, width: picture.width, height: picture.height, origin: picture.origin }
        const look = lookAt(track, time, reduced)
        const animated = bw ? undefined : shown.animated
        const leaving = track.left !== undefined
        const move = {
          ...UNMOVED,
          dx: look.dx + (animated?.x ?? 0),
          dy: look.dy + (animated?.y ?? 0),
          scaleX: animated?.scaleX ?? 1,
          scaleY: animated?.scaleY ?? 1,
          angle: animated?.angle ?? 0,
          mirror: (animated?.mirror ?? false) !== (shown.mirrored ?? false),
          aboutFeet: animated?.aboutFeet ?? false,
        }
        const seen = look.opacity * (animated ? (animated.hidden ? 0 : animated.opacity) : 1)
        const grow = change.size
        const quad = pokemonQuad(index, drawn, camera, leaving ? undefined : sprite, move, grow)
        const pink = change.pink > 0 ? ([MOTE_BEHIND[0], MOTE_BEHIND[1], MOTE_BEHIND[2], Math.round(change.pink * PINK_MOST * 255)] as const) : undefined
        const flash = animated?.color ?? pink ?? (sprite && !leaving && sprite.fade.evy > 0 ? ([...rgbOf(sprite.fade.color), Math.round((sprite.fade.evy / 16) * 255)] as const) : undefined)
        flat.push({ quad: { ...quad, alpha: quad.alpha * seen }, depth: DEPTH[side], tone: animated?.tone, flash, grey: look.grey, bright: look.bright, solid: true })
        if (!leaving && sprite?.shadow !== false) {
          const shadow = shadowQuad(index, drawn, camera, sprite, grow)
          shadows.push({ ...shadow, alpha: shadow.alpha * look.opacity })
        }
        if (!leaving) {
          // Where it stands before a move's animation moves it: the fan project's pictures are placed by this.
          const box = boxOf(pokemonQuad(index, drawn, camera, undefined, { ...UNMOVED, dx: look.dx, dy: look.dy, mirror: shown.mirrored ?? false }, grow))
          measured[side] = { centre: { x: box.x + box.width / 2, y: box.y + box.height / 2 }, copy: { url: drawn.key, width: box.width, height: box.height } }
        }
        if (!leaving && (giant || change.glow > 0) && shown.pose === 'standing' && seen > 0) {
          // Its glow lies on its battle base, on its top, centred on it and as wide.
          const ground = GROUNDS[index]
          const radius = CIRCLE_RADIUS * GIANT.glow.reach * glowAt(time / 1000, reduced) * change.glow
          const glow = ground && radius > 0 ? groundQuad(GLOW, [ground[0], GROUND_TOP + GIANT.glow.lift, ground[2]], radius, camera) : undefined
          if (glow) flat.push({ quad: glow, depth: DEPTH[side] - 0.6, slack: depthSlack(glow) })
          flat.push(...giantLight(quad, drawn, DEPTH[side], time / 1000, reduced, image(CLOUDS.url, { s: 'clamp', t: 'clamp' }), giant, change))
        }
      }
    }
    geometry.current = measured
    const here = SIDES.every((side) => {
      const shown = wanted[side]
      // The picture drawn now: the one it had, while its change keeps it.
      const got = shown && loaded.current.get(giants.current.get(shown.id)?.last ?? shown.doll ?? shown.url)
      return !shown || (got !== undefined && got !== 'loading')
    })
    if (here !== whole) setWhole(here)

    // The fan project's pictures of the frame and its planes.
    if (fan) {
      const sheet = fan.data.sheet === null ? undefined : fan.sheets[fan.data.sheet]
      for (const cell of placedCells(fan)) {
        const copy = cell.pattern === -1 ? fan.copies.user : cell.pattern === -2 ? fan.copies.target : undefined
        if (cell.pattern < 0 && !copy) continue
        if (cell.pattern >= 0 && (!sheet || !image(sheet.url))) continue
        const size = copy ?? { width: SHEET_CELL * TO_SCENE, height: SHEET_CELL * TO_SCENE }
        const uv: [number, number, number, number] =
          copy || !sheet
            ? [0, 0, 1, 1]
            : [((cell.pattern % SHEET_COLUMNS) * SHEET_CELL) / sheet.width, (Math.floor(cell.pattern / SHEET_COLUMNS) * SHEET_CELL) / sheet.height, ((cell.pattern % SHEET_COLUMNS) * SHEET_CELL + SHEET_CELL) / sheet.width, (Math.floor(cell.pattern / SHEET_COLUMNS) * SHEET_CELL + SHEET_CELL) / sheet.height]
        const texture = copy ? copy.url : (sheet?.url ?? WHITE)
        flat.push({ quad: cellQuad(texture, cell.x, cell.y, size.width, size.height, cell.scaleX, cell.scaleY, cell.angle, cell.mirror, uv, cell.opacity), depth: cell.depth, blend: cell.blend, tone: cell.tone, flash: cell.color })
      }
      const planes = planesAt(fan.data, fan.frame)
      const plane = (state: PlaneState): Flat | undefined => {
        const picture = state.picture === null ? undefined : fan.sheets[state.picture]
        if (picture && state.pictureOpacity > 0 && image(picture.url)) {
          const u0 = state.x / picture.width
          const v0 = state.y / picture.height
          const tint = state.pictureColor
          return { quad: screenQuad(picture.url, state.pictureOpacity / 255, [u0, v0, u0 + 256 / TO_SCENE / picture.width, v0 + 192 / TO_SCENE / picture.height]), depth: 0, flash: tint[3] > 0 ? tint : undefined }
        }
        if (state.picture === null && state.colorOpacity > 0) {
          const [r, g, b, a] = state.color
          return { quad: screenQuad(WHITE, state.colorOpacity / 255), depth: 0, flash: [(r * a) / 255, (g * a) / 255, (b * a) / 255, 255] }
        }
        return undefined
      }
      const behind = plane(planes.back)
      const over = plane(planes.front)
      if (behind) back.push(behind)
      if (over) front.push(over)
    }

    // Black and White's particles, each set's textures cut out once.
    const particles = particleQuads(bw)
    for (const quad of bw?.quads ?? []) {
      const key = particleKey(quad.set, quad.texture)
      if (view.has(key)) continue
      const cut = particleTexture(quad.set, quad.texture)
      if (cut) view.texture(key, cut.canvas, cut.wrap)
    }
    // What stands in the world is seen as the world is, through the camera pulled back; what covers the screen is not.
    const seenWide = (quad: Quad): Quad => widened(quad, wide)
    view.draw(camera, { shadows: shadows.map(seenWide), back, flat: flat.map((item) => ({ ...item, quad: seenWide(item.quad) })), particles: particles.map(seenWide), front }, time / 1000, wide)
  })

  return (
    <>
      <div ref={holder} className="dn-fight-scene" data-whole={whole ? '' : undefined} />
      {failed && <p className="dn-fight-scene__failed">{failed}</p>}
    </>
  )
}

/**
 * What a giant stands under, as drawn round its quad (decision 276): the motes climbing from its feet, then its clouds,
 * those on the far half of their turn behind it, the others before it, each lit as lightning strikes. While it changes
 * (`change`), the clouds as high as the change has them; the motes only while it is giant. Its glow is on its base.
 */
function giantLight(quad: Quad, picture: Picture, depth: number, seconds: number, still: boolean, cloudsHere: boolean, giant: boolean, change: ChangeAt): Flat[] {
  const [topLeft, topRight, , bottomLeft] = quad.corners.map(([cx, cy]) => [(cx + 1) * 128, (1 - cy) * 96] as const)
  if (!topLeft || !topRight || !bottomLeft) return []
  // One pixel of its picture, in DS pixels, and the point it stands by: its feet.
  const pixel = Math.abs(topRight[0] - topLeft[0]) / picture.width
  const feet = { x: topLeft[0] + picture.origin.x * pixel * Math.sign(topRight[0] - topLeft[0]), y: topLeft[1] + ((bottomLeft[1] - topLeft[1]) * picture.origin.y) / picture.height }
  const middle = (topLeft[0] + topRight[0]) / 2
  const lights: Flat[] = []
  for (const mote of giant ? motesAt(seconds, picture.width, picture.height, still) : []) {
    lights.push({ quad: cellQuad(WHITE, feet.x + mote.x * pixel, feet.y + mote.y * pixel, mote.wide * pixel, mote.tall * pixel, 1, 1, 0, false, [0, 0, 1, 1], 1), depth: depth + (mote.before ? 0.4 : -0.4), flash: mote.before ? MOTE_BEFORE : MOTE_BEHIND })
  }
  const [cellU, cellV] = [1 / CLOUDS.frames, 1 / (2 * CLOUDS.clouds)]
  const above = change.cloudsAbove
  if (!cloudsHere || above === undefined) return lights
  for (const cloud of cloudsAt(seconds, picture.width, still)) {
    const at = { x: middle + cloud.x * pixel, y: topLeft[1] + (cloud.y - above) * pixel }
    const rows = cloud.lit ? [cloud.cloud, CLOUDS.clouds + cloud.cloud] : [cloud.cloud]
    for (const row of rows) {
      const uv = [cloud.frame * cellU, row * cellV, (cloud.frame + 1) * cellU, (row + 1) * cellV] as const
      lights.push({ quad: cellQuad(CLOUDS.url, at.x, at.y, CLOUDS.width * pixel, CLOUDS.height * pixel, 1, 1, 0, false, uv, 1), depth: depth + (cloud.behind ? -0.5 : 0.5) })
    }
  }
  return lights
}

/** A particle's texture cut from its set's picture, and how it repeats. */
function particleTexture(set: number, index: number): { canvas: HTMLCanvasElement; wrap: Wrap } | undefined {
  const picture = bwParticlePicture(set)
  const rect = bwParticleResource(set)?.textures[index]
  if (!picture || !rect) return undefined
  const canvas = document.createElement('canvas')
  canvas.width = rect.width
  canvas.height = rect.height
  canvas.getContext('2d')?.drawImage(picture, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height)
  const wrap = (axis: 's' | 't'): Wrap['s'] => (rect.repeat.includes(axis) ? (rect.flip.includes(axis) ? 'mirror' : 'repeat') : 'clamp')
  return { canvas, wrap: { s: wrap('s'), t: wrap('t') } }
}
