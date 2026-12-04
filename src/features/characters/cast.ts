import type { DataPack } from '../../data/types'
import { pokemonNow } from '../../domain/pokemon-now'
import type { CharacterDocument } from '../../shared/schema/character'
import type { Stored } from '../../storage/library'
import type { CastMember } from '../../ui/wanderers'

/**
 * The characters kept on this device as they are on the den's plain, on the
 * list of characters and on the import screen (decisions 225 and 334): each
 * that can be read and whose species this device knows, the living to walk,
 * the dead to rise in the den's light.
 */
export function castOf(entries: readonly Stored<CharacterDocument>[], pack: DataPack): CastMember[] {
  return entries.flatMap((entry): CastMember[] => (entry.read.ok ? castOfCharacters([entry.read.value], pack, entry.id) : []))
}

/**
 * Characters as they are on the den's plain, for a screen that has them
 * whole: a session's party round the den (decision 360), each under the id
 * its character has unless one is said.
 */
export function castOfCharacters(characters: readonly CharacterDocument[], pack: DataPack, id?: string): CastMember[] {
  return characters.flatMap((character): CastMember[] => {
    const species = pokemonNow(pack, character)
    return species ? [{ id: id ?? character.id, name: character.nickname, species, female: character.gender === 'F', dead: character.condition.state === 'dead' }] : []
  })
}
