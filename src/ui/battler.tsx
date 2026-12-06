import { MotionConfig, motion, useAnimate } from 'motion/react'
import { type CSSProperties, type Ref, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { battleSpriteUrl } from '../data/sprites'
import type { SpriteSource } from '../data/types'
import { useDsUnit, usePixelScale } from './Screen'
import { centreShift } from './footprint'
import { boxScale, gen5Box } from './pixel'
import { DURATION, EASE, HOLD } from './motion'
import { usePrefersReducedMotion } from './reduced-motion'
import { useSpriteFeet } from './sprite-shadow'
import { PokemonSprite } from './sprites'

/** `standing`: in the fight. `downed`: agonizing, still on the field. `gone`: out of the fight. */
export type BattlerPose = 'standing' | 'downed' | 'gone'

/** One-off moves, for the playback of a round. Each resolves when it has finished playing. */
export interface BattlerHandle {
  /** The blink of a Pokémon that takes a hit. */
  hit: () => Promise<void>
  /** The short lunge of a Pokémon that uses a move. */
  attack: () => Promise<void>
  /** Where its sprite is on the page, as it stands before a move's animation moves it; none while it is not drawn. */
  box: () => DOMRect | undefined
}

/**
 * What a move's animation does to a Pokémon at the frame shown (decision 438): moved from its place by so many DS
 * pixels, grown, turned (degrees, counter-clockwise), seen through, hidden, toned and drawn towards a colour as
 * Essentials draws its battlers. It is applied apart from the lunge, the blink and the poses.
 */
export interface BattlerAnimated {
  x: number
  y: number
  scaleX: number
  scaleY: number
  angle: number
  mirror: boolean
  opacity: number
  hidden: boolean
  /** A CSS filter for its tone, if it has one. */
  filter?: string | undefined
  /** Red, green, blue and alpha (0 to 255): drawn towards that colour. */
  color?: readonly [number, number, number, number] | undefined
  /** Turned and grown about its feet, as Black and White do (decision 483), not about its middle. */
  aboutFeet?: boolean
}

/** What a step of a round has a Pokémon do. */
export interface BattlerCue {
  /** `attack`: it uses a move, the short lunge. `hit`: it takes one, the blink. */
  move: 'attack' | 'hit'
  /** Which step of which round this is: the same move at another beat plays again. */
  beat: string
}

export interface BattlerProps {
  species: SpriteSource
  name: string
  /** The player's side is seen from behind. */
  side: 'player' | 'foe'
  female?: boolean
  pose?: BattlerPose
  /** Size in DS pixels per sprite pixel. */
  scale?: number
  /** Where it slides in from: its own side of the field, or the side an arrow of its line was pressed on. */
  enterFrom?: 'side' | 'left' | 'right'
  /** What the step being told has it do. It plays it itself, as soon as it is there: a screen need not hold on to it for that. */
  cue?: BattlerCue | undefined
  /** What a move's animation does to it at the frame shown; nothing when none plays. */
  animated?: BattlerAnimated | undefined
  /** The picture of the doll standing in its place (Substitute, decision 471), drawn instead of it; nothing when none stands. */
  doll?: string | undefined
  ref?: Ref<BattlerHandle>
}

/**
 * A Pokémon on the field. It stands on the middle of its feet, not of its
 * picture (decision 257): where it is put is where the middle of its feet
 * is, so a tail or a wing to one side does not push it off its ground. It
 * slides in from its own side, sinks and greys when downed, and drops out of
 * sight when gone. Motion here only shows what the battle already decided;
 * it never decides anything.
 */
export function Battler({ species, name, side, female = false, pose = 'standing', scale = 1, enterFrom = 'side', cue, animated, doll, ref }: BattlerProps) {
  const unit = useDsUnit()
  const reduced = usePrefersReducedMotion()
  const [body, animate] = useAnimate<HTMLDivElement>()
  const toward = side === 'player' ? 1 : -1
  const entry = enterFrom === 'side' ? -toward : enterFrom === 'left' ? -1 : 1
  // Where its feet are on its picture, read from the picture itself as the list of characters reads it: until it is read, it stands on the picture's middle.
  const back = side === 'player'
  const feet = useSpriteFeet(species, { back, female })
  // Drawn no larger than Black and White's box, as its sprite is: a larger picture is shifted at the size it is drawn.
  const pixel = usePixelScale(feet ? boxScale(scale, feet, gen5Box(scale)) : scale)
  // MissingNo., which stands in for a sprite that is not there, is drawn the other way round when seen from behind.
  const mirrored = back && battleSpriteUrl(species, { back, female }) === undefined
  // A doll stands on the middle of its picture, as the games draw it in its Pokémon's place.
  const aside = feet && !doll ? centreShift(feet.feet, feet.width, mirrored) * pixel : 0
  const tint = animated?.color && animated.color[3] > 0 ? animated.color : undefined
  const tinted = doll ?? battleSpriteUrl(species, { back, female })

  const moves = useMemo<BattlerHandle>(
    () => ({
      hit: async () => {
        // No blinking for anyone who asked for less motion: the HP bar and the message already tell.
        if (reduced) return
        await animate(body.current, { opacity: [1, 0, 1, 0, 1, 0, 1] }, { duration: 0.42, ease: HOLD })
      },
      attack: async () => {
        if (reduced) return
        await animate(
          body.current,
          { x: [0, 8 * unit * toward, 0], y: [0, -4 * unit * toward, 0] },
          { duration: DURATION.move, ease: EASE.out },
        )
      },
      // Asked only of a Pokémon on the scene: its handle goes with it.
      box: () => body.current.getBoundingClientRect(),
    }),
    [animate, body, reduced, toward, unit],
  )
  useImperativeHandle(ref, () => moves, [moves])

  // A beat's cue is played once, when it comes: not again because the screen was drawn anew.
  const played = useRef<string>(undefined)
  const move = cue?.move
  const beat = cue?.beat
  useEffect(() => {
    if (!move || played.current === beat) return
    played.current = beat
    void (move === 'attack' ? moves.attack() : moves.hit())
  }, [move, beat, moves])

  const poses = {
    standing: { y: 0, opacity: 1, filter: 'grayscale(0) brightness(1)' },
    downed: { y: 5 * unit, opacity: 1, filter: 'grayscale(0.85) brightness(0.6)' },
    gone: { y: 28 * unit, opacity: 0, filter: 'grayscale(0.85) brightness(0.6)' },
  }

  return (
    // Its slides and its poses follow the device's wish for less motion; set here, so that only the screens with a Pokémon on the field carry the animation library.
    <MotionConfig reducedMotion="user">
      <motion.div
        className="dn-battler"
        initial={{ x: 48 * unit * entry, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: DURATION.move, ease: EASE.out }}
      >
        <span className="dn-battler__base" />
        <motion.div
          ref={body}
          className="dn-battler__body"
          style={{ left: aside }}
          initial={false}
          animate={poses[pose]}
          transition={{ duration: pose === 'standing' ? DURATION.move : DURATION.slow, ease: pose === 'standing' ? EASE.snap : EASE.in }}
        >
          <div className="dn-battler__animated" style={animatedStyle(animated, unit)}>
            {doll ? (
              <DollSprite url={doll} name={name} scale={scale} />
            ) : (
              // Fitted to Black and White's largest, as before decision 490: the fight's size is its 2.5D scene's to set (decision 486).
              <PokemonSprite species={species} name={name} back={back} female={female} scale={scale} room={gen5Box(scale)} frozen={pose !== 'standing'} />
            )}
            {tint && tinted && <BattlerTint color={tint} url={tinted} />}
          </div>
        </motion.div>
      </motion.div>
    </MotionConfig>
  )
}

/** The animation's hold on a Pokémon, as CSS: nothing when no animation plays, so that it stands as it always does. */
function animatedStyle(animated: BattlerAnimated | undefined, unit: number): CSSProperties | undefined {
  if (!animated) return undefined
  return {
    transform: `translate(${animated.x * unit}px, ${animated.y * unit}px) rotate(${-animated.angle}deg) scale(${animated.scaleX * (animated.mirror ? -1 : 1)}, ${animated.scaleY})`,
    opacity: animated.hidden ? 0 : animated.opacity,
    filter: animated.filter,
    ...(animated.aboutFeet ? { transformOrigin: '50% 100%' } : {}),
  }
}

/** The picture drawn towards a colour (Essentials' `color`, the doll's darkening as it goes): the colour laid over the picture's own shape. */
function BattlerTint({ color, url }: { color: readonly [number, number, number, number]; url: string }) {
  const mask = `url(${url}) center / contain no-repeat`
  return (
    <span
      className="dn-battler__tint"
      style={{ backgroundColor: `rgb(${color[0]} ${color[1]} ${color[2]})`, opacity: color[3] / 255, mask, WebkitMask: mask }}
      aria-hidden="true"
    />
  )
}

/** The doll, at the size a sprite is drawn: its own picture's pixels, each as large as a sprite's. */
function DollSprite({ url, name, scale }: { url: string; name: string; scale: number }) {
  const pixel = usePixelScale(scale)
  const [size, setSize] = useState<{ url: string; width: number; height: number } | null>(null)
  const drawn: CSSProperties = size?.url === url ? { width: size.width * pixel, height: size.height * pixel } : { visibility: 'hidden' }
  return (
    <span className="dn-sprite" style={drawn} role="img" aria-label={name}>
      <img
        className="dn-sprite"
        src={url}
        alt=""
        style={{ width: '100%', height: '100%', display: 'block' }}
        draggable={false}
        onLoad={(event) => setSize({ url, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
      />
    </span>
  )
}
