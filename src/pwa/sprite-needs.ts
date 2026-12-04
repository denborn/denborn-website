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
import type { DataPack, Gender, SpriteSource } from '../data/types.ts'

/** A Pokémon a device keeps: enough to know which of its pictures is shown. */
export interface KeptPokemon {
  species: string
  gender: Gender
}

/** What a device keeps, as far as its sprites go. */
export interface DeviceHoldings {
  /** Its characters, and those of the campaigns it hosts. */
  characters: readonly KeptPokemon[]
  /** The enemies of the encounters it keeps. */
  enemies: readonly KeptPokemon[]
}

/** A Pokémon and everything it may become: what it evolves into, then what those evolve into. */
function withEvolutions(species: string, pack: DataPack): string[] {
  const line = [species]
  for (const id of line) {
    for (const evolution of pack.species[id]?.evolutions ?? []) if (!line.includes(evolution.to)) line.push(evolution.to)
  }
  return line
}

/** The forms a fight brings (decision 383): a female form is drawn with its species' female pictures (decision 409). */
const fightFormsOf = (pack: DataPack): SpriteSource[] => Object.values(pack.forms).filter((form) => form.kind === 'fight')

/** A species and the forms a fight brings of it (decision 383): what one Pokémon of it may look like. */
function withFightForms(species: string, pack: DataPack): SpriteSource[] {
  const own = pack.species[species]
  return own ? [own, ...Object.values(pack.forms).filter((form) => form.kind === 'fight' && form.of === species)] : []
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
  /** In a fight a Pokémon is seen from the front by those it faces and from behind by its own side, in its own gender's picture. */
  const inFights = (pokemon: KeptPokemon, species: readonly string[]): void => {
    for (const looks of species.flatMap((id) => withFightForms(id, pack))) {
      for (const back of [false, true]) add(battleSpriteUrl(looks, { back, female: pokemon.gender === 'F' }))
    }
  }
  for (const character of holdings.characters) inFights(character, withEvolutions(character.species, pack))
  for (const enemy of holdings.enemies) inFights(enemy, [enemy.species])
  if (everything) for (const url of battleSpriteUrls([...Object.values(pack.species), ...fightFormsOf(pack)])) urls.add(url)
  return [...urls]
}
