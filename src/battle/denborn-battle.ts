/**
 * Denborn's battle, on top of Pokémon Showdown's simulator.
 *
 * This is the only door into the engine. Only the GM's device runs it. The
 * engine does all battle maths; this class turns locked actions into engine
 * actions, applies the owner's overrides (lines of any length, Agony, Bag,
 * Speed exchange, extra enemy moves) and reports what happened.
 *
 * Who may do what (consent for a swap, the timer, whose turn it is to choose)
 * is decided by the GM's session, not here. This class refuses what the rules
 * of the fight itself forbid.
 */
import { Battle, extractChannelMessages, toID } from '@pkmn/sim'
import type { Pokemon, PokemonSet, Side } from '@pkmn/sim'
import type { BagUse } from '../game-rules/bag-effects'
import { FEATURE_IDS, type FeatureId } from '../game-rules/class-features'
import { ENGINE_ENCOUNTER_WEATHERS } from '../game-rules/encounter-weather'
import { MOVES_MAX } from '../game-rules/moves'
import type { LineSide } from '../game-rules/reach'
import {
  type ActionRequest,
  type BagOutcome,
  BattleRuleError,
  type BattleSetup,
  type BattleSnapshot,
  type CombatantSetup,
  type CombatantView,
  type DenbornEvent,
  type DynamaxView,
  type EffectView,
  type FieldView,
  type Gimmick,
  type MoveChoice,
  type MoveOption,
  type Outcome,
  type RoundAction,
  type RoundInput,
  type RoundResult,
  type SacrificeAsk,
} from './contract'
import { canEverDynamax, dynamaxTurnsLeft, startGiant } from './engine/dynamax'
import { startFeatures } from './engine/features'
import { SacrificeQuestion, closeQuestions, hasSacrifice, openQuestions } from './engine/features/questions'
import { type SetExtras, assertDenbornBattle, registerDenborn } from './engine/format'
import { lockedAction } from './engine/locks'
import { ENCOUNTER_WEATHER, holdWeather } from './engine/mod'
import { keepEngineClassNames } from './engine/names'
import { swapSlots } from './engine/positions'
import { type CombatantState, findCombatant, sideOf, stateOf } from './engine/state'
import { clearSpeedExchanges, exchangeTurnOrderSpeed } from './engine/turn-order'
import { ADAPTER_VERSION, ENGINE_VERSION, FORMAT_ID } from './versions'

export * from './contract'

// ---------------------------------------------------------------------------

const SIDE_NAMES: Record<LineSide, string> = { players: 'players', enemies: 'enemies' }
const GIMMICK_WORDS: Record<Gimmick, string> = { mega: 'Mega Evolve', ultra: 'Ultra Burst', dynamax: 'Dynamax' }
const MAX_LINE = 6
const KNOWN_FEATURES: ReadonlySet<string> = new Set(FEATURE_IDS)

/** Kinds of move for which the target is chosen when the action is locked. Engine: BattleActions.targetTypeChoices. */
const CHOSEN_TARGET_KINDS: ReadonlySet<string> = new Set([
  'normal',
  'any',
  'adjacentAlly',
  'adjacentAllyOrSelf',
  'adjacentFoe',
])

interface QueuedAction {
  choice: 'move' | 'event'
  pokemon: Pokemon
  moveid?: string
  /** The Max Move the move is used as. */
  maxMove?: string
  targetLoc?: number
  event?: string
  priority?: number
  subOrder?: number
}

/** One Pokémon's turn as the engine weighs it to order a round. */
interface OrderedTurn {
  pokemon: Pokemon
  choice?: 'move'
  move?: ReturnType<Battle['dex']['getActiveMove']>
  maxMove?: string
  priority: number
  fractionalPriority: number
  speed: number
}

function push(side: Side, action: QueuedAction): void {
  ;(side.choice.actions as unknown as QueuedAction[]).push(action)
}

/** Tatsugiri inside a Dondozo, or the Dondozo it is in (Commander). */
const isCommanding = (pokemon: Pokemon): boolean => Boolean(pokemon.volatiles['commanding'] || pokemon.volatiles['commanded'])

function fail(code: string, message: string, combatant?: string): never {
  throw new BattleRuleError(code, message, combatant)
}

function validateSetup(setup: BattleSetup): void {
  const ids = new Set<string>()
  for (const [label, line] of [
    ['players', setup.players],
    ['enemies', setup.enemies],
  ] as const) {
    if (line.length < 1 || line.length > MAX_LINE) {
      fail('line-size', `The ${label} line needs 1 to ${MAX_LINE} Pokémon, not ${line.length}`)
    }
    for (const combatant of line) {
      const { id } = combatant
      // Ids travel through the engine's log, where "|" separates fields and "[...]" marks references.
      if (!id || /[|[\]\n]/.test(id)) fail('bad-id', `"${id}" cannot be used as a combatant id`, id)
      if (ids.has(id)) fail('duplicate-id', `Two combatants share the id "${id}"`, id)
      ids.add(id)
      if (!Number.isInteger(combatant.level) || combatant.level < 1 || combatant.level > 100) {
        fail('bad-level', `Level must be 1 to 100, not ${combatant.level}`, id)
      }
      if (combatant.moves.length < 1 || combatant.moves.length > MOVES_MAX) {
        fail('move-count', `A Pokémon needs 1 to ${MOVES_MAX} moves, not ${combatant.moves.length}`, id)
      }
      if (combatant.hp !== undefined && combatant.hp < 1) {
        fail('no-hp', 'A Pokémon at 0 HP sits the encounter out and cannot be placed on a line', id)
      }
      if (combatant.giant && label === 'players') fail('giant', 'Only an enemy starts a fight giant (decision 560)', id)
      for (const feature of combatant.features ?? []) {
        if (!KNOWN_FEATURES.has(feature)) fail('unknown-feature', `"${feature}" is no feature of a class`, id)
      }
    }
  }
  if (setup.weather !== undefined && !ENGINE_ENCOUNTER_WEATHERS.has(setup.weather)) fail('bad-weather', `"${setup.weather}" is no weather an encounter can start under`)
}

function toSet(combatant: CombatantSetup, name: string): PokemonSet {
  const extras: SetExtras = {
    id: combatant.id,
    agony: combatant.agony,
    ppUps: combatant.moves.map((move) => move.ppUps ?? 0),
    pp: combatant.moves.map((move) => move.pp),
  }
  if (combatant.hp !== undefined) extras.hp = combatant.hp
  if (combatant.status !== undefined) extras.status = combatant.status
  if (combatant.features !== undefined && combatant.features.length > 0) extras.features = [...combatant.features]
  const set: PokemonSet & { denborn: SetExtras } = {
    // The engine cuts names at 20 characters, so it gets a short key; nicknames stay in the interface.
    name,
    species: combatant.species,
    item: combatant.item ?? '',
    ability: combatant.ability,
    moves: combatant.moves.map((move) => move.id),
    nature: combatant.nature,
    gender: combatant.gender,
    evs: { ...combatant.evs },
    ivs: { ...combatant.ivs },
    level: combatant.level,
    denborn: extras,
  }
  if (combatant.gigantamax) set.gigantamax = true
  return set
}

function parseEvent(line: string): DenbornEvent | null {
  const [, tag, type, ...rest] = line.split('|')
  if (tag !== 'denborn') return null
  const [a = '', b = '', c = '', d = '', e = '', f = ''] = rest
  switch (type) {
    case 'downed':
      return { type, id: a, stacks: Number(b) }
    case 'fainted':
    case 'died':
    case 'wait':
      return { type, id: a }
    case 'agonizing':
      return { type, id: a, stacks: Number(b) }
    case 'overhp':
      return { type, id: a, hp: Number(b) }
    case 'agonyhit':
      return { type, id: a, stacks: Number(b), capped: c === 'capped' }
    case 'revived':
      return { type, id: a, hp: Number(b) }
    case 'bag':
      return { type, user: a, item: b, target: c, outcome: d as BagOutcome }
    case 'pp':
      return { type, id: a, move: b, pp: Number(c) }
    case 'feature':
      // The engine writes only the features a Pokémon was set up with, which the setup checked.
      return {
        type,
        id: a,
        feature: b as FeatureId,
        ...(c ? { target: c } : {}),
        ...(d ? { amount: Number(d) } : {}),
        ...(e === 'named' ? { named: true as const } : {}),
        ...(f ? { moveType: f } : {}),
      }
    default:
      throw new Error(`Unknown Denborn event in the battle log: ${line}`)
  }
}

export class DenbornBattle {
  /** What happened when the Pokémon entered: Abilities that trigger on entry, carried status. */
  readonly opening: RoundResult

  /** The engine's fight. Replaced by the one it was before a round when that round stops on a question (decision 632). */
  private battle: Battle
  private cursor: number

  private constructor(battle: Battle, cursor: number) {
    // Before anything of this battle is kept: see engine/names.ts.
    keepEngineClassNames(battle)
    this.battle = battle
    this.cursor = cursor
    this.opening = this.drain()
  }

  static start(setup: BattleSetup): DenbornBattle {
    registerDenborn()
    validateSetup(setup)

    const battle = new Battle({ formatid: toID(FORMAT_ID), seed: setup.seed as never, debug: setup.debug ?? false })
    assertDenbornBattle(battle)
    for (const line of [setup.players, setup.enemies]) {
      for (const combatant of line) {
        if (!battle.dex.species.get(combatant.species).exists) {
          fail('unknown-species', `Unknown species "${combatant.species}"`, combatant.id)
        }
        if (!battle.dex.abilities.get(combatant.ability).exists) {
          fail('unknown-ability', `Unknown Ability "${combatant.ability}"`, combatant.id)
        }
        if (combatant.item && !battle.dex.items.get(combatant.item).exists) {
          fail('unknown-item', `Unknown item "${combatant.item}"`, combatant.id)
        }
        for (const move of combatant.moves) {
          if (!battle.dex.moves.get(move.id).exists) fail('unknown-move', `Unknown move "${move.id}"`, combatant.id)
        }
        if (combatant.gigantamax && !battle.dex.species.get(combatant.species).canGigantamax) {
          fail('no-gigantamax', `"${combatant.species}" has no Gigantamax form`, combatant.id)
        }
      }
    }

    battle.setPlayer('p1', {
      name: SIDE_NAMES.players,
      team: setup.players.map((combatant, index) => toSet(combatant, `P${index + 1}`)),
    })
    // The battle starts by itself once both sides are in: the Pokémon enter and the first round opens.
    battle.setPlayer('p2', {
      name: SIDE_NAMES.enemies,
      team: setup.enemies.map((combatant, index) => toSet(combatant, `E${index + 1}`)),
    })
    // Enemies that start the fight giant are so once they are on the field (decision 560).
    for (const combatant of setup.enemies.filter((enemy) => enemy.giant)) {
      const pokemon = findCombatant(battle, combatant.id)
      if (!pokemon || !canEverDynamax(pokemon)) fail('cannot-dynamax', `${combatant.species} cannot Dynamax`, combatant.id)
      startGiant(pokemon)
    }
    // The encounter's weather holds from the start and comes back when a move's ends (decisions 521 and 524).
    if (setup.weather) {
      battle.field.addPseudoWeather(ENCOUNTER_WEATHER)
      const held = battle.field.pseudoWeather[ENCOUNTER_WEATHER]
      if (held) held.weather = setup.weather
      holdWeather(battle, setup.weather)
    }
    // What the classes' features do as a fight starts, everyone being on the field (Second Wind).
    startFeatures(battle)
    return new DenbornBattle(battle, 0)
  }

  /**
   * Rebuilds a battle from a snapshot. It resumes only under the engine and
   * adapter versions it was saved with: anything else could play out
   * differently, so it is refused rather than guessed.
   */
  static restore(snapshot: BattleSnapshot): DenbornBattle {
    if (snapshot.engine !== ENGINE_VERSION || snapshot.adapter !== ADAPTER_VERSION || snapshot.format !== FORMAT_ID) {
      fail(
        'snapshot-version',
        `This battle was saved with engine ${snapshot.engine}, adapter ${snapshot.adapter}, format ${snapshot.format}; ` +
          `this app runs engine ${ENGINE_VERSION}, adapter ${ADAPTER_VERSION}, format ${FORMAT_ID}`,
      )
    }
    registerDenborn()
    const battle = Battle.fromJSON(JSON.stringify(snapshot.state))
    assertDenbornBattle(battle)
    // The engine reports through this callback; the adapter reads the log instead.
    battle.restart(() => undefined)
    return new DenbornBattle(battle, snapshot.cursor)
  }

  /** Everything needed to resume this battle later. Take it between rounds. */
  snapshot(): BattleSnapshot {
    return {
      engine: ENGINE_VERSION,
      adapter: ADAPTER_VERSION,
      format: FORMAT_ID,
      cursor: this.cursor,
      // A deep copy: the engine's own serialised form shares arrays with the running battle.
      state: JSON.parse(JSON.stringify(this.battle.toJSON())) as unknown,
    }
  }

  /** The round being chosen, starting at 1. */
  get round(): number {
    return this.battle.turn
  }

  get ended(): boolean {
    return this.battle.ended
  }

  get outcome(): Outcome | null {
    if (!this.battle.ended) return null
    if (this.battle.winner === SIDE_NAMES.players) return 'players'
    if (this.battle.winner === SIDE_NAMES.enemies) return 'enemies'
    return 'tie'
  }

  combatants(): CombatantView[] {
    return this.battle.getAllPokemon().map((pokemon) => this.view(pokemon))
  }

  combatant(id: string): CombatantView {
    return this.view(this.find(id))
  }

  /** Everything in effect on the battlefield: the weather, the terrain, each side's conditions and what sits on each Pokémon. */
  field(): FieldView {
    const { field } = this.battle
    const effect = (id: string, state: { duration?: number; layers?: number } | undefined): EffectView => ({
      id,
      ...(state?.duration ? { turns: state.duration } : {}),
      ...(state?.layers ? { layers: state.layers } : {}),
    })
    const all = (effects: Record<string, { duration?: number; layers?: number }>): EffectView[] => Object.entries(effects).map(([id, state]) => effect(id, state))
    const sideOfLine = (line: LineSide): Side | undefined => this.battle.sides.find((side) => side.name === SIDE_NAMES[line])
    const view: FieldView = {
      // The encounter's own weather is no room: it is the weather.
      rooms: all(field.pseudoWeather).filter((room) => room.id !== ENCOUNTER_WEATHER),
      sides: { players: all(sideOfLine('players')?.sideConditions ?? {}), enemies: all(sideOfLine('enemies')?.sideConditions ?? {}) },
      pokemon: Object.fromEntries(
        this.battle
          .getAllPokemon()
          .filter((pokemon) => !pokemon.fainted)
          .map((pokemon) => [stateOf(pokemon).id, all(pokemon.volatiles)]),
      ),
    }
    if (field.weather) view.weather = effect(field.weather, field.weatherState)
    if (field.terrain) view.terrain = effect(field.terrain, field.terrainState)
    return view
  }

  /** The combatant a protocol identity such as "p1a: P2" or "p2: E1" refers to. */
  whoIs(identity: string): string | undefined {
    const match = /^(p[12])[a-f]?: (.+)$/.exec(identity)
    if (!match) return undefined
    const [, sideId, name] = match
    const pokemon = this.battle.getAllPokemon().find((other) => other.side.id === sideId && other.name === name)
    return pokemon ? stateOf(pokemon).id : undefined
  }

  /** What the Pokémon may lock this round. Inside a Dondozo, Tatsugiri does nothing (Commander). */
  request(id: string): ActionRequest {
    const pokemon = this.find(id)
    if (pokemon.fainted || this.battle.ended || pokemon.volatiles['commanding']) return { canAct: false, forced: null, moves: [], gimmicks: [] }
    const gimmicks = this.gimmicksOf(pokemon)
    return {
      canAct: true,
      forced: lockedAction(pokemon)?.move ?? null,
      moves: this.optionsFor(pokemon),
      gimmicks,
      ...(gimmicks.includes('dynamax') ? { maxMoves: this.maxOptions(pokemon) } : {}),
    }
  }

  /**
   * Run: the Pokémon takes the slot at `position` on its own line, trading
   * places with whoever stands there. Between rounds only. Neither Tatsugiri
   * inside a Dondozo nor that Dondozo moves (decision 415). The Pokémon that
   * ran, and only it, is told it did (Palafin, decision 414).
   */
  run(id: string, position: number): void {
    this.assertChoosing()
    const mover = this.find(id)
    const state = stateOf(mover)
    if (mover.fainted) fail('cannot-run', 'A downed or dead Pokémon cannot Run', id)
    const occupant = mover.side.active[position]
    if (!occupant) fail('no-such-slot', `There is no slot ${position} on that line`, id)
    if (occupant === mover) return
    if (stateOf(occupant).downed) fail('downed-ally', 'Nobody trades places with a downed ally', state.id)
    if ([mover, occupant].some(isCommanding)) fail('commanding', 'Tatsugiri inside a Dondozo and that Dondozo stay where they are', state.id)
    swapSlots(this.battle, mover, occupant)
    this.battle.runEvent('DenbornRun', mover)
  }

  /** Switch: two allies exchange their Speed for turn order, for this round only. */
  exchangeSpeed(firstId: string, secondId: string): void {
    this.assertChoosing()
    const first = this.find(firstId)
    const second = this.find(secondId)
    if (first === second) fail('same-pokemon', 'A Speed exchange needs two different Pokémon', firstId)
    if (first.side !== second.side) fail('not-allies', 'Only allies exchange Speed', firstId)
    for (const pokemon of [first, second]) {
      if (pokemon.fainted) fail('cannot-switch', 'A downed or dead Pokémon cannot exchange Speed', stateOf(pokemon).id)
    }
    exchangeTurnOrderSpeed(first, second)
  }

  /**
   * Refuses, with its reason, an action the Pokémon could not lock as things
   * stand: a move it cannot use, a target out of its reach, an action for a
   * Pokémon that has no choice. The round is checked again as a whole when it
   * is played.
   */
  checkAction(id: string, action: RoundAction, extras: readonly MoveChoice[] = []): void {
    this.assertChoosing()
    this.checkTurn(this.find(id), action, extras)
  }

  /**
   * The order in which the standing Pokémon would act if the round were
   * played with these locked actions (decision 135): by the priority of what
   * each has locked, then by the Speed the engine orders turns with, Speed
   * exchanges included. A Pokémon with nothing locked stands where an
   * ordinary move would put it.
   *
   * Nothing random is drawn: equal Speeds keep the order of the lines here
   * and are drawn when the round is played, as is an item such as Quick Claw.
   */
  turnOrder(locked: Readonly<Record<string, RoundAction | undefined>>): string[] {
    const battle = this.battle
    const turns = battle
      .getAllPokemon()
      // Tatsugiri inside a Dondozo has no turn (decision 415).
      .filter((pokemon) => !pokemon.fainted && !pokemon.volatiles['commanding'])
      .map((pokemon) => {
        const forced = lockedAction(pokemon)
        const action = forced ? undefined : locked[stateOf(pokemon).id]
        const turn: OrderedTurn = { pokemon, priority: action?.type === 'bag' ? 1 : 0, speed: 0, fractionalPriority: 0 }
        const moveId = forced?.move ?? (action?.type === 'move' ? toID(action.move) : undefined)
        if (moveId) {
          turn.choice = 'move'
          turn.move = battle.dex.getActiveMove(moveId)
          // A Max Move has its own priority (Max Guard's): the engine reads it from the action's Max Move.
          const dynamaxing = action?.type === 'move' && action.gimmick === 'dynamax'
          if (!forced && (pokemon.volatiles['dynamax'] || dynamaxing)) turn.maxMove = this.maxMoveOf(pokemon, moveId)
        }
        // The engine's own computation: a move's priority with what changes it (Prankster, Gale Wings), and the Speed turns are ordered by.
        battle.getActionSpeed(turn)
        return turn
      })
    return turns.sort((a, b) => b.priority - a.priority || b.speed - a.speed).map((turn) => stateOf(turn.pokemon).id)
  }

  /**
   * Plays the round with every action locked, and returns what happened.
   *
   * A Lifekeeper's Sacrifice asks a question in the middle of a round (decision 632). The engine cannot wait: the
   * round then stops, what was played up to the question is returned with it (`ask`), and the fight is put back as
   * it stood before the round. Resolved again with the answer, the round is played from its start, the same up to
   * the question since the fight's random numbers are part of what was put back, and goes on from there.
   */
  resolveRound(input: RoundInput): RoundResult {
    this.assertChoosing()
    const battle = this.battle
    this.checkInput(input)
    const answers = input.answers ?? []
    const mayAsk = hasSacrifice(battle)
    if (!mayAsk && answers.length > 0) fail('no-question', 'This round asks no question')
    // As a save would hold it, taken before anything of the round is given to the engine.
    const before = mayAsk ? JSON.stringify(battle.toJSON()) : undefined
    // How many of the round's lines were handed out with the questions already answered: read once they are played again.
    const told = (): number => this.readFrom(battle.log.slice(this.cursor, this.cursor + (answers.at(-1)?.at ?? 0))).log.length

    try {
      if (mayAsk) openQuestions(battle, answers, this.cursor)
      for (const side of battle.sides) this.submit(side, input)
      battle.commitChoices()
    } catch (error) {
      if (error instanceof SacrificeQuestion && before !== undefined) return this.stopped(error.ask, before, told())
      closeQuestions(battle)
      // Nothing was played if a choice was refused: leave the round as it was before.
      if (error instanceof BattleRuleError) this.resetRound()
      throw error
    }

    if (!closeQuestions(battle)) throw new Error('The round was given answers to questions it did not ask')
    this.resetRound()
    clearSpeedExchanges(battle)
    const handedOut = told()
    const played = this.drain()
    return handedOut === 0 ? played : this.readFrom(played.log.slice(handedOut))
  }

  /**
   * The round stopped on a question: what was played up to it and not handed out before, and how everyone stands,
   * read from the fight as it is; then the fight as it was before the round takes its place.
   */
  private stopped(ask: SacrificeAsk, before: string, told: number): RoundResult {
    const played = this.readFrom(this.battle.log.slice(this.cursor))
    const paused = { combatants: this.combatants(), field: this.field() }
    const battle = Battle.fromJSON(before)
    assertDenbornBattle(battle)
    battle.restart(() => undefined)
    keepEngineClassNames(battle)
    this.battle = battle
    return { ...this.readFrom(played.log.slice(told)), ask, paused }
  }

  // -------------------------------------------------------------------------

  private find(id: string): Pokemon {
    const pokemon = findCombatant(this.battle, id)
    if (!pokemon) fail('unknown-combatant', `No combatant "${id}" in this battle`, id)
    return pokemon
  }

  private assertChoosing(): void {
    if (this.battle.ended) fail('battle-over', 'The battle is over')
    if (this.battle.requestState !== 'move') {
      throw new Error(`The engine is waiting for "${this.battle.requestState}", which Denborn never asks for`)
    }
  }

  private view(pokemon: Pokemon): CombatantView {
    const state: CombatantState = stateOf(pokemon)
    const own = toID(pokemon.set.item)
    const boosts: Record<string, number> = {}
    for (const [stat, stages] of Object.entries(pokemon.boosts)) {
      if (stages !== 0) boosts[stat] = stages
    }
    return {
      id: state.id,
      side: sideOf(pokemon),
      position: pokemon.position,
      species: pokemon.species.id,
      ...(pokemon.illusion ? { disguisedAs: stateOf(pokemon.illusion).id } : {}),
      hp: pokemon.hp,
      maxHp: pokemon.maxhp,
      ...(state.overHp ? { overHp: state.overHp } : {}),
      status: pokemon.status,
      downed: state.downed,
      dead: state.dead,
      stacks: state.stacks,
      item: pokemon.item,
      // The engine remembers the last item a Pokémon ate or used; one that was taken from it leaves no such trace.
      itemSpent: own !== '' && pokemon.lastItem === own && pokemon.item !== own,
      ability: pokemon.ability,
      boosts,
      volatiles: Object.keys(pokemon.volatiles),
      // A move the fight renamed is told as its sheet's, with what it spent taken from that move's PP (decision 419).
      moves: pokemon.baseMoveSlots.map((slot) => {
        const renamed = state.renamed[slot.id]
        if (!renamed) return { id: slot.id, pp: slot.pp, maxPp: slot.maxpp }
        return { id: renamed.sheetMove, pp: Math.max(0, renamed.carried - (renamed.start - slot.pp)), maxPp: renamed.maxPp }
      }),
      ...(state.sketched.length > 0 ? { sketched: [...state.sketched] } : {}),
      // Only a player's: enemies keep no sheet to count them on (decision 398).
      ...(sideOf(pokemon) === 'players' && Object.keys(state.used).length > 0 ? { moveUses: { ...state.used } } : {}),
      ...(sideOf(pokemon) === 'players' && state.crits ? { crits: state.crits } : {}),
      ...(sideOf(pokemon) === 'players' && state.recoil ? { recoil: state.recoil } : {}),
      ...(pokemon.volatiles['dynamax'] ? { dynamax: this.dynamaxView(pokemon) } : {}),
    }
  }

  private dynamaxView(pokemon: Pokemon): DynamaxView {
    const turns = dynamaxTurnsLeft(pokemon)
    return {
      ...(turns !== undefined ? { turns } : {}),
      gigantamax: pokemon.gigantamax,
      hp: pokemon.getUndynamaxedHP(),
      maxHp: pokemon.baseMaxhp,
    }
  }

  /**
   * What it may do once a fight with its move this round (decisions 562, 564 and 566), as the engine would offer it: not
   * while locked into a move, nor with Struggle as its only move.
   */
  private gimmicksOf(pokemon: Pokemon): Gimmick[] {
    if (lockedAction(pokemon)) return []
    if (this.moveOptions(pokemon).every((option) => option.disabled || option.id === 'struggle')) return []
    const gimmicks: Gimmick[] = []
    if (pokemon.canMegaEvo) gimmicks.push('mega')
    if (pokemon.canUltraBurst) gimmicks.push('ultra')
    if (pokemon.getDynamaxRequest()) gimmicks.push('dynamax')
    return gimmicks
  }

  /**
   * Its moves as it may lock them: as Max Moves while it is Dynamaxed, or Dynamaxes with its move. With none of those
   * usable, it is left Struggle, as the engine has it.
   */
  private optionsFor(pokemon: Pokemon, dynamaxing = false): MoveOption[] {
    if (!pokemon.volatiles['dynamax'] && !dynamaxing) return this.moveOptions(pokemon)
    const max = this.maxOptions(pokemon)
    return max.some((option) => !option.disabled) ? max : this.moveOptions(pokemon)
  }

  private moveOptions(pokemon: Pokemon): MoveOption[] {
    const moves = pokemon.getMoves()
    if (!moves.length) {
      // No move can be used: the engine leaves Struggle as the only one.
      return [{ id: 'struggle', pp: 1, maxPp: 1, disabled: false, target: 'randomNormal', needsTarget: false, targets: [] }]
    }
    return moves.map((move) => ({
      id: move.id,
      pp: move.pp ?? 0,
      maxPp: move.maxpp ?? 0,
      disabled: Boolean(move.disabled),
      ...this.reach(pokemon, move.target ?? 'normal'),
    }))
  }

  /**
   * Its moves as Max Moves, in the order of its moves. Engine: Pokemon.getDynamaxRequest, which does the same: a Max
   * Move is disabled when its move has no PP left, and Max Guard under Taunt or an Assault Vest.
   */
  private maxOptions(pokemon: Pokemon): MoveOption[] {
    return pokemon.moveSlots.map((slot) => {
      const max = this.battle.actions.getMaxMove(this.battle.dex.moves.get(slot.id), pokemon)
      return {
        id: slot.id,
        pp: slot.pp,
        maxPp: slot.maxpp,
        ...(max ? { max: max.id } : {}),
        disabled: !max || pokemon.maxMoveDisabled(slot.id),
        ...this.reach(pokemon, max?.target ?? slot.target ?? 'normal'),
      }
    })
  }

  /** The Max Move it uses in this move's place: its G-Max Move when it has the G-Max Factor and the move is of that type. */
  private maxMoveOf(pokemon: Pokemon, moveId: string): string | undefined {
    return this.battle.actions.getMaxMove(this.battle.dex.moves.get(moveId), pokemon)?.id
  }

  /** How a move of this kind of target is aimed, and at whom it may be from where its user stands. */
  private reach(pokemon: Pokemon, target: string): Pick<MoveOption, 'target' | 'needsTarget' | 'targets'> {
    const needsTarget = CHOSEN_TARGET_KINDS.has(target)
    const targets = needsTarget
      ? this.battle
          .getAllPokemon()
          .filter((other) => !stateOf(other).dead && this.battle.validTarget(other, pokemon, target))
          .map((other) => stateOf(other).id)
      : []
    return { target, needsTarget, targets }
  }

  /** Refuses the whole round, before anything is played, if any locked action breaks a rule. */
  private checkInput(input: RoundInput): void {
    for (const id of [...Object.keys(input.actions), ...Object.keys(input.extraMoves ?? {})]) this.find(id)
    for (const pokemon of this.battle.getAllPokemon()) {
      const { id } = stateOf(pokemon)
      this.checkTurn(pokemon, input.actions[id], input.extraMoves?.[id] ?? [])
    }
  }

  /** Refuses what one Pokémon is given to do this round when the rules of the fight forbid it. */
  private checkTurn(pokemon: Pokemon, action: RoundAction | undefined, extras: readonly MoveChoice[]): void {
    const { id } = stateOf(pokemon)
    if (pokemon.fainted) {
      if (action || extras.length) fail('cannot-act', 'A downed or dead Pokémon cannot act', id)
      return
    }
    // Inside a Dondozo, Tatsugiri does nothing (decision 415): the engine cancels whatever it is given.
    if (pokemon.volatiles['commanding']) {
      if (action || extras.length) fail('cannot-act', 'Tatsugiri inside a Dondozo cannot act', id)
      return
    }
    const locked = lockedAction(pokemon)
    if (locked) {
      if (action) fail('locked', `This Pokémon is locked into ${locked.move} and has no choice this round`, id)
    } else if (!action) {
      fail('no-action', 'Every standing Pokémon needs an action', id)
    } else if (action.type === 'move') {
      if (action.gimmick !== undefined && !this.gimmicksOf(pokemon).includes(action.gimmick)) {
        fail('gimmick', `This Pokémon cannot ${GIMMICK_WORDS[action.gimmick]} now`, id)
      }
      this.checkMove(pokemon, action, action.gimmick === 'dynamax')
    } else if (action.type === 'bag') {
      this.checkBag(action.use, id)
    }

    if (extras.length && sideOf(pokemon) !== 'enemies') {
      fail('extra-moves', 'Only enemies can be given extra moves', id)
    }
    const dynamaxing = action?.type === 'move' && action.gimmick === 'dynamax'
    for (const extra of extras) {
      if (extra.gimmick !== undefined) fail('gimmick', 'An extra move comes with nothing done once a fight', id)
      this.checkMove(pokemon, extra, dynamaxing)
    }
  }

  /** Refuses a move it cannot use as things stand; as a Max Move while it is Dynamaxed or `dynamaxing` this round. */
  private checkMove(pokemon: Pokemon, choice: MoveChoice, dynamaxing: boolean): void {
    const { id } = stateOf(pokemon)
    const moveId = toID(choice.move)
    // An extra move is checked against the Pokémon's own moves even while it is locked into another.
    const option = this.optionsFor(pokemon, dynamaxing).find((candidate) => candidate.id === moveId)
    if (!option) fail('unknown-move', `This Pokémon does not know ${choice.move}`, id)
    if (option.disabled) fail('move-disabled', `${choice.move} cannot be used right now`, id)

    if (!option.needsTarget) {
      if (choice.target !== undefined) fail('no-target', `${choice.move} does not take a chosen target`, id)
    } else if (!option.targets.length) {
      // Decision 69: a move that needs a target cannot be locked while nobody is in its reach.
      fail('nobody-in-reach', `Nobody is in reach of ${choice.move}`, id)
    } else if (choice.target === undefined) {
      fail('target-required', `${choice.move} needs a target`, id)
    } else if (!option.targets.includes(choice.target)) {
      fail('bad-target', `${choice.move} cannot be aimed at that Pokémon from here`, id)
    }

    if (moveId === 'allyswitch') {
      const pair = choice.allySwitch
      if (!pair) fail('ally-switch', 'Ally Switch needs the two Pokémon who trade places', id)
      const [first, second] = pair.map((member) => this.find(member))
      if (!first || !second || first === second || first.side !== pokemon.side || second.side !== pokemon.side) {
        fail('ally-switch', 'Ally Switch trades the places of two different Pokémon of the user\'s own party', id)
      }
      if (first.fainted || second.fainted) fail('ally-switch', 'Ally Switch only moves standing Pokémon', id)
    } else if (choice.allySwitch) {
      fail('ally-switch', 'Only Ally Switch takes a pair of Pokémon', id)
    }
  }

  private checkBag(use: BagUse, user: string): void {
    if (use.effect.reviveAll) return
    const target = findCombatant(this.battle, use.target)
    if (!target) fail('bad-target', 'That Pokémon is not in this battle', user)
    // Only a revival item does anything for the dead (decision 171).
    if (stateOf(target).dead && !use.effect.revive) fail('bad-target', 'Only a revival item works on a dead Pokémon', user)
  }

  private locOf(pokemon: Pokemon, choice: MoveChoice): number {
    return choice.target === undefined ? 0 : pokemon.getLocOf(this.find(choice.target))
  }

  /** Hands one side's locked actions to the engine, one slot at a time. */
  private submit(side: Side, input: RoundInput): void {
    const battle = this.battle
    const afterSlots: QueuedAction[] = []

    for (const pokemon of side.active) {
      const state = stateOf(pokemon)
      if (pokemon.fainted) {
        // Agony rule 3: from the round after it went down, a downed Pokémon's turn comes at its Speed.
        if (state.downed && state.downedRound < battle.turn) {
          afterSlots.push({ choice: 'event', event: 'DenbornAgony', pokemon, priority: 0 })
        }
        continue
      }

      // Engine: Side.getChoiceIndex passes over Tatsugiri inside a Dondozo, as over a fallen Pokémon (decision 415).
      if (pokemon.volatiles['commanding']) continue

      // The engine fills the slots in order, passing over Pokémon at 0 HP by itself.
      if (side.getChoiceIndex() !== pokemon.position) {
        throw new Error(`The engine expects a choice for another slot than ${state.id}'s`)
      }

      const locked = lockedAction(pokemon)
      const action = input.actions[state.id]
      if (locked) {
        // Engine: Side.chooseMove pushes exactly this for a locked Pokémon.
        push(side, { choice: 'move', pokemon, moveid: locked.move, targetLoc: locked.targetLoc })
      } else if (action?.type === 'move') {
        if (action.allySwitch) state.allySwitch.push(action.allySwitch)
        if (action.gimmick === 'dynamax') {
          // The engine reads whether it may Dynamax from the round's request, made as the round opened: a Run may have
          // moved it since, and the request's slots with it.
          const request = side.activeRequest
          if (request && 'active' in request) request.active[pokemon.position] = pokemon.getMoveRequestData()
        }
        // The engine's own check: PP, Disable, Taunt, Choice items, reach, and what it may do once a fight.
        if (!side.chooseMove(toID(action.move), this.locOf(pokemon, action), action.gimmick ?? '')) {
          fail('engine-refused', side.choice.error, state.id)
        }
        // The engine allows one of each a side and a round; in Denborn each Pokémon has its own (decisions 562 and 564).
        side.choice.mega = false
        side.choice.ultra = false
        side.choice.dynamax = false
      } else if (action?.type === 'bag') {
        state.bag = action.use
        // Priority +1: after +2 moves, in Speed order among +1 actions, before every ordinary move.
        push(side, { choice: 'event', event: 'DenbornBag', pokemon, priority: 1 })
      } else if (action?.type === 'wait') {
        // Its turn comes where an ordinary move's would: priority 0, at its Speed.
        push(side, { choice: 'event', event: 'DenbornWait', pokemon, priority: 0 })
      } else {
        // Engine: Side.chooseMove pushes exactly this when a Pokémon has no usable move.
        push(side, { choice: 'move', pokemon, moveid: 'struggle' })
      }

      // Dynamaxed, or Dynamaxing with its move this round, its extra moves are Max Moves too.
      const asMax = Boolean(pokemon.volatiles['dynamax']) || (action?.type === 'move' && action.gimmick === 'dynamax')
      for (const [index, extra] of (input.extraMoves?.[state.id] ?? []).entries()) {
        if (extra.allySwitch) state.allySwitch.push(extra.allySwitch)
        const maxMove = asMax ? this.maxMoveOf(pokemon, toID(extra.move)) : undefined
        afterSlots.push({
          choice: 'move',
          pokemon,
          moveid: toID(extra.move),
          ...(maxMove ? { maxMove } : {}),
          targetLoc: this.locOf(pokemon, extra),
          // Decision 61: among one enemy's moves of equal priority, the order they were entered in.
          subOrder: index + 1,
        })
      }
    }

    // Pass over Pokémon at 0 HP in the last slots, then add what does not belong to a slot.
    side.getChoiceIndex()
    for (const action of afterSlots) push(side, action)
  }

  /** Forgets everything that only lasts for one round's choices. */
  private resetRound(): void {
    for (const pokemon of this.battle.getAllPokemon()) {
      const state = stateOf(pokemon)
      state.bag = null
      state.allySwitch = []
    }
    if (!this.battle.ended && this.battle.requestState === 'move') {
      for (const side of this.battle.sides) side.clearChoice()
    }
  }

  private drain(): RoundResult {
    const fresh = this.battle.log.slice(this.cursor)
    this.cursor = this.battle.log.length
    return this.readFrom(fresh)
  }

  /** The engine's lines as they are handed out: those nothing is hidden in, and Denborn's own events among them. */
  private readFrom(lines: readonly string[]): RoundResult {
    // Channel -1 is the engine's "nothing hidden" view.
    const log = extractChannelMessages(lines.join('\n'), [-1])[-1].filter(
      (line) => line !== '' && line !== '|' && !line.startsWith('|t:|'),
    )
    const events = log.map(parseEvent).filter((event) => event !== null)
    return { log, events }
  }
}
