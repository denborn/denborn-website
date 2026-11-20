import type { RoleId } from '../game-rules/roles'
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

/** Each role's sign: what it does, in a shape a glance can tell from the others. */
const SIGNS: Readonly<Record<RoleId, string>> = {
  // A cross: it heals.
  lifekeeper: sign(['..........', '...####...', '...####...', '.########.', '.########.', '.########.', '.########.', '...####...', '...####...', '..........']),
  // A shield: it takes the hits.
  bastion: sign(['.########.', '##########', '##########', '##########', '##########', '##########', '.########.', '..######..', '...####...', '....##....']),
  // A two-bladed axe: it hits hard.
  berserker: sign(['....##....', '.##.##.##.', '###.##.###', '###.##.###', '###.##.###', '.##.##.##.', '....##....', '....##....', '....##....', '....##....']),
  // A wall: it shields the line.
  warden: sign(['..........', '###.######', '###.######', '..........', '######.###', '######.###', '..........', '###.######', '###.######', '..........']),
  // Two arrows: it goes first.
  striker: sign(['..........', '.#...#....', '.##..##...', '..##..##..', '...##..##.', '...##..##.', '..##..##..', '.##..##...', '.#...#....', '..........']),
  // A star: special power.
  arcanist: sign(['....##....', '....##....', '...####...', '..######..', '##########', '##########', '..######..', '...####...', '....##....', '....##....']),
  // A wisp of fire: it burns and spoils.
  saboteur: sign(['....#.....', '....##....', '...###.#..', '...#####..', '..#######.', '.###..###.', '.##....##.', '.##....##.', '..##..##..', '...####...']),
  // The doll a Substitute leaves: a decoy.
  trickster: sign(['.#......#.', '.##....##.', '.########.', '##.####.##', '##########', '.########.', '..######..', '.########.', '.##....##.', '.##....##.']),
  // A die showing five: luck.
  gambler: sign(['.########.', '#..####..#', '#..####..#', '##########', '####..####', '####..####', '##########', '#..####..#', '#..####..#', '.########.']),
}

export interface RoleBadgeProps {
  role: RoleId
  /** The role's name, said when nothing beside the badge says it; left out, the badge is only seen. */
  label?: string
  /** Twice the size, for a board. */
  large?: boolean
}

/**
 * A role's mark (decision 310): a disc of pixels in the role's colour with
 * its sign in white, as a party's roles are marked in role-playing games.
 * Denborn's own: the games have no roles.
 */
export function RoleBadge({ role, label, large }: RoleBadgeProps) {
  const said = label === undefined ? ({ 'aria-hidden': true } as const) : ({ role: 'img', 'aria-label': label } as const)
  return (
    <svg className={large ? 'dn-role-badge dn-role-badge--large' : 'dn-role-badge'} data-role={role} viewBox="0 0 16 16" shapeRendering="crispEdges" {...said}>
      <path className="dn-role-badge__rim" d={DISC} />
      <path className="dn-role-badge__face" d={FACE} />
      <path className="dn-role-badge__sign" d={SIGNS[role]} />
    </svg>
  )
}
