import { animate } from 'motion/mini'
import { AnimatePresence, PresenceContext, usePresence } from 'motion/react'
import { type CSSProperties, type ReactNode, type RefObject, createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { type ScenePlacement, TITLE_DEN, TITLE_PLAIN } from '../data/sprites'
import { DS_WIDTH, useScreenMetrics } from './Screen'
import { DenVortex } from './den-vortex'
import { SHOW } from './evolution-fx'
import { type Evolution, useEvolutionShow } from './evolution-show'
import { DURATION } from './motion'
import { drawOwnPixels } from './own-pixels'
import { usePrefersReducedMotion } from './reduced-motion'
import { type SceneArea, fitScene } from './scene-fit'
import type { Sky } from './sky'
import { type BoltPoint, RAGE, STORM, boltOnto, boltPath, nextStrike } from './storm'
import { type TitlePhase, nextPhase, phaseLength, reached } from './title-intro'
import { type Transfer, TransferFigure } from './transfer'
import { type CastMember, Ghosts, Wanderers } from './wanderers'

/**
 * The den's light: its own pink, the blue of the import screen (decision 334), the red of a session being joined
 * (decision 357), or raging, over the campaigns (decision 572).
 */
export type DenLight = 'den' | 'transfer' | 'call' | 'rage'

/** The jolt of the ground when a bolt falls on the raging den: a pixel of the scene down, one up, and back, in this many milliseconds. */
const JOLT = 120

/** How far to either side of the light a second shaft of it stands while the den rages, in pixels of the scene: its light is that much wider. */
const WIDER = 12

/** What falls on the plain: the storm's rain, or nothing (a session's waiting room, decision 358). */
export type DenWeather = 'rain' | 'clear'

/** What a piece a page puts on the scene goes by: one pixel of the scene in CSS pixels, the part of the scene the screen shows, and whether nothing moves. */
export interface TitleWorld {
  pixel: number
  visible: SceneArea
  still: boolean
}

const TitleWorldContext = createContext<TitleWorld | undefined>(undefined)

/** The scene a piece is put on (`ground`, `cover`); nothing outside one. */
export function useTitleWorld(): TitleWorld | undefined {
  return useContext(TitleWorldContext)
}

export interface TitleSceneProps {
  /** Plays the intro from the den in daylight. Without it, the storm is already there. */
  intro: boolean
  /** Nothing moves: no intro, the rain hangs, no lightning (reduced motion, or the Options' switch). */
  still: boolean
  /** Called once, when the intro reaches the storm. */
  onStorm?: () => void
  /** Holds the scene at one step of the intro, for the board to show each. */
  at?: TitlePhase
  /** The storm's bolts and flashes. Without them it is rain alone: the den behind another page (decision 217). */
  lightning?: boolean
  /** A bolt strikes: told at each flash, for its thunder to be heard (decision 459). */
  onStrike?: (() => void) | undefined
  /** The characters on the plain (decision 225): the living walk round the den, the dead rise in its light. */
  cast?: readonly CastMember[]
  /**
   * The den's light. Turned blue (the import screen, decision 334), it changes
   * in a few steps of colour, those on the plain stop and face the den a
   * moment (decision 337), and no ghost rises in it.
   */
  light?: DenLight
  /** A character the blue light carries in, or into the den (decision 338). */
  transfer?: Transfer | undefined
  /** It has come down onto the den. */
  onLanded?: (() => void) | undefined
  /** It has sunk into the den. */
  onSwallowed?: (() => void) | undefined
  /** Rain, as the storm has it, or none: a session's waiting room is dry (decision 358). */
  weather?: DenWeather
  /**
   * The light of the hour over the plain (decision 358): a veil, more or less
   * of it, or none by day. Left out, it is the storm's own night.
   */
  sky?: Sky | undefined
  /** How many walk on the plain at once: five unless said (decision 227); a session's whole party (decision 360). */
  stage?: number | undefined
  /**
   * One of those on the plain evolves (decisions 366 and 375): everyone
   * stops, the den's light goes out, the one evolving jumps into the den and
   * up over it, the sky darkens as it changes, and it jumps back.
   */
  evolution?: Evolution | undefined
  /** It has changed form; or it could not be played (nothing moves, or the one evolving is not on the plain), and this is said at once. */
  onEvolved?: (() => void) | undefined
  /**
   * What a page lays on the ground round the den, under everyone and under
   * the rocks: the halos of a session being joined (decision 357). Keyed, it
   * comes and goes by itself (`usePresence`).
   */
  ground?: ReactNode
  /**
   * What covers the whole scene: the burst of a session being reached
   * (decision 358). While it is given, and for the draw after, what changes
   * under it changes at once: the cover hides it.
   */
  cover?: ReactNode
  /** The title, set a little above the middle of the screen. */
  children?: ReactNode
}

/** Nobody on the plain: the same list at every draw, so that nothing is taken for a change. */
const NOBODY: readonly CastMember[] = []

/** The intro does not wait longer than this for the plain: if it is late, the scene's own sky shows meanwhile. */
const PLAIN_WAIT = 800

/** One lightning strike: its bolt, and a number that is new for each, so that its flash plays again. */
interface Strike {
  id: number
  bolt: BoltPoint[]
}

/**
 * The title screen (decisions 202 to 207, and 210 for the den): the den in
 * Showdown's meadow, on the meadow's own pixels, filling the top screen, in
 * layers from the back to the front. With `intro`, the den first stands in
 * daylight; its light rises out of the pit, its top fading in squares, and
 * turns the rocks and the ground pink; a red bolt falls down the light as the
 * plain turns dark; the name appears; then rain falls and red lightning
 * strikes at uneven gaps, now on the den, now in the sky. Everything but the
 * name is decoration, hidden from assistive technology.
 *
 * With a `cast`, its characters are on the plain (decision 225): each stands
 * among the layers by the row its feet are on, behind the rocks at the back,
 * between them and the light, or in front of the rocks in front.
 *
 * The name comes and goes with the page as it appears in the intro, by fading
 * (decision 238): the scene stays, from the home to a page that shows the den
 * without it and back.
 *
 * On the import screen its light is blue (decision 334), and it carries the
 * character being brought in down to the den, or into it (decision 338).
 *
 * While a session is joined its light is red (decision 357); once the session
 * is reached the rain stops and the plain is lit as the hour of the device
 * says (decision 358). What a page adds for that (halos on the ground, a
 * burst over everything) it gives as `ground` and `cover`: the scene only
 * says where they go.
 *
 * When one of those on the plain evolves (decision 375), the den's light goes
 * out and the sky darkens for as long as `evolution-fx.ts` says, and the
 * light comes back once the one evolving has jumped off the den.
 */
export function TitleScene(props: TitleSceneProps) {
  const { intro, still, onStorm, onStrike, at, lightning = true, cast = NOBODY, light: colour = 'den', transfer, onLanded, onSwallowed, children } = props
  const { weather = 'rain', sky, stage, evolution, onEvolved, ground, cover } = props
  // The den raging (decisions 572 and 587): bolts fall on it whatever the page says of the title's own storm, and the ground jolts at each.
  const raging = colour === 'rage'
  const worldRef = useRef<HTMLDivElement>(null)
  const reduced = usePrefersReducedMotion()
  const { unit, ratio } = useScreenMetrics()
  const fit = fitScene(TITLE_PLAIN, unit * DS_WIDTH, ratio, TITLE_DEN.middle.x)
  const [ready, setReady] = useState(false)
  const [played, setPlayed] = useState<TitlePhase>('day')
  const [strike, setStrike] = useState<Strike>()
  const playing = intro && !still && at === undefined
  const phase: TitlePhase = at ?? (playing ? played : 'storm')

  // Each time the light turns blue on a scene already there, those on the plain are startled once more. Each time the den turns
  // to its rage on a scene already there (the campaigns opened from the home, decision 572), it is seen to: a bolt falls on it at
  // once, the light on either side of its own rises out of the pit and the strands climb it. A den that comes raging rages whole.
  const [turned, setTurned] = useState({ colour, startled: 0, raged: 0 })
  if (turned.colour !== colour) setTurned({ colour, startled: turned.startled + (colour === 'transfer' ? 1 : 0), raged: turned.raged + (colour === 'rage' ? 1 : 0) })
  const { raged } = turned
  /** The last turn to its rage that had its bolt. */
  const struckFor = useRef(0)

  // The latest callback, so that a new one from the screen above does not restart the step under way.
  const struck = useRef(onStrike)
  useEffect(() => {
    struck.current = onStrike
  })
  const stormed = useRef(onStorm)
  useEffect(() => {
    stormed.current = onStorm
  })

  useEffect(() => {
    if (!playing) return
    if (!ready) {
      const wait = window.setTimeout(() => setReady(true), PLAIN_WAIT)
      return () => window.clearTimeout(wait)
    }
    const length = phaseLength(played)
    if (length === undefined) return
    const timer = window.setTimeout(() => {
      const next = nextPhase(played)
      setPlayed(next)
      if (next === 'storm') stormed.current?.()
    }, length)
    return () => window.clearTimeout(timer)
  }, [playing, ready, played])

  // The lightning: a first strike down the den's light as the plain turns dark, then strikes at uneven gaps for as long
  // as the storm lasts, now on the den, now in the sky.
  const { left, top, right, bottom } = fit.visible
  const pixel = fit.pixel
  useEffect(() => {
    if (still || !(lightning || raging) || (phase !== 'strike' && phase !== 'storm')) return
    const timers = new Set<number>()
    const later = (task: () => void, wait: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer)
        task()
      }, wait)
      timers.add(timer)
    }
    const sky = { left, top, right, bottom }
    const flash = (onDen: boolean) => {
      const bolt = onDen ? boltOnto(Math.random, sky, TITLE_DEN.middle) : boltPath(Math.random, sky, TITLE_DEN.light)
      setStrike((before) => ({ id: (before?.id ?? 0) + 1, bolt }))
      struck.current?.()
      if (raging && worldRef.current) animate(worldRef.current, { transform: [`translateY(${pixel}px)`, `translateY(${-pixel}px)`, 'none'] }, { duration: JOLT / 1000, ease: (progress) => Math.floor(progress * 3) / 3 })
    }
    const loop = () => {
      const next = nextStrike(Math.random, raging ? RAGE : STORM)
      later(() => {
        flash(next.onDen)
        if (next.again !== undefined) later(() => flash(next.onDen), next.again)
        loop()
      }, next.wait)
    }
    if (phase === 'strike') later(() => flash(true), 0)
    else {
      // Turning to its rage, the den is struck at once, then at the rage's own gaps. Marked as it falls, not as it is asked
      // for: an effect started twice asks twice, and one bolt falls.
      if (raging && raged > struckFor.current) {
        later(() => {
          if (raged <= struckFor.current) return
          struckFor.current = raged
          flash(true)
        }, 0)
      }
      loop()
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [phase, still, lightning, raging, raged, pixel, left, top, right, bottom])

  const place = (art: ScenePlacement): CSSProperties => ({
    left: art.x * pixel,
    top: art.y * pixel,
    width: art.width * pixel,
    height: art.height * pixel,
  })
  const picture = (art: ScenePlacement): CSSProperties => ({ ...place(art), backgroundImage: `url(${art.url})` })
  const mask = (art: ScenePlacement): CSSProperties => ({ ...place(art), maskImage: `url(${art.url})`, WebkitMaskImage: `url(${art.url})` })
  const { light } = TITLE_DEN
  // The light hangs from the top row the screen shows, so that its fade in squares is whole on every phone, and runs down to
  // its foot behind the rocks. It rises from there, one row of the scene at a time.
  const lightRows = light.foot - top
  const shaftStyle = {
    left: light.x * pixel,
    top: top * pixel,
    width: light.width * pixel,
    height: lightRows * pixel,
    '--dn-title-light-rows': lightRows,
    '--dn-title-rise-run': `${lightRows * pixel}px`,
  } as CSSProperties
  const lightStyle = {
    backgroundImage: `url(${light.url})`,
    backgroundSize: `${light.width * light.frames * pixel}px ${light.height * pixel}px`,
    '--dn-title-light-run': `${-light.width * light.frames * pixel}px`,
  } as CSSProperties
  // Where the layers stand for whoever walks among them, as rows of the scene: the rocks at the back on the row of the den's
  // middle, the light and the rocks in front on the row those stand on, the near rain over everything.
  const worldStyle = {
    left: fit.left,
    top: fit.top,
    width: TITLE_PLAIN.width * pixel,
    height: TITLE_PLAIN.height * pixel,
    '--dn-title-px': `${pixel}px`,
    '--dn-title-far': TITLE_DEN.middle.y,
    '--dn-title-near': TITLE_DEN.frontFoot,
    '--dn-title-over': TITLE_PLAIN.height + 1,
  } as CSSProperties
  const walking = cast.filter((member) => !member.dead)
  const dead = cast.filter((member) => member.dead)
  // An evolution is played when something moves and the one evolving walks on the plain (decision 375).
  const show = useEvolutionShow(evolution, !still && walking.some((member) => member.id === evolution?.id), onEvolved)
  // Covered now, or at the last draw: what the page changes as it takes the cover away is changed before the cover recedes.
  const covered = cover !== undefined && cover !== null && cover !== false
  const [wasCovered, setWasCovered] = useState(covered)
  if (covered && !wasCovered) setWasCovered(true)
  useEffect(() => {
    if (covered || !wasCovered) return
    // Once what was changed under the cover has been painted.
    const painted = requestAnimationFrame(() => setWasCovered(false))
    return () => cancelAnimationFrame(painted)
  }, [covered, wasCovered])
  // The hour's light: the storm's own night unless a sky is given, which may have no veil at all.
  const veiled = sky === undefined || sky.veil !== undefined
  const steps: string[] = [
    reached(phase, 'rising') ? 'is-lit' : '',
    reached(phase, 'strike') && veiled ? 'is-dark' : '',
    reached(phase, 'named') ? 'is-named' : '',
    phase === 'storm' && weather === 'rain' ? 'is-storm' : '',
    colour === 'transfer' ? 'is-transfer' : '',
    colour === 'call' ? 'is-call' : '',
    raging ? 'is-rage' : '',
    show.scene.lightOut ? 'is-hushed' : '',
    show.scene.eclipsed ? 'is-eclipsed' : '',
    sky?.veil ? `dn-title-scene--${sky.veil}` : '',
    covered || wasCovered ? 'dn-title-scene--covered' : '',
    still ? 'dn-title-scene--still' : '',
  ]
  // The light goes out in the time everyone on the plain takes to stop for an evolution: one length, the evolution's own.
  const sceneStyle = { '--dn-title-hush': `${SHOW.stun}ms`, ...(sky?.veil ? { '--dn-title-veil-strength': sky.strength } : {}) } as CSSProperties
  const world: TitleWorld = { pixel, visible: fit.visible, still }
  return (
    <div className={['dn-title-scene', ...steps].filter(Boolean).join(' ')} style={sceneStyle}>
      <div ref={worldRef} className="dn-title-scene__world" style={worldStyle} aria-hidden="true">
        {/* From the back to the front: the plain, the light on its ground and the far rain; the rocks behind the light;
            the light and the bolts; the rocks in front; the near rain. Each layer of rocks has the night's veil over it, and
            the darker one of an evolution (decision 375), then what the light changes on it, which the night does not dim. The rocks at the back are `far`, the light
            and what is in front of it `near`: who walks on the plain is drawn before or after each by its own row. */}
        <Plain onReady={setReady} />
        <div className="dn-title-scene__night" />
        <div className="dn-title-scene__eclipse" />
        <div className="dn-title-scene__art dn-title-scene__glow dn-title-scene__glow--ground" style={picture(TITLE_DEN.spill)} />
        {/* What a page lays on the ground: under the rain, the rocks and everyone. */}
        <TitleWorldContext value={world}>
          <AnimatePresence>{ground}</AnimatePresence>
        </TitleWorldContext>
        <div className="dn-title-scene__rain dn-title-scene__rain--far" />
        <div className="dn-title-scene__art dn-title-scene__far" style={picture(TITLE_DEN.back)} />
        <div className="dn-title-scene__night dn-title-scene__night--masked dn-title-scene__far" style={mask(TITLE_DEN.back)} />
        <div className="dn-title-scene__eclipse dn-title-scene__night--masked dn-title-scene__far" style={mask(TITLE_DEN.back)} />
        <div className="dn-title-scene__art dn-title-scene__glow dn-title-scene__far" style={picture(TITLE_DEN.backGlow)} />
        {/* Raging, the light is wider and stronger (decision 587): a shaft of it on either side, behind its own, and strands winding
            round it, the far half of each turn behind the light and the near half before it. The two shafts are always there, sunk
            in the pit until the den rages: they rise out of it as it turns to its rage and sink back as its rage leaves it, and the
            strands climb and sink with them (decision 572). */}
        <AnimatePresence initial={false}>{raging && <DenVortex key="vortex" side="behind" still={still} rises={raged > 0} />}</AnimatePresence>
        {[-WIDER, WIDER].map((aside) => (
          <div key={aside} className="dn-title-scene__shaft dn-title-scene__shaft--aside dn-title-scene__near" style={{ ...shaftStyle, left: (light.x + aside) * pixel }}>
            <div className="dn-title-scene__light" style={lightStyle} />
          </div>
        ))}
        <div className="dn-title-scene__shaft dn-title-scene__near" style={shaftStyle}>
          <div className="dn-title-scene__light" style={lightStyle} />
        </div>
        <AnimatePresence initial={false}>{raging && <DenVortex key="vortex" side="before" still={still} rises={raged > 0} />}</AnimatePresence>
        {/* A ghost is `near` too, and comes right after the light: over it, under the rocks in front. So is a character the light
            carries, which goes down behind the rocks in front into the pit. A new one may come down while one sent back goes up. */}
        <Ghosts cast={dead} pixel={pixel} top={top} still={still} paused={colour === 'transfer' || show.playing} />
        <AnimatePresence>
          {transfer && (
            <TransferFigure key={transfer.serial} transfer={transfer} pixel={pixel} top={top} still={reduced} onLanded={onLanded} onSwallowed={onSwallowed} />
          )}
        </AnimatePresence>
        {strike && <Bolt key={strike.id} points={strike.bolt} />}
        <div className="dn-title-scene__art dn-title-scene__near" style={picture(TITLE_DEN.front)} />
        <div className="dn-title-scene__night dn-title-scene__night--masked dn-title-scene__near" style={mask(TITLE_DEN.front)} />
        <div className="dn-title-scene__eclipse dn-title-scene__night--masked dn-title-scene__near" style={mask(TITLE_DEN.front)} />
        <div className="dn-title-scene__art dn-title-scene__glow dn-title-scene__near" style={picture(TITLE_DEN.frontGlow)} />
        <div className="dn-title-scene__rain dn-title-scene__rain--near" />
        <Wanderers
          cast={walking}
          visible={fit.visible}
          pixel={pixel}
          still={still}
          startled={turned.startled}
          stage={stage}
          show={show.playing ? evolution : undefined}
          marked={show.scene.marked}
        />
        {/* What covers the scene is over everything in it; the name and the flash are the screen's, not the scene's. */}
        <TitleWorldContext value={world}>{cover}</TitleWorldContext>
      </div>
      {/* One name, whichever page gives it: called back while it goes, it is the same one, and comes back from where it is. */}
      <AnimatePresence initial={false}>
        {children !== undefined && (
          <Name key="name" still={reduced}>
            {children}
          </Name>
        )}
      </AnimatePresence>
      {strike && <div key={strike.id} className="dn-title-scene__flash" aria-hidden="true" />}
    </div>
  )
}

/** The name's coming and going: as even as its appearing in the intro, but as quick as a screen's pieces coming in. */
const NAME_FADE = { duration: DURATION.move, ease: 'linear' } as const

type Fade = ReturnType<typeof animate>

/** Fades the name to `opacity`. A fade under way stops where it is, and never ends: the new one goes on from there. */
function fadeName(fading: RefObject<Fade | undefined>, box: HTMLElement, opacity: number | [number, number]): Fade {
  fading.current?.stop()
  fading.current = animate(box, { opacity }, NAME_FADE)
  return fading.current
}

interface NameProps {
  /** Reduced motion: the name is put there and taken away at once. */
  still: boolean
  children: ReactNode
}

/**
 * The name on the scene, as it comes and goes with the page (decision 238).
 * Put there with the scene, it is simply there: in the intro its own step
 * shows it (`.is-named`), on the box inside. Onto a scene already shown, the
 * den going on from another page to the home, it fades in as in the intro,
 * quicker; when the home gives way to a page that shows the den without it,
 * it fades out, the other way round, and only then goes. A name that goes is
 * out of reach at once: it is not the page's heading any more.
 */
function Name({ still, children }: NameProps) {
  const box = useRef<HTMLDivElement>(null)
  const fading = useRef<Fade>(undefined)
  const [here, gone] = usePresence()
  // As it was when the name came: with the scene, or onto it.
  const presence = useContext(PresenceContext)
  const [comes] = useState(presence?.initial !== false && !still)

  // Before the first paint: the name must not show whole, then vanish to fade in.
  useLayoutEffect(() => {
    if (comes && box.current) fadeName(fading, box.current, [0, 1])
  }, [comes])

  const leaving = useRef(false)
  useEffect(() => {
    const name = box.current
    if (here) {
      if (leaving.current && name && !still) fadeName(fading, name, 1)
      leaving.current = false
      return
    }
    if (leaving.current) return
    leaving.current = true
    if (still || !name) gone()
    else void fadeName(fading, name, 0).finished.then(gone)
  }, [here, gone, still])

  return (
    <div ref={box} inert={!here} aria-hidden={here ? undefined : true}>
      <div className="dn-title-scene__name">{children}</div>
    </div>
  )
}

/**
 * Showdown's meadow, taken back to its own pixels: it is served enlarged by a
 * little over three, and a browser's own scaling would pick its pixels
 * unevenly. The centre of each of its blocks is read and drawn once.
 */
function Plain({ onReady }: { onReady: (ready: true) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let current = true
    const image = new Image()
    image.onload = () => {
      if (!current || !canvas.current || !drawOwnPixels(canvas.current, image, TITLE_PLAIN)) return
      onReady(true)
    }
    // With no plain, the scene's own sky and grass show through, and the intro need not wait.
    image.onerror = () => {
      if (current) onReady(true)
    }
    image.src = TITLE_PLAIN.url
    return () => {
      current = false
    }
  }, [onReady])
  return <canvas ref={canvas} className="dn-title-scene__plain" width={TITLE_PLAIN.width} height={TITLE_PLAIN.height} />
}

/** A bolt on the scene's pixels: a pale core two pixels wide, edged in red on either side. */
function Bolt({ points }: { points: readonly BoltPoint[] }) {
  // A fork may run over its trunk: each pixel once.
  const unique = [...new Map(points.map((point) => [`${point.x} ${point.y}`, point])).values()]
  return (
    <svg className="dn-title-scene__bolt dn-title-scene__near" viewBox={`0 0 ${TITLE_PLAIN.width} ${TITLE_PLAIN.height}`} shapeRendering="crispEdges">
      {unique.map(({ x, y }) => (
        <rect key={`edge ${x} ${y}`} className="dn-title-scene__bolt-edge" x={x - 1} y={y} width={4} height={1} />
      ))}
      {unique.map(({ x, y }) => (
        <rect key={`core ${x} ${y}`} className="dn-title-scene__bolt-core" x={x} y={y} width={2} height={1} />
      ))}
    </svg>
  )
}
