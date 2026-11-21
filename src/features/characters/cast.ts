import type { DataPack } from '../../data/types'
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
  return entries.flatMap((entry): CastMember[] => {
    if (!entry.read.ok) return []
    const character = entry.read.value
    const species = pack.species[character.species]
    return species ? [{ id: entry.id, name: character.nickname, species, female: character.gender === 'F', dead: character.condition.state === 'dead' }] : []
  })
}
