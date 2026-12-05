/**
 * Which animation answers a move's step, and which of its parts (decisions
 * 438, 469, 475). The rules are Essentials' (v21.1, read at commit ea7b5d56:
 * `pbFindMoveAnimDetails` and the move classes that pick another part; none
 * of its code taken): the foe plays its own version where there is one, its
 * places then swapped; a later hit plays its own part, a charging turn its
 * own. Where Essentials would count past a file's parts into the animation
 * that follows (a move hitting more times than it has parts), the move's own
 * first part plays instead. What the fan project draws for a move apart
 * (Weather Ball's weathers, Dig's charging) is taken by its name.
 */
import type { MoveAnimation, StepAnimation } from '../features/battle/round-script'
import type { SceneSide } from './place'

/** What is known of the move's turn beyond its own line, as the round's lines tell it. */
export interface MoveFacts {
  weather?: string | undefined
  terrain?: string | undefined
  /** The move healed its target (Present, Pollen Puff). */
  healed?: boolean
  /** The move broke the target side's screens (Brick Break, Psychic Fangs). */
  brokeScreens?: boolean
  /** Fickle Beam went all out. */
  allOut?: boolean
  /** The move ended the room it would make (a second Trick Room). */
  endedRoom?: boolean
  /** The user's species and types, as it shows them. */
  userSpecies?: string | undefined
  userTypes?: readonly string[] | undefined
}

/** What can be had: whether an animation is in the list, and how many parts its file holds once fetched. */
export interface AnimationIndex {
  has: (name: string) => boolean
}

export interface ChosenAnimation {
  name: string
  /** The part of its file to play. */
  part: number
  /** The foe's own version: Essentials draws its user in the target's place and its target in the user's. */
  swapped: boolean
  /** A shared animation played on the user alone (a charging turn of Dig's kind). */
  onUser: boolean
}

/** Charging turns the fan project draws as shared animations. */
const CHARGING_COMMON: Record<string, string> = { DIG: 'Common:Dig charging', DIVE: 'Common:Dive charging', SKYDROP: 'Common:Sky Drop charging' }
/** Moves of Essentials' class that plays no animation (`UseLastMoveUsedByTarget`): the move it calls plays its own. */
const SILENT_MOVES = new Set(['MIRRORMOVE'])
/** Moves that play nothing when they end the room they make (Essentials' `StartSlowerBattlersActFirst` and its kin). */
const ROOMS = new Set(['TRICKROOM', 'MAGICROOM', 'WONDERROOM'])
const WEATHER_BALL: Record<string, string> = { sunnyday: 'SUN', desolateland: 'SUN', raindance: 'RAIN', primordialsea: 'RAIN', sandstorm: 'SAND', hail: 'HAIL', snow: 'HAIL', snowscape: 'HAIL' }
const TERRAIN_PART: Record<string, number> = { electricterrain: 1, grassyterrain: 2, mistyterrain: 3, psychicterrain: 4 }
const SECRET_POWER: Record<string, string> = { electricterrain: 'THUNDERSHOCK', grassyterrain: 'VINEWHIP', mistyterrain: 'FAIRYWIND', psychicterrain: 'CONFUSION' }

/** The shared animations a fight may play at any moment (decision 465): a weather, a terrain, what takes hold of a Pokémon or changes in it. */
export const SHARED_ANIMATIONS: readonly string[] = [
  'Rain', 'Sun', 'Sandstorm', 'Hail', 'Snow', 'HarshSun', 'HeavyRain', 'StrongWinds', 'ElectricTerrain', 'GrassyTerrain', 'MistyTerrain', 'PsychicTerrain',
  'Burn', 'Paralysis', 'Sleep', 'Poison', 'Toxic', 'Frozen', 'Confusion', 'Attract', 'StatUp', 'StatDown', 'HealthUp', 'EatBerry', 'UseItem',
  'Protect', 'KingsShield', 'SpikyShield', 'BanefulBunker', 'Obstruct', 'QuickGuard', 'WideGuard', 'CraftyShield', 'LeechSeed', 'Curse', 'SaltCure',
  'Wrap', 'Bind', 'FireSpin', 'Whirlpool', 'SandTomb', 'Clamp', 'MagmaStorm', 'Infestation', 'SnapTrap', 'ThunderCage',
].map((name) => `Common:${name}`)

/** Every animation a move may play, by `chooseMoveAnimation`: its own and its foe's version, and what it draws another way. */
export function animationsOfMove(move: string): string[] {
  const id = move.toUpperCase()
  if (SILENT_MOVES.has(id)) return []
  const ids = [id, ...(id === 'SECRETPOWER' ? ['BODYSLAM', ...Object.values(SECRET_POWER)] : []), ...(id === 'WEATHERBALL' ? [...new Set(Object.values(WEATHER_BALL))].map((weather) => `WEATHERBALL${weather}`) : [])]
  return [...ids.flatMap((each) => [`Move:${each}`, `OppMove:${each}`]), ...(CHARGING_COMMON[id] ? [CHARGING_COMMON[id]] : []), ...(id === 'CURSE' ? ['Common:CurseNoGhost'] : [])]
}

/** Which animation answers a step's: a move's by `chooseMoveAnimation`, a shared one by its name, played on its Pokémon, or over the field. */
export function chooseAnimation(animation: StepAnimation, acting: SceneSide, index: AnimationIndex, known: MoveFacts = {}): ChosenAnimation | undefined {
  if (animation.kind === 'move') return chooseMoveAnimation(animation, acting, index, known)
  const name = `Common:${animation.name}`
  // A weather or a terrain plays over the whole field, the two on the scene in their places.
  const onUser = animation.kind === 'common' && animation.target === undefined
  return index.has(name) ? { name, part: 0, swapped: false, onUser } : undefined
}

/** `known` adds what the round's lines cannot say: the terrain, and the user as it shows itself. */
export function chooseMoveAnimation(animation: MoveAnimation, acting: SceneSide, index: AnimationIndex, known: MoveFacts = {}): ChosenAnimation | undefined {
  const facts: MoveFacts = { ...animation.facts, ...known }
  let id = animation.move.toUpperCase()
  if (SILENT_MOVES.has(id) || (ROOMS.has(id) && facts.endedRoom)) return undefined
  const charging = animation.charging ? CHARGING_COMMON[id] : undefined
  if (charging) return { name: charging, part: 0, swapped: false, onUser: true }
  if (id === 'CURSE' && facts.userTypes && !facts.userTypes.includes('Ghost')) return { name: 'Common:CurseNoGhost', part: 0, swapped: false, onUser: true }
  if (id === 'SECRETPOWER') id = (facts.terrain && SECRET_POWER[facts.terrain]) || 'BODYSLAM'
  if (id === 'WEATHERBALL' && facts.weather && WEATHER_BALL[facts.weather] && index.has(`Move:WEATHERBALL${WEATHER_BALL[facts.weather]}`)) id = `WEATHERBALL${WEATHER_BALL[facts.weather]}`
  const opp = `OppMove:${id}`
  const swapped = acting === 'far' && index.has(opp)
  const name = swapped ? opp : `Move:${id}`
  if (!index.has(name)) return undefined
  return { name, part: partOf(id, animation, facts), swapped, onUser: false }
}

/** The part Essentials would ask for (its hit number); whether the file holds it is the player's to check, the first part playing when it does not. */
function partOf(id: string, animation: MoveAnimation, facts: MoveFacts): number {
  if (animation.charging) return 1
  if (animation.hit > 0) return animation.hit
  switch (id) {
    case 'FUTURESIGHT':
    case 'DOOMDESIRE':
      // Their use is their charging; their blow, turns later, is another animation.
      return 1
    case 'PRESENT':
    case 'POLLENPUFF':
      return facts.healed ? 1 : 0
    case 'BRICKBREAK':
    case 'PSYCHICFANGS':
      return facts.brokeScreens ? 1 : 0
    case 'FICKLEBEAM':
      return facts.allOut ? 1 : 0
    case 'TERRAINPULSE':
      return (facts.terrain && TERRAIN_PART[facts.terrain]) || 0
    case 'RAGINGBULL':
      return facts.userSpecies === 'taurospaldeablaze' ? 1 : facts.userSpecies === 'taurospaldeaaqua' ? 2 : 0
    default:
      return 0
  }
}

/** The part to play of a file of so many: the one asked for, or the first when the file has fewer. */
export function playablePart(asked: number, parts: number): number {
  return asked < parts ? asked : 0
}

/** Black and White 2's moves that charge on one turn and strike on the next: their script's first variant charges, the second strikes. */
const BW_TWO_TURNS = new Set(['bounce', 'dig', 'dive', 'fly', 'freezeshock', 'iceburn', 'razorwind', 'shadowforce', 'skullbash', 'skyattack', 'skydrop', 'solarbeam'])
/** Weather Ball's variants in Black and White 2: none, sun, hail, sandstorm, rain. */
const BW_WEATHER_BALL: Record<string, number> = { sunnyday: 1, desolateland: 1, hail: 2, snow: 2, snowscape: 2, sandstorm: 3, raindance: 4, primordialsea: 4 }

/**
 * Which variant of Black and White 2's script a move's step plays (decision 483), as the games' battle picks it: a
 * charging turn and the strike after it, Weather Ball's weather, Present healing, Brick Break breaking screens, Curse
 * from a Ghost. Any other plays the first.
 */
export function bwVariant(animation: MoveAnimation, known: MoveFacts = {}): number {
  const facts: MoveFacts = { ...animation.facts, ...known }
  const move = animation.move
  if (BW_TWO_TURNS.has(move)) return animation.charging ? 0 : 1
  if (move === 'weatherball') return (facts.weather && BW_WEATHER_BALL[facts.weather]) || 0
  if (move === 'present') return facts.healed ? 1 : 0
  if (move === 'brickbreak') return facts.brokeScreens ? 1 : 0
  if (move === 'curse') return facts.userTypes?.includes('Ghost') ? 1 : 0
  return 0
}
