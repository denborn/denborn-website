/**
 * Which class a Pokémon may take in a campaign, and which Pokémon a campaign
 * then offers (decisions 611, 625 and 662). A class is open to a Pokémon when
 * the campaign has it on and the Pokémon unlocks it; a form with a learnset
 * or Abilities of its own is judged on its own. Creation's steps and its
 * check both read it here.
 */
import type { DataPack } from '../data/types.ts'
import { CLASSES, type ClassId, type Learner, classesOpenTo } from '../game-rules/classes.ts'
import type { CampaignRules } from '../shared/schema/rules.ts'
import { formsToMake, pokemonNow } from './pokemon-now.ts'
import { speciesEntry } from './species-entry.ts'

type ClassRules = Pick<CampaignRules, 'classes'>

/** Of the classes a campaign has on, those this Pokémon may take, in the campaign's order. */
export function classesOpenFor(pokemon: Learner, rules: ClassRules): ClassId[] {
  return classesOpenTo(pokemon, rules.classes)
}

export type ClassProblem =
  /** A class is open to it, and it has taken none (decision 662). */
  | 'missing'
  /** The campaign does not have its class on. */
  | 'not-on'
  /** Its Pokémon does not unlock its class. */
  | 'not-unlocked'
  /** The campaign has classes on and its Pokémon unlocks none of them: such a Pokémon is not offered (decision 662). */
  | 'none-open'

/** What is wrong with a new character's class, or with its having none; nothing when it is as the campaign allows. */
export function classProblem(pokemon: Learner, id: ClassId | undefined, rules: ClassRules): ClassProblem | undefined {
  const open = classesOpenFor(pokemon, rules)
  if (id === undefined) {
    // With no class on, characters have none (decision 625).
    if (rules.classes.length === 0) return undefined
    return open.length === 0 ? 'none-open' : 'missing'
  }
  if (!rules.classes.includes(id)) return 'not-on'
  return open.includes(id) ? undefined : 'not-unlocked'
}

/**
 * Whether a campaign offers a species to its players (decision 662): with a class on, only one that can take a class
 * in some way a player may make it, in its own looks, a form it may be made in, or its female form. With none on,
 * every one.
 */
export function isOfferedByClasses(pack: DataPack, rules: ClassRules, species: string): boolean {
  // A class with no mark is open to every Pokémon.
  if (rules.classes.length === 0 || rules.classes.some((id) => CLASSES[id].marks === undefined)) return true
  const base = speciesEntry(pack, species)
  if (!base) return false
  const looks = [undefined, ...formsToMake(pack, species, false).map((form) => form.id)]
  return base.genders.some((gender) =>
    looks.some((form) => {
      const made = pokemonNow(pack, { species, gender, form })
      return made !== undefined && classesOpenFor(made, rules).length > 0
    }),
  )
}

/** Of a campaign's species, those it offers its players, in their order. */
export function speciesOfferedByClasses(pack: DataPack, rules: Pick<CampaignRules, 'species' | 'classes'>): string[] {
  return rules.species.filter((species) => isOfferedByClasses(pack, rules, species))
}
