/**
 * From an encounter and the characters who meet it to the battle the engine
 * is asked to play. Characters come in as they are: their HP, PP and status
 * carry over (decision 58). Enemies start every fight whole.
 */
import { engineWeatherOf } from '../../game-rules/encounter-weather'
import type { BattleSetup, CombatantSetup } from '../../battle/contract'
import type { DataPack } from '../../data/types'
import { type PokemonHolder, abilityNow, pokemonNow } from '../../domain/pokemon-now'
import type { CharacterDocument } from '../../shared/schema/character'
import type { Encounter, Enemy } from '../../shared/schema/encounter'

/** The nature the engine is given for a Pokémon whose campaign makes every nature neutral: it changes no stat. */
const NEUTRAL_NATURE = 'hardy'

/** A character downed before the fight sits it out, its stacks frozen (decision 51); a dead one fights no more. */
export function canFight(character: CharacterDocument): boolean {
  return character.condition.state === 'standing' && character.hp > 0
}

/** The engine plays a Pokémon by its form's name where it has one: the form it keeps (decision 389), a female of a species split by gender (decision 409). */
const engineSpecies = (pack: DataPack, holder: PokemonHolder): string => pokemonNow(pack, holder)?.engineSpecies ?? holder.species

function ofCharacter(character: CharacterDocument, pack: DataPack): CombatantSetup {
  return {
    id: character.id,
    species: engineSpecies(pack, character),
    level: character.level,
    gender: character.gender,
    // The Ability at its place in the form an item or a move gives (decision 431): Ogerpon's mask, Giratina's Griseous Core.
    ability: abilityNow(pack, character),
    nature: character.nature ?? NEUTRAL_NATURE,
    ivs: character.ivs,
    evs: character.evs,
    moves: character.moves.map((slot) => ({ id: slot.id, ppUps: slot.ppUps, pp: slot.pp })),
    hp: character.hp,
    // Players' Pokémon always go through Agony.
    agony: true,
    ...(character.heldItem ? { item: character.heldItem } : {}),
    ...(character.status ? { status: character.status } : {}),
  }
}

function ofEnemy(enemy: Enemy, pack: DataPack): CombatantSetup {
  return {
    id: enemy.id,
    species: engineSpecies(pack, enemy),
    level: enemy.level,
    gender: enemy.gender,
    ability: abilityNow(pack, enemy),
    nature: enemy.nature ?? NEUTRAL_NATURE,
    ivs: enemy.ivs,
    evs: enemy.evs,
    moves: enemy.moves.map((slot) => ({ id: slot.id, ppUps: slot.ppUps })),
    agony: enemy.agony,
    ...(enemy.heldItem ? { item: enemy.heldItem } : {}),
  }
}

export type LaunchProblem =
  /** No character of the party is able to fight. */
  | 'nobody-can-fight'
  /** A character and an enemy, or two characters, go by the same id: the fight could not tell them apart. */
  | 'same-id'

export type Launch =
  | {
      ok: true
      setup: BattleSetup
      /** The characters on the line, in the order they stand, and those left out because they cannot fight. */
      fighting: string[]
      sittingOut: string[]
    }
  | { ok: false; problem: LaunchProblem }

/**
 * The battle an encounter makes with these characters, in the order given:
 * that order is where they first stand on their line.
 */
export function fightSetup(encounter: Encounter, party: readonly CharacterDocument[], seed: string, pack: DataPack): Launch {
  const fighters = party.filter(canFight)
  if (fighters.length === 0) return { ok: false, problem: 'nobody-can-fight' }
  const ids = [...fighters.map((character) => character.id), ...encounter.enemies.map((enemy) => enemy.id)]
  if (new Set(ids).size !== ids.length) return { ok: false, problem: 'same-id' }
  return {
    ok: true,
    setup: {
      seed,
      players: fighters.map((character) => ofCharacter(character, pack)),
      enemies: encounter.enemies.map((enemy) => ofEnemy(enemy, pack)),
      // The encounter's weather that changes the fight starts with it (decisions 521 and 524); fog and hail only show.
      ...(engineWeatherOf(encounter.scene?.weather) ? { weather: engineWeatherOf(encounter.scene?.weather) } : {}),
    },
    fighting: fighters.map((character) => character.id),
    sittingOut: party.filter((character) => !canFight(character)).map((character) => character.id),
  }
}

/** A seed for the engine's random numbers, from eight random bytes: four 16-bit numbers joined by commas. */
export function seedFrom(bytes: Uint8Array): string {
  const numbers: number[] = []
  for (let at = 0; at < 8; at += 2) numbers.push(((bytes[at] ?? 0) << 8) | (bytes[at + 1] ?? 0))
  return numbers.join(',')
}
