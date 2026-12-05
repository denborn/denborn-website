/**
 * Which battle sprites a device keeps for offline use (decision 385): those
 * of what it plays, fetched ahead, and every other only when its user asks
 * for them all. What it plays is read from the documents it keeps: its
 * characters, and the enemies of the encounters it prepared. Any other
 * sprite, those of the Pokémon a character may be created as among them,
 * comes the first time it is shown, and is kept then. Pure: the documents and
 * the game data are handed in.
 */
import { battleSpriteUrl, battleSpriteUrls } from '../data/sprites.ts'
import type { DataPack, SpriteSource } from '../data/types.ts'
import { type PokemonHolder, pokemonNow } from '../domain/pokemon-now.ts'

/** A Pokémon a device keeps: enough to know which of its pictures is shown. */
export type KeptPokemon = PokemonHolder

/** What a device keeps, as far as its sprites go. */
export interface DeviceHoldings {
  /** Its characters, and those of the campaigns it hosts. */
  characters: readonly KeptPokemon[]
  /** The enemies of the encounters it keeps. */
  enemies: readonly KeptPokemon[]
}

/** A Pokémon and everything it may become: what it evolves into, in the form it evolves into (a look a Sweet gives among them), then what those evolve into. */
function withEvolutions(pokemon: KeptPokemon, pack: DataPack): KeptPokemon[] {
  const line: KeptPokemon[] = [pokemon]
  const known = (into: KeptPokemon): boolean => line.some((one) => one.species === into.species && one.form === into.form)
  for (const one of line) {
    for (const evolution of pokemonNow(pack, one)?.evolutions ?? []) {
      for (const form of [evolution.form, ...Object.values(evolution.looks ?? {})]) {
        const into = { species: evolution.to, gender: pokemon.gender, form }
        if (!known(into)) line.push(into)
      }
    }
  }
  return line
}

/**
 * What one Pokémon may look like: itself; the forms it may take, changed into or given by an item or a move
 * (decision 389); and the forms a fight brings of each (decision 383).
 */
function looksOf(pokemon: KeptPokemon, pack: DataPack): SpriteSource[] {
  const own = pokemonNow(pack, pokemon)
  if (!own) return []
  const taken = Object.values(pack.forms).filter((form) => form.of === pokemon.species && (form.kind === 'change' || form.kind === 'item' || form.kind === 'move'))
  const shown = new Set([own.engineSpecies, ...taken.map((form) => form.id)])
  return [own, ...taken, ...Object.values(pack.forms).filter((form) => form.kind === 'fight' && shown.has(form.from))]
}

/**
 * Every look the Pokémon a device keeps may show, in order: its characters
 * with all they may become, then the enemies of its encounters; each with
 * whether it is a female's. What its sprites are kept for, and its cries
 * (decision 457).
 */
export function looksKept(pack: DataPack, holdings: DeviceHoldings): { looks: SpriteSource; female: boolean }[] {
  const lineOf = (pokemon: KeptPokemon, line: readonly KeptPokemon[]) => line.flatMap((one) => looksOf(one, pack)).map((looks) => ({ looks, female: pokemon.gender === 'F' }))
  return [...holdings.characters.flatMap((character) => lineOf(character, withEvolutions(character, pack))), ...holdings.enemies.flatMap((enemy) => lineOf(enemy, [enemy]))]
}

/**
 * The sprites a device is to keep, in the order they are fetched: its
 * characters with all they may become, from the front and from behind, then
 * the enemies of its encounters. With `everything`, every other sprite of the
 * game data after those. Each once.
 */
export function spritesToKeep(pack: DataPack, holdings: DeviceHoldings, everything: boolean): string[] {
  const urls = new Set<string>()
  const add = (url: string | undefined): void => {
    if (url) urls.add(url)
  }
  // In a fight a Pokémon is seen from the front by those it faces and from behind by its own side, in its own gender's picture.
  for (const { looks, female } of looksKept(pack, holdings)) {
    for (const back of [false, true]) add(battleSpriteUrl(looks, { back, female }))
  }
  // Every picture there is: each species and each form but the female ones, which are drawn with their species' (decision 409).
  if (everything) for (const url of battleSpriteUrls([...Object.values(pack.species), ...Object.values(pack.forms).filter((form) => form.kind !== 'gender')])) urls.add(url)
  return [...urls]
}
