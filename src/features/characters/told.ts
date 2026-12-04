import { battleBaseRow } from '../../data/sprites'
import type { DataPack, SpriteSource } from '../../data/types'
import { pokemonNow } from '../../domain/pokemon-now'
import { speciesEntry } from '../../domain/species-entry'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import type { CharacterDocument } from '../../shared/schema/character'
import type { Stored } from '../../storage/library'
import type { ShowcaseMember } from '../../ui'
import { groundTypeOf, passageOf } from '../../ui/showcase'
import { typeName } from '../sheet/shown'
import type { CardFace } from './CharacterCard'

/** What is shown of a character: its Pokémon on its ground, and its small sheet. */
export interface Told {
  member: ShowcaseMember
  face: CardFace
}

/** A Pokémon that cannot be told, for an entry that cannot be read: MissingNo. stands in its place (decision 181). */
const UNTOLD: SpriteSource = { id: 'missingno', sprite: null, femaleSprite: false }

/**
 * What is shown of a character in the den's showcase (decisions 241 and 334):
 * its Pokémon on the ground of its first type, and its card. One whose
 * species this device does not know is MissingNo., its card still telling it.
 */
export function tellCharacter(id: string, character: CharacterDocument, pack: DataPack, language: Language, messages: Messages): Told {
  const species = pokemonNow(pack, character)
  const types = species?.types ?? []
  const dead = character.condition.state === 'dead'
  return {
    member: { id, name: character.nickname, species: species ?? UNTOLD, female: character.gender === 'F', dead, passage: passageOf(dead, types), base: battleBaseRow(groundTypeOf(dead, types)) },
    face: {
      kind: 'character',
      level: character.level,
      name: character.nickname,
      species: species?.name[language] ?? character.species,
      types: types.map((type) => ({ type, text: typeName(pack, type, language) })),
      campaign: character.campaign.name,
      dead: dead ? messages.sheet.dead : undefined,
    },
  }
}

/** What is shown of a kept entry: its Pokémon and its card. One that cannot be read is MissingNo., its card saying why. */
export function tell(entry: Stored<CharacterDocument>, pack: DataPack, language: Language, messages: Messages): Told {
  if (!entry.read.ok || !speciesEntry(pack, entry.read.value.species)) {
    const said = unreadable(entry, messages.characters)
    return { member: { id: entry.id, name: said, species: UNTOLD, female: false, dead: false, passage: 'hop', base: battleBaseRow(undefined) }, face: { kind: 'said', text: said } }
  }
  return tellCharacter(entry.id, entry.read.value, pack, language, messages)
}

/** What an entry that cannot be read is called, or one whose species this device does not know. */
export function unreadable(entry: Stored<CharacterDocument>, text: Messages['characters']): string {
  return !entry.read.ok && entry.read.reason === 'newer-version' ? text.unreadableNewer : text.unreadable
}
