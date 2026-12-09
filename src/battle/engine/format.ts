/**
 * Registers Denborn's battle format with the engine.
 *
 * The format sits on the engine's Doubles rules and carries every override.
 * The engine copies `battle`, `side`, `pokemon` and `actions` onto each object
 * it builds, including when it rebuilds a battle from a snapshot, so a restored
 * battle gets the same overrides as long as the format is registered first.
 */
import { Dex, toID } from '@pkmn/sim'
import type { Battle, Pokemon } from '@pkmn/sim'
import type { FeatureId } from '../../game-rules/class-features'
import { FORMAT_ID, FORMAT_NAME, MOD_ID } from '../versions'
import { agonyActionOverrides, agonyBattleOverrides, agonyHandlers } from './agony'
import { bagHandlers } from './bag'
import { dynamaxHandlers, dynamaxPokemonOverrides, dynamaxSideOverrides } from './dynamax'
import { featureActionOverrides, featureBattleOverrides, featureHandlers, featurePokemonOverrides } from './events'
import { newFeatureState } from './features/state'
import { battleTargetingOverrides, pokemonOverrides } from './lines'
import { lockActionOverrides } from './locks'
import { megaActionOverrides } from './mega'
import { modData } from './mod'
import { runHandlers } from './run'
import { newCombatantState, stateOf } from './state'
import { together } from './together'
import { waitHandlers } from './turn'
import { turnOrderOverrides } from './turn-order'
import { countActionOverrides, useCountOverrides } from './uses'

/** What the adapter attaches to each Pokémon's set for the battle's setup. Plain data. */
export interface SetExtras {
  id: string
  agony: boolean
  /** Current HP carried into the battle; full when absent. */
  hp?: number
  /** Status condition carried into the battle. */
  status?: string
  /** PP Ups spent on each move, in the order of the set's moves. */
  ppUps: number[]
  /** Current PP of each move; full when absent. */
  pp: (number | undefined)[]
  /** The features its class gives it (decision 621); absent for a Pokémon with none. */
  features?: FeatureId[]
}

function extrasOf(pokemon: Pokemon): SetExtras {
  const extras = (pokemon.set as { denborn?: SetExtras }).denborn
  if (!extras) throw new Error(`${pokemon.name} was not set up by the Denborn adapter`)
  return extras
}

function prepare(battle: Battle, pokemon: Pokemon): void {
  const extras = extrasOf(pokemon)
  const state = newCombatantState(extras.id, extras.agony)
  if (extras.features && extras.features.length > 0) state.features = newFeatureState(extras.features)
  pokemon.m.denborn = state

  // No Terastallization in Denborn (decision 559). Nor Z-Moves (decisions 71 and 566): the adapter never asks the engine
  // for one, and the Ultranecrozium Z is held for Ultra Burst only.
  pokemon.canTerastallize = null

  // The engine starts every move at its maximum PP, as if three PP Ups were spent on it.
  // Denborn starts at base PP and counts the PP Ups each move really has (decision 3).
  for (const [index, slot] of pokemon.baseMoveSlots.entries()) {
    const ppUps = extras.ppUps[index] ?? 0
    const max = battle.calculatePP(battle.dex.moves.get(slot.id), ppUps)
    pokemon.ppUps[index] = ppUps
    slot.maxpp = max
    slot.pp = Math.max(0, Math.min(extras.pp[index] ?? max, max))
  }

  // HP and status carry over between encounters (decision 58).
  if (extras.hp !== undefined) pokemon.hp = Math.max(1, Math.min(Math.floor(extras.hp), pokemon.maxhp))
  if (extras.status) enterWithStatus(battle, pokemon, extras.status)
}

/**
 * The crowned Zacian's Iron Head is Behemoth Blade for the fight, at full PP in the engine (decision 412). Its PP are
 * the sheet's move's, at most its own maximum, and what it spends comes off them (decision 419).
 */
function carryRenamedMoves(battle: Battle, pokemon: Pokemon): void {
  const extras = extrasOf(pokemon)
  for (const [index, slot] of pokemon.baseMoveSlots.entries()) {
    const sheetMove = toID(pokemon.set.moves[index] ?? '')
    if (sheetMove === '' || sheetMove === slot.id) continue
    const maxPp = battle.calculatePP(battle.dex.moves.get(sheetMove), extras.ppUps[index] ?? 0)
    const carried = Math.max(0, Math.min(extras.pp[index] ?? maxPp, maxPp))
    slot.pp = Math.min(carried, slot.maxpp)
    stateOf(pokemon).renamed[slot.id] = { sheetMove, carried, maxPp, start: slot.pp }
  }
}

/**
 * Gives a Pokémon the status condition it carries into the battle.
 *
 * The engine's own Pokemon.setStatus refuses a Pokémon that has not entered
 * yet, and no stock battle starts with a status. This does what setStatus does
 * once it has accepted a status, without the checks that decide whether a new
 * status may be inflicted: the condition was acquired earlier.
 *
 * The status's own start-up still runs, so the engine draws the length of a
 * sleep and restarts the count of a bad poisoning as it would for a new one.
 */
function enterWithStatus(battle: Battle, pokemon: Pokemon, status: string): void {
  const condition = battle.dex.conditions.get(status)
  if (!condition.exists) throw new Error(`Unknown status condition "${status}"`)
  pokemon.status = condition.id
  pokemon.statusState = battle.initEffectState({ id: condition.id, target: pokemon })
  pokemon.statusState.source = pokemon
  battle.singleEvent('Start', condition, pokemon.statusState, pokemon, pokemon, null)
}

const setupHandlers = {
  /**
   * Runs once the engine has given each Pokémon what its species takes at the start, before anyone enters (Zacian and
   * Zamazenta crowned): a move the engine renamed then starts with the PP its sheet's move had, at most its own.
   */
  onBattleStart(this: Battle) {
    for (const pokemon of this.getAllPokemon()) carryRenamedMoves(this, pokemon)
  },

  /** Runs once, before any Pokémon enters: each line becomes as long as its own team. */
  onBegin(this: Battle) {
    for (const side of this.sides) {
      // Empty slots are null until the Pokémon enter, exactly as the engine builds them.
      side.active = side.pokemon.map(() => null) as unknown as Pokemon[]
      side.slotConditions = side.pokemon.map(() => ({}))
      for (const pokemon of side.pokemon) prepare(this, pokemon)
    }
  },
}

const format = {
  name: FORMAT_NAME,
  mod: MOD_ID,
  gameType: 'doubles',
  // Only for Mega Rayquaza, which Mega Evolves knowing Dragon Ascent and holding no stone (decision 564): the engine reads
  // this rule nowhere else in a battle.
  ruleset: ['+Past'],

  battle: together(battleTargetingOverrides, agonyBattleOverrides, turnOrderOverrides, featureBattleOverrides),
  side: together(dynamaxSideOverrides),
  pokemon: together(pokemonOverrides, useCountOverrides, dynamaxPokemonOverrides, featurePokemonOverrides),
  actions: together(agonyActionOverrides, lockActionOverrides, countActionOverrides, megaActionOverrides, featureActionOverrides),

  ...together(setupHandlers, agonyHandlers, dynamaxHandlers, bagHandlers, waitHandlers, runHandlers, featureHandlers),
}

/** Registers the mod and the format. Safe to call any number of times. */
export function registerDenborn(): void {
  // The mod must exist before the format that names it, or the engine marks the format as missing.
  if (!(MOD_ID in Dex.dexes)) Dex.mod(MOD_ID, modData)
  if (!Dex.formats.get(FORMAT_ID).exists) Dex.formats.extend([format as never])
}

/** Throws unless `battle` really runs Denborn's format and data: the engine falls back silently otherwise. */
export function assertDenbornBattle(battle: Battle): void {
  if (!battle.format.exists || battle.format.id !== FORMAT_ID || battle.dex.currentMod !== MOD_ID) {
    throw new Error(
      `Battle is running "${battle.format.id}" on "${battle.dex.currentMod}" instead of "${FORMAT_ID}" on "${MOD_ID}"`,
    )
  }
}
