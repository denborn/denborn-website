/**
 * The roles (decisions 310 to 314): presets that guide a player through
 * character creation. A role is not a class, and nothing of it is kept on a
 * character. A campaign that has a role on opens its two moves to every
 * Pokémon, adds its item pack to the packs a player picks from, and lets the
 * Moves step put its two moves in place at once.
 *
 * An id is never given to other content: a role changed later takes a new id
 * and the old one keeps its moves and items, so that rules saved with it go
 * on meaning what they meant.
 */

export const ROLE_IDS = ['lifekeeper', 'bastion', 'berserker', 'warden', 'striker', 'arcanist', 'saboteur', 'trickster', 'gambler'] as const

export type RoleId = (typeof ROLE_IDS)[number]

/** The eighteen types, as the game data names them. */
export const TYPE_NAMES = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'] as const

export type TypeName = (typeof TYPE_NAMES)[number]

/** A role's move: the same for every Pokémon, or one for each first type (decision 314). */
export type RoleMove = string | { byFirstType: Readonly<Record<TypeName, string>> }

export interface Role {
  id: RoleId
  moves: readonly [RoleMove, RoleMove]
  /** The item of its pack it suggests holding. */
  held: string
  /** The rest of its pack. */
  bag: readonly { item: string; quantity: number }[]
}

/**
 * The move of a Pokémon's own type, physical, that a Striker gets. Every
 * damaging move a role gives stays at the power basic Pokémon learn by about
 * level 20: 50 to 75, at least 85% accurate, no switching out, no turn of
 * charging, nothing that hits an ally (decision 311).
 */
const STRIKER_MOVES: Readonly<Record<TypeName, string>> = {
  Normal: 'headbutt',
  Fire: 'flamewheel',
  Water: 'aquacutter',
  Electric: 'spark',
  Grass: 'razorleaf',
  Ice: 'icefang',
  Fighting: 'lowsweep',
  Poison: 'crosspoison',
  Ground: 'stompingtantrum',
  Flying: 'wingattack',
  Psychic: 'psychocut',
  Bug: 'bugbite',
  Rock: 'rocktomb',
  Ghost: 'shadowpunch',
  Dragon: 'breakingswipe',
  Dark: 'bite',
  Steel: 'smartstrike',
  Fairy: 'spiritbreak',
}

/** The same for an Arcanist, special. Aura Sphere is above the others: Fighting has no special move between 40 and 80. */
const ARCANIST_MOVES: Readonly<Record<TypeName, string>> = {
  Normal: 'swift',
  Fire: 'incinerate',
  Water: 'waterpulse',
  Electric: 'shockwave',
  Grass: 'magicalleaf',
  Ice: 'aurorabeam',
  Fighting: 'aurasphere',
  Poison: 'sludge',
  Ground: 'mudshot',
  Flying: 'aircutter',
  Psychic: 'psybeam',
  Bug: 'strugglebug',
  Rock: 'ancientpower',
  Ghost: 'hex',
  Dragon: 'dragonbreath',
  Dark: 'snarl',
  Steel: 'mirrorshot',
  Fairy: 'drainingkiss',
}

const potions = { item: 'potion', quantity: 3 }

/** Every role, in the order a player sees them (decision 311). */
export const ROLES: Readonly<Record<RoleId, Role>> = {
  lifekeeper: {
    id: 'lifekeeper',
    moves: ['healpulse', 'helpinghand'],
    held: 'sitrusberry',
    bag: [potions, { item: 'oranberry', quantity: 2 }, { item: 'revive', quantity: 1 }],
  },
  bastion: { id: 'bastion', moves: ['protect', 'followme'], held: 'rockyhelmet', bag: [potions, { item: 'oranberry', quantity: 2 }] },
  berserker: { id: 'berserker', moves: ['bulkup', 'takedown'], held: 'lifeorb', bag: [potions, { item: 'superpotion', quantity: 1 }] },
  warden: { id: 'warden', moves: ['reflect', 'lightscreen'], held: 'lightclay', bag: [potions, { item: 'leppaberry', quantity: 2 }] },
  striker: {
    id: 'striker',
    moves: [{ byFirstType: STRIKER_MOVES }, 'quickattack'],
    held: 'expertbelt',
    bag: [potions, { item: 'ether', quantity: 1 }, { item: 'xattack', quantity: 1 }],
  },
  arcanist: {
    id: 'arcanist',
    moves: [{ byFirstType: ARCANIST_MOVES }, 'vacuumwave'],
    held: 'wiseglasses',
    bag: [potions, { item: 'ether', quantity: 1 }, { item: 'xspatk', quantity: 1 }],
  },
  saboteur: { id: 'saboteur', moves: ['taunt', 'willowisp'], held: 'focussash', bag: [potions, { item: 'pechaberry', quantity: 2 }] },
  trickster: { id: 'trickster', moves: ['substitute', 'leechseed'], held: 'leftovers', bag: [potions, { item: 'oranberry', quantity: 2 }] },
  gambler: { id: 'gambler', moves: ['metronome', 'iciclespear'], held: 'loadeddice', bag: [potions, { item: 'direhit', quantity: 1 }] },
}

const isTypeName = (type: string): type is TypeName => (TYPE_NAMES as readonly string[]).includes(type)

/** The move a role's move stands for with this first type; nothing for a type the game data does not name. */
function resolved(move: RoleMove, firstType: string): string | undefined {
  if (typeof move === 'string') return move
  return isTypeName(firstType) ? move.byFirstType[firstType] : undefined
}

/**
 * The moves a role opens to a Pokémon whose first type, or an earlier
 * stage's, is among `firstTypes`: its own first type and those its learnset
 * draws on, so that a move taken before evolving stays one it may know.
 */
export function roleMoves(role: Role, firstTypes: readonly string[]): string[] {
  const moves = role.moves.flatMap((move) => (typeof move === 'string' ? [move] : firstTypes.flatMap((type) => resolved(move, type) ?? [])))
  return [...new Set(moves)]
}

/** The moves a role opens to every Pokémon, whatever its type. */
export function roleMovesForAll(role: Role): string[] {
  return role.moves.filter((move): move is string => typeof move === 'string')
}

/** The two moves a role puts in place for a Pokémon of this first type, in the role's order. */
export function rolePreset(role: Role, firstType: string): string[] {
  return role.moves.flatMap((move) => resolved(move, firstType) ?? [])
}

/** What a role's pack holds: its held item, then the rest of its Bag. */
export function rolePackItems(role: Role): { item: string; quantity: number }[] {
  return [{ item: role.held, quantity: 1 }, ...role.bag.map((stack) => ({ ...stack }))]
}
