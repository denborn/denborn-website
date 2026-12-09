/**
 * What goes in and out of Denborn's battle: the setup, the actions, the views
 * and the events, as plain data. Nothing here loads the engine, so the game
 * master's session and the players' screens can speak these words without
 * downloading it; `denborn-battle.ts` is the one that plays.
 */
import type { BagUse, MajorStatus } from '../game-rules/bag-effects'
import type { FeatureId } from '../game-rules/class-features'
import type { LineSide } from '../game-rules/reach'

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

export type StatId = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe'
export type Stats = Record<StatId, number>
export type Gender = 'M' | 'F' | 'N'

export interface MoveSetup {
  id: string
  /** PP Ups spent on this move (0 to 3). Defaults to 0: base PP. */
  ppUps?: number
  /** Current PP. Defaults to the move's maximum. */
  pp?: number
}

export interface CombatantSetup {
  /** Stable id of the character or enemy. */
  id: string
  species: string
  level: number
  gender: Gender
  ability: string
  nature: string
  item?: string
  ivs: Stats
  evs: Stats
  /** One to six moves. */
  moves: MoveSetup[]
  /** Current HP carried into the battle. Defaults to full. A Pokémon at 0 HP sits the encounter out. */
  hp?: number
  status?: MajorStatus
  /** True when 0 HP means Agony: always for players, per enemy for the GM. */
  agony: boolean
  /** It has the G-Max Factor (decision 563): Dynamaxed, it is its Gigantamax form, with its G-Max Move. */
  gigantamax?: boolean
  /** An enemy that starts the fight Dynamaxed, and stays so to its end, like a Max Raid boss (decisions 560 and 561). */
  giant?: boolean
  /**
   * The features its class gives it at its level (decision 621), worked out before the fight (`featuresAt`,
   * src/game-rules/classes.ts). None for a Pokémon with no class, an enemy among them (decision 624): its fight is then
   * played as it always was.
   */
  features?: readonly FeatureId[]
}

export interface BattleSetup {
  /** Seed of the engine's random numbers, four 16-bit numbers joined by commas. Same seed, same battle. */
  seed: string
  /** In line order, left to right as seen at the table. */
  players: CombatantSetup[]
  enemies: CombatantSetup[]
  /** Adds the engine's debug lines to the log. */
  debug?: boolean
  /** The engine's weather the fight starts under and that comes back when a move's weather ends (decisions 521 and 524). */
  weather?: string
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/**
 * What a Pokémon may do once a fight, first thing in the round, with the move it locks (decisions 562, 564 and 566):
 * Mega Evolve, Ultra Burst or Dynamax.
 */
export type Gimmick = 'mega' | 'ultra' | 'dynamax'

/** Denborn's own held item a Pokémon Dynamaxes by (decision 562), by its id in the game data. */
export const DYNAMAX_STONE = 'dynamaxstone'

export interface MoveChoice {
  /** The move it knows; Dynamaxed, or Dynamaxing with it, it uses that move's Max Move. */
  move: string
  /** Combatant id of the target, for moves that take a chosen target. */
  target?: string
  /** For the move Ally Switch: the two party members who trade places. */
  allySwitch?: [string, string]
  /** What it does once a fight along with the move. Never with an extra move. */
  gimmick?: Gimmick
}

export type RoundAction =
  | ({ type: 'move' } & MoveChoice)
  | { type: 'bag'; use: BagUse }
  /** WAIT (decisions 137 and 144): the Pokémon's turn passes, and it does nothing. */
  | { type: 'wait' }
  /** Struggle against a random foe in reach: a timeout, or an absent player. */
  | { type: 'struggle' }

export interface RoundInput {
  /** One action per standing Pokémon that has a choice, by combatant id. */
  actions: Record<string, RoundAction>
  /** Extra moves the GM gives an enemy this round, in the order they were entered. */
  extraMoves?: Record<string, MoveChoice[]>
  /**
   * The answers given so far to the questions this round asked (`RoundResult.ask`), in the order they were asked. The
   * round is played again from its start with them, the same as it was told up to each: it then goes on from the last.
   */
  answers?: readonly SacrificeAnswer[]
}

/**
 * A Lifekeeper's Sacrifice, asked in the middle of a round (decisions 613, 632, 638 and 663): an ally just dropped to
 * 0 HP, or its Agony just reached 0 stacks, and the Lifekeeper has half its HP or more. YES: it loses `cost` HP, half
 * its maximum, and the ally comes back with as many.
 */
export interface SacrificeAsk {
  holder: string
  ally: string
  cause: 'downed' | 'died'
  cost: number
  /** Where in the round the question came: given back with its answer, for the round played again to be held to it. */
  at: number
}

export interface SacrificeAnswer {
  holder: string
  ally: string
  accept: boolean
  at: number
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

export interface MoveView {
  id: string
  pp: number
  maxPp: number
}

export interface CombatantView {
  id: string
  side: LineSide
  /** 0-based slot on its line, from the left. */
  position: number
  /** Species currently shown (differs from the character's own while transformed). */
  species: string
  /** The combatant it passes for while its Illusion holds (decision 384): the fight shows that one's picture and name in its place. */
  disguisedAs?: string
  hp: number
  maxHp: number
  /** The HP it holds above its maximum, which a Lifekeeper's heals left it (decision 633): beside its HP, taken first by damage, gone with the fight. */
  overHp?: number
  status: string
  downed: boolean
  dead: boolean
  stacks: number
  item: string
  /** True when the item it came into the fight with was eaten or used up: that item is gone for good (decision 136). One knocked off, stolen or swapped is not. */
  itemSpent: boolean
  ability: string
  /** Stat stages that are not zero. */
  boosts: Record<string, number>
  /** Battle-only effects currently on the Pokémon, by engine id. */
  volatiles: string[]
  /** The character's own moves with their PP, as they should be saved after the battle. */
  moves: MoveView[]
  /** The moves its Sketch copied in this fight, in order (decision 386): they are its own to learn from then on, the ones it has since lost too. */
  sketched?: string[]
  /** For a player's Pokémon, the moves it used itself in this fight and how many times each (decisions 397 and 398). */
  moveUses?: Record<string, number>
  /** For a player's Pokémon, its own critical hits in this fight (decision 428) and the HP of recoil it took and stood through (decision 430). */
  crits?: number
  recoil?: number
  /** While it is Dynamaxed: its `hp` and `maxHp` are then doubled. */
  dynamax?: DynamaxView
}

export interface DynamaxView {
  /** Rounds it stays so, the coming one counted; absent for an enemy giant to the end of the fight (decision 560). */
  turns?: number
  /** Gigantamaxed: its Gigantamax form, with its G-Max Move. */
  gigantamax: boolean
  /** Its HP and maximum as they are once its Dynamax ends. */
  hp: number
  maxHp: number
}

/** Something in effect: a weather, a screen, what sits on a Pokémon. */
export interface EffectView {
  /** The engine's id of the effect. */
  id: string
  /** The turns it still lasts, when it ends by itself. */
  turns?: number
  /** How many layers of it there are, for what can be laid several times (Spikes). */
  layers?: number
}

/** Everything in effect on the battlefield (decisions 89 and 92 to 94). */
export interface FieldView {
  weather?: EffectView
  terrain?: EffectView
  /** What holds over the whole field besides the weather and the terrain: Trick Room, Gravity. */
  rooms: EffectView[]
  /** Each side's conditions: screens, Tailwind, hazards. */
  sides: Record<LineSide, EffectView[]>
  /** What sits on one Pokémon, by its id. Stat changes are in its own view. */
  pokemon: Record<string, EffectView[]>
}

export interface MoveOption extends MoveView {
  /** The Max Move it is used as, for a Pokémon Dynamaxed or Dynamaxing: the target fields below are then the Max Move's. */
  max?: string
  disabled: boolean
  /** How the move picks its target, in the engine's vocabulary. */
  target: string
  /** True when a target has to be chosen for this move. */
  needsTarget: boolean
  /**
   * Combatant ids that can be chosen as target. When a target is needed and
   * nobody is in reach, the move cannot be locked (decision 69).
   */
  targets: string[]
}

export interface ActionRequest {
  /** False for a downed or dead Pokémon. */
  canAct: boolean
  /** The move the Pokémon is locked into (a rampage, a charging move, a recharge). It then has no choice. */
  forced: string | null
  /** Its moves; Dynamaxed, as Max Moves. */
  moves: MoveOption[]
  /** What it may do once a fight with its move this round. */
  gimmicks: Gimmick[]
  /** Its moves as Max Moves, for when it Dynamaxes this round. */
  maxMoves?: MoveOption[]
}

export type BagOutcome = 'used' | 'failed' | 'blocked'

/** What Denborn's own rules did during a round. Wording is the interface's business. */
export type DenbornEvent =
  | { type: 'downed'; id: string; stacks: number }
  | { type: 'fainted'; id: string }
  | { type: 'agonizing'; id: string; stacks: number }
  | { type: 'agonyhit'; id: string; stacks: number; capped: boolean }
  | { type: 'died'; id: string }
  | { type: 'revived'; id: string; hp: number }
  | { type: 'bag'; user: string; item: string; target: string; outcome: BagOutcome }
  | { type: 'pp'; id: string; move: string; pp: number }
  /** A Pokémon that waited: its turn came, nothing stopped it, and it did nothing. */
  | { type: 'wait'; id: string }
  /** The HP a Pokémon holds above its maximum changed (decision 633): how many it now holds. */
  | { type: 'overhp'; id: string; hp: number }
  /**
   * A class's feature acted (decision 628): whose it is, on whom when it is on someone (itself included), and by how
   * much when it has a number (HP given or taken). What it changed is in the engine's own lines that follow. `named`: it
   * is only named, those lines saying what it did in the games' own words (a stat that rose). `moveType`: the type of
   * move it is about, by its engine name (Natural Adaptation).
   */
  | { type: 'feature'; id: string; feature: FeatureId; target?: string; amount?: number; named?: true; moveType?: string }

export interface RoundResult {
  /** The engine's protocol lines for the round, with nothing hidden, Denborn's own lines included in order. */
  log: string[]
  events: DenbornEvent[]
  /**
   * The round stopped on a question, and the fight stands as it did before the round: `log` and `events` are what
   * happened up to the question and was not handed out before, `paused` how everyone stood when it came. The round is
   * resolved again with the answer added to its `answers`.
   */
  ask?: SacrificeAsk
  paused?: { combatants: CombatantView[]; field: FieldView }
}

export type Outcome = 'players' | 'enemies' | 'tie'

export interface BattleSnapshot {
  engine: string
  adapter: number
  format: string
  /** How many engine log lines have already been handed out. */
  cursor: number
  /** The engine's own serialised state. */
  state: unknown
}

/** A locked action or a setup that the rules of the fight do not allow. */
export class BattleRuleError extends Error {
  readonly code: string
  readonly combatant: string | undefined

  constructor(code: string, message: string, combatant?: string) {
    super(message)
    this.name = 'BattleRuleError'
    this.code = code
    this.combatant = combatant
  }
}
