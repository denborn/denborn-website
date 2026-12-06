import { MotionConfig, motion } from 'motion/react'
import { type CSSProperties, Fragment, type ReactNode } from 'react'
import type { SceneSide } from '../animations/place'
import { BATTLE_HUD } from '../data/sprites'
import { usePixelScale } from './Screen'
import { AgonyBars, AgonyMark, type AgonyProps, GenderMark, HpBar } from './battle'
import { DURATION, EASE } from './motion'

/** The top of the message band on a fight's scene, in DS pixels. */
export const BAND_TOP = 146

export interface BattlePlateProps {
  /** `far` plates start from the screen's left edge and point right; `near` ones start from its right edge and point left. */
  side: SceneSide
  /** Its place on its line, shown before its name. */
  letter: string
  name: string
  level: number
  gender: 'M' | 'F' | 'N'
  hp: number
  maxHp: number
  /** Words that change with the language. */
  text: {
    level: string
    hp: string
    hpLabel: (hp: number, max: number) => string
    gender: { M: string; F: string }
  }
  /** The Pokémon being played, on the near line: its plate is the games' larger one, with its HP in numbers. */
  own?: boolean
  /** For a downed Pokémon: its Agony (decision 266), a badge among its conditions and three bars in the HP bar's place. */
  agony?: AgonyProps
  /** Set when it carries stat changes or effects of its own: the words that say so. */
  changed?: string
  /** Set when the Pokémon the scene is centred on does not reach it: the words that say so. */
  outOfReach?: string
  /** Status badges. */
  children?: ReactNode
}

/** How many rows of a plate's band show when it carries no numbers: its light rows and the first of its dark ones, as the games' short plate. */
const SHORT_ROWS = 9

/**
 * One Pokémon's plate during a fight (decision 247): the games' own band
 * (decision 255), on whole pixels of the device, under its name, gender and
 * level, which stand on the scene. The app writes "HP" in the band's box and
 * draws the bar in its well; the played Pokémon's band is the taller one,
 * with its HP in numbers on the dark rows. No EXP.
 */
export function BattlePlate({ side, letter, name, level, gender, hp, maxHp, text, own = false, agony, changed, outOfReach, children }: BattlePlateProps) {
  const pixel = usePixelScale(1)
  const piece = BATTLE_HUD.plates[side]
  const numbers = own && 'numbers' in piece ? piece.numbers : undefined
  const classes = ['dn-plate', `dn-plate--${side}`]
  if (outOfReach) classes.push('dn-plate--unreached')
  /** A length of the band, from so many of its own pixels. */
  const px = (pixels: number): number => pixels * pixel
  const band: CSSProperties = {
    width: px(piece.width),
    height: px(numbers ? piece.height : SHORT_ROWS),
    backgroundImage: `url(${BATTLE_HUD.url})`,
    backgroundSize: `${px(BATTLE_HUD.width)}px ${px(BATTLE_HUD.height)}px`,
    backgroundPosition: `${-px(piece.x)}px ${-px(piece.y)}px`,
  }
  const well: CSSProperties = { left: px(piece.bar.x), top: px(piece.bar.y), width: px(piece.bar.width), height: px(piece.bar.height) }
  return (
    <div className={classes.join(' ')} style={{ '--dn-hud-px': `${pixel}px`, width: px(piece.width) } as CSSProperties}>
      <span className="dn-plate__title dn-text-outline">
        <span className="dn-plate__letter">{letter}</span>
        <span className="dn-plate__name">{name}</span>
        {outOfReach && <span className="dn-visually-hidden">{outOfReach}</span>}
        {gender !== 'N' && <GenderMark gender={gender} label={text.gender[gender]} />}
        <span>
          <span className="dn-hud__label">{text.level}</span>
          {level}
        </span>
      </span>
      <span className="dn-plate__band" style={band}>
        <span className="dn-plate__states" style={{ width: px(piece.hp.x) }}>
          {agony && <AgonyMark {...agony} />}
          {children}
          {changed && <span className="dn-changes" role="img" aria-label={changed} />}
        </span>
        {agony ? (
          <span className="dn-plate__bar" style={well}>
            <AgonyBars {...agony} />
          </span>
        ) : (
          <>
            <span className="dn-plate__hp" style={{ left: px(piece.hp.x), width: px(piece.hp.width) }} aria-hidden="true">
              {text.hp}
            </span>
            <span className="dn-plate__bar" style={well}>
              <HpBar current={hp} max={maxHp} label={text.hpLabel(hp, maxHp)} />
            </span>
          </>
        )}
        {numbers && !agony && (
          <span className="dn-plate__numbers" style={{ top: px(numbers.y), height: px(numbers.height) }} aria-hidden="true">
            {hp}/{maxHp}
          </span>
        )}
      </span>
    </div>
  )
}

export interface ScenePlateProps {
  side: SceneSide
  /** Whose plate it is: a name that stays its Pokémon's. Nobody when the line is empty. */
  id: string | undefined
  /** The plate: a `BattlePlate`. */
  children: ReactNode
}

/**
 * The plate of one side's Pokémon, where Black and White put it (decisions
 * 247 and 278): the far side's against the left edge, its band 40 down; the
 * near side's against the right edge, its band 120 down. It slides in from
 * its edge once, as the fight opens, and then never moves: the camera moves
 * the scene under it, and when another Pokémon of the line is shown the
 * plate stays and says that one's name and HP at once.
 */
export function ScenePlate({ side, id, children }: ScenePlateProps) {
  if (id === undefined) return null
  return (
    <MotionConfig reducedMotion="user">
      <motion.div className={`dn-scene__plate dn-scene__plate--${side}`} initial={{ x: side === 'far' ? '-100%' : '100%' }} animate={{ x: 0 }} transition={{ duration: DURATION.move, ease: EASE.out }}>
        {/* Another Pokémon's plate is a new one: its bar does not run from the last one's HP to its own, which would look like a hit. */}
        <Fragment key={id}>{children}</Fragment>
      </motion.div>
    </MotionConfig>
  )
}
