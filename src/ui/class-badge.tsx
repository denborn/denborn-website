import type { ClassId } from '../game-rules/classes'
import { bitmapPath } from './bitmap'

// Drawn for Denborn on a 16 × 16 grid: a disc, its rim one pixel in from the edge, and a sign of 10 × 10 in its middle.
const DISC = bitmapPath([
  '.....######.....',
  '...##########...',
  '..############..',
  '.##############.',
  '.##############.',
  '################',
  '################',
  '################',
  '################',
  '################',
  '################',
  '.##############.',
  '.##############.',
  '..############..',
  '...##########...',
  '.....######.....',
])

const FACE = bitmapPath(
  [
    '....######....',
    '..##########..',
    '.############.',
    '.############.',
    '##############',
    '##############',
    '##############',
    '##############',
    '##############',
    '##############',
    '.############.',
    '.############.',
    '..##########..',
    '....######....',
  ],
  1,
  1,
)

const sign = (rows: readonly string[]): string => bitmapPath(rows, 3, 3)

/**
 * Each class's sign: what it does, in a shape a glance can tell from the others. The five that were roles keep the
 * sign their role had (decision 310); the Brawler's and the Fighter's are proposed, for the board to rule.
 */
const SIGNS: Readonly<Record<ClassId, string>> = {
  // A cross: it heals.
  lifekeeper: sign(['..........', '...####...', '...####...', '.########.', '.########.', '.########.', '.########.', '...####...', '...####...', '..........']),
  // A shield: it takes the hits.
  bastion: sign(['.########.', '##########', '##########', '##########', '##########', '##########', '.########.', '..######..', '...####...', '....##....']),
  // A wall: it shields the line.
  warden: sign(['..........', '###.######', '###.######', '..........', '######.###', '######.###', '..........', '###.######', '###.######', '..........']),
  // Two arrows: it goes first.
  striker: sign(['..........', '.#...#....', '.##..##...', '..##..##..', '...##..##.', '...##..##.', '..##..##..', '.##..##...', '.#...#....', '..........']),
  // A fist, knuckles up: it punches.
  brawler: sign(['..........', '.#.#.#.#..', '.#######..', '.########.', '.#########', '.#########', '.########.', '..######..', '..######..', '..........']),
  // A dumbbell: it trains.
  fighter: sign(['..........', '..........', '##......##', '##......##', '##########', '##########', '##......##', '##......##', '..........', '..........']),
  // A star: special power.
  arcanist: sign(['....##....', '....##....', '...####...', '..######..', '##########', '##########', '..######..', '...####...', '....##....', '....##....']),
}

export interface ClassBadgeProps {
  class: ClassId
  /** The class's name, said when nothing beside the badge says it; left out, the badge is only seen. */
  label?: string
  /** Twice the size, for a board. */
  large?: boolean
}

/**
 * A class's mark (decisions 310 and 610): a disc of pixels in the class's colour with
 * its sign in white, as a party's classes are marked in role-playing games.
 * Denborn's own: the games have no classes.
 */
export function ClassBadge({ class: id, label, large }: ClassBadgeProps) {
  const said = label === undefined ? ({ 'aria-hidden': true } as const) : ({ role: 'img', 'aria-label': label } as const)
  return (
    <svg className={large ? 'dn-class-badge dn-class-badge--large' : 'dn-class-badge'} data-class={id} viewBox="0 0 16 16" shapeRendering="crispEdges" {...said}>
      <path className="dn-class-badge__rim" d={DISC} />
      <path className="dn-class-badge__face" d={FACE} />
      <path className="dn-class-badge__sign" d={SIGNS[id]} />
    </svg>
  )
}
