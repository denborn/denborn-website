/**
 * What the screens say of a class, put together from the game data and the
 * classes' words: what opens it, what it opens, what it gives.
 */
import type { DataPack, Localized } from '../../data/types.ts'
import { FEATURE_LEVELS, type FeatureId } from '../../game-rules/class-features.ts'
import { CLASSES, type ClassId, type Marks, classItems } from '../../game-rules/classes.ts'
import { FEATURE_PROPOSALS } from '../battle/feature-proposals.ts'
import { CLASS_PROPOSALS, type ClassWords, FEATURE_ABOUT } from './proposals.ts'

type Language = keyof Localized

/** The classes' words in a language. One seam: the day they are ruled, they come from the app's dictionaries. */
export function classWords(language: Language): ClassWords {
  return CLASS_PROPOSALS[language]
}

/** Names in a row, the last after "or". */
function anyOf(names: readonly string[], or: string): string {
  const last = names.at(-1) ?? ''
  return names.length < 2 ? last : `${names.slice(0, -1).join(', ')} ${or} ${last}`
}

/** Marks by their names in the game data: moves, then Abilities. */
export function markNames(marks: Marks, pack: DataPack, language: Language): string[] {
  return [...marks.moves.map((move) => pack.moves[move]?.name[language] ?? move), ...marks.abilities.map((ability) => pack.abilities[ability]?.name[language] ?? ability)]
}

/** What a Pokémon needs for a class to open: nothing for a class open to every Pokémon. */
export function conditionOf(id: ClassId, pack: DataPack, language: Language): string | undefined {
  const words = classWords(language)
  const marks = CLASSES[id].marks
  if (!marks) return undefined
  return words.conditions[id] ?? anyOf(markNames(marks, pack, language), words.or)
}

/** The moves a class opens, by name; nothing for a class that opens none. */
export function openedMoves(id: ClassId, pack: DataPack, language: Language): string | undefined {
  const names = CLASSES[id].opens.map((move) => pack.moves[move]?.name[language] ?? move)
  return names.length === 0 ? undefined : names.join(', ')
}

/** What a class gives a new character, each item by name with its count. */
export function givenItems(id: ClassId, pack: DataPack, language: Language): string {
  return classItems(id)
    .map((stack) => `${pack.items[stack.item]?.name[language] ?? stack.item} ×${stack.quantity}`)
    .join(' · ')
}

/** A class's feature as its page and a sheet tell it: the level it comes at, its name, what it does. */
export interface FeatureLine {
  id: FeatureId
  level: number
  name: string
  about: string
}

/** A class's five features, in the order of their levels. */
export function featureLines(id: ClassId, language: Language): FeatureLine[] {
  return CLASSES[id].features.map((feature, at) => ({ id: feature, level: FEATURE_LEVELS[at] ?? 0, name: FEATURE_PROPOSALS[language][feature].name, about: FEATURE_ABOUT[language][feature] }))
}
