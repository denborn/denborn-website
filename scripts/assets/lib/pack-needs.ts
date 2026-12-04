/**
 * The battle sprites of Generations 6 to 9 by the names of their files, as
 * Showdown names its own (decision 388): each Pokémon, the forms a fight
 * brings of it, and its female picture or form. Which of them the pack gives
 * is decided against Showdown's set by whoever asks.
 */
import { Dex, type Species } from '@pkmn/dex'
import { type FightFormRuling, fightForms } from '../../data/lib/forms.ts'
import type { PackNeed } from './pack-sprites.ts'

/** The first National Pokédex number of Generation 6: decision 388 is for the Pokémon from here on. */
const FIRST_OF_SIX = 650

/** The sprites of the playable Pokémon of Generations 6 to 9: their own, their forms', their females'. */
export function generationSixNeeds(playable: readonly Species[], ruled: Readonly<Record<string, FightFormRuling>>): PackNeed[] {
  const later = playable.filter((entry) => entry.num >= FIRST_OF_SIX)
  const own = later.map((entry): PackNeed => ({ file: entry.id, num: entry.num, species: entry.id, forme: entry.baseForme, female: false }))
  // A female picture, or the female form of a Pokémon the engine splits by gender (decision 409): named as Showdown names both.
  // Only the form's is a must: most Pokémon have no female picture.
  const split = (entry: Species): boolean => entry.gender === 'M' && (entry.otherFormes ?? []).some((name) => Dex.species.get(name).forme === 'F')
  const females = later.map((entry): PackNeed => ({ file: `${entry.id}-f`, num: entry.num, species: entry.id, forme: 'F', female: true, optional: !split(entry) }))
  const forms = fightForms(Dex.species.all(), new Set(playable.map((entry) => entry.id)), ruled)
    .filter(({ entry }) => entry.num >= FIRST_OF_SIX)
    .map(({ entry, of, spriteFile }): PackNeed => ({ file: spriteFile, num: entry.num, species: of, forme: entry.forme, female: false }))
  return [...own, ...females, ...forms]
}
