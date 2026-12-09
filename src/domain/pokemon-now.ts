/**
 * The Pokémon a character or an enemy is, as it is: its species, in the form it
 * keeps (decision 389) or, for a female of a species the engine splits by
 * gender, that species' female form (decision 409). Its stats, its Abilities,
 * the moves it may know, what it evolves into and its picture are worked out
 * from what this gives, and the engine plays it by the name it gives. Its
 * number stays its species'; a form's name is the form's ("Alolan Vulpix").
 * A form an item held or a move known gives (decisions 389, 393 and 394) is
 * worked out from them and never kept: it changes the Pokémon's types, stats,
 * picture and name, and the engine plays it; what it may choose (its Abilities,
 * its moves) stays what the form it keeps allows.
 */
import type { ChangeFormData, DataPack, FormData, Gender, GenderFormData, ItemFormData, LifeFormData, Localized, LooksFormData, MoveFormData, SpeciesData } from '../data/types.ts'

/** What a Pokémon is told by: its species, its gender, the form it keeps, and the item it holds and the moves it knows, which may give a form. */
export interface PokemonHolder {
  species: string
  gender: Gender
  form?: string | undefined
  heldItem?: string | undefined
  moves?: readonly { id: string }[] | undefined
}

export interface PokemonNow extends SpeciesData {
  /** The engine's name for it: its species', or its form's. */
  engineSpecies: string
  /** The name of its sprites' files: its species' id, or its form's own. */
  spriteFile: string
  /** Its cell in the sheet of Pokémon icons. */
  iconCell: number
  /** The form it keeps, and that form's own name ("Alolan Form"); nothing for its species' own. */
  form?: string
  formName?: Localized
  /** The form an item it holds or a move it knows gives it, by id: never kept, worked out each time. */
  given?: string
  /** The moves the change into the form it keeps taught (decision 434): open to it whatever its level and the campaign's ruling. */
  taught?: string[]
}

/** The Abilities of a list, as a place is told: its ordinary ones (first, second) and its hidden one. */
type AbilityList = Pick<SpeciesData, 'abilities' | 'hiddenAbility'>

/**
 * An Ability kept at its place in another list (decisions 169 and 431): a hidden Ability becomes the other's hidden one,
 * a first or second its first or second; where the other has no such place, its first.
 */
export function abilityAtPlace(ability: string, from: AbilityList, to: AbilityList): string {
  const ordinary = (list: AbilityList): string[] => list.abilities.filter((other) => other !== list.hiddenAbility)
  const first = ordinary(to)[0] ?? to.abilities[0] ?? ability
  if (ability === from.hiddenAbility) return to.hiddenAbility ?? first
  return ordinary(to)[ordinary(from).indexOf(ability)] ?? first
}

/** The form an item held or a move known gives the Pokémon the engine knows by `from`. */
function givenForm(pack: DataPack, from: string, holder: PokemonHolder): ItemFormData | MoveFormData | undefined {
  return Object.values(pack.forms).find(
    (form): form is ItemFormData | MoveFormData =>
      (form.kind === 'item' && form.from === from && holder.heldItem !== undefined && form.items.includes(holder.heldItem)) ||
      (form.kind === 'move' && form.from === from && (holder.moves ?? []).some((move) => move.id === form.move)),
  )
}

/** The Ability the Pokémon has now: the one its sheet keeps, at the same place in the list of the form an item or a move gives it (decision 431). */
export function abilityNow(pack: DataPack, holder: PokemonHolder & { ability: string }): string {
  const kept = pokemonNow(pack, { species: holder.species, gender: holder.gender, form: holder.form })
  const given = kept ? givenForm(pack, kept.engineSpecies, holder) : undefined
  return kept && given ? abilityAtPlace(holder.ability, kept, given) : holder.ability
}

/** The female form of a species, when the game data has one. */
function femaleFormOf(pack: DataPack, species: string): GenderFormData | undefined {
  return Object.values(pack.forms).find((form): form is GenderFormData => form.kind === 'gender' && form.of === species)
}

/** The kinds of form a sheet keeps (decision 389): for life, of looks only, or changed into. */
export type KeptFormData = LifeFormData | LooksFormData | ChangeFormData

export const isKept = (form: FormData | undefined): form is KeptFormData => form?.kind === 'life' || form?.kind === 'looks' || form?.kind === 'change'

/**
 * The forms of a species a Pokémon may be made in, in the game data's order (decisions 389 and 431): those a sheet
 * keeps. A fused form needs its partner in a party: it is among them only where `fusions` says so, for the game
 * master's enemies.
 */
export function formsToMake(pack: DataPack, species: string, fusions: boolean): KeptFormData[] {
  return Object.values(pack.forms).filter((form): form is KeptFormData => isKept(form) && form.of === species && (fusions || !(form.kind === 'change' && form.partners !== undefined)))
}

/** A form of the species a sheet keeps. */
function keptForm(pack: DataPack, species: string, id: string | undefined): KeptFormData | undefined {
  const form = id === undefined ? undefined : pack.forms[id]
  return isKept(form) && form.of === species ? form : undefined
}

/** Nothing when the game data has no such species. A form it does not keep is not taken: the checks say so. */
export function pokemonNow(pack: DataPack, holder: PokemonHolder): PokemonNow | undefined {
  const kept = keptPokemon(pack, holder)
  const given = kept && givenForm(pack, kept.engineSpecies, holder)
  if (!kept || !given) return kept
  const now: PokemonNow = {
    ...kept,
    types: given.types,
    baseStats: given.baseStats,
    name: given.name,
    formName: given.formName,
    sprite: given.sprite,
    femaleSprite: given.femaleSprite,
    spriteFile: given.spriteFile,
    iconCell: given.iconCell,
    engineSpecies: given.id,
    given: given.id,
  }
  if (given.maxHp === undefined) delete now.maxHp
  else now.maxHp = given.maxHp
  return now
}

/** The Pokémon in the form it keeps, or its female form, before what it holds and knows. */
function keptPokemon(pack: DataPack, holder: PokemonHolder): PokemonNow | undefined {
  const base = pack.species[holder.species]
  if (!base) return undefined
  const species: PokemonNow = { ...base, engineSpecies: base.id, spriteFile: base.id, iconCell: base.num }
  const kept = keptForm(pack, holder.species, holder.form)
  if (kept) {
    // Its picture, icon and names are the form's; a form of looks only is its species in all else.
    const looks: PokemonNow = { ...species, name: kept.name, formName: kept.formName, form: kept.id, sprite: kept.sprite, femaleSprite: kept.femaleSprite, spriteFile: kept.spriteFile, iconCell: kept.iconCell }
    if (kept.kind === 'looks') return looks
    const now: PokemonNow = {
      ...looks,
      types: kept.types,
      baseStats: kept.baseStats,
      abilities: kept.abilities,
      genders: kept.genders,
      baseExp: kept.baseExp || base.baseExp,
      learnset: kept.learnset ?? base.learnset,
      earlierStages: kept.earlierStages,
      evolutions: kept.evolutions,
      engineSpecies: kept.id,
    }
    if (kept.hiddenAbility === undefined) delete now.hiddenAbility
    else now.hiddenAbility = kept.hiddenAbility
    if (kept.maxHp === undefined) delete now.maxHp
    else now.maxHp = kept.maxHp
    if (kept.kind === 'change' && kept.taught.length > 0) now.taught = kept.taught
    return now
  }
  const female = holder.gender === 'F' ? femaleFormOf(pack, holder.species) : undefined
  if (!female) return species
  const now: PokemonNow = { ...species, types: female.types, baseStats: female.baseStats, abilities: female.abilities, learnset: female.learnset, engineSpecies: female.id }
  if (female.hiddenAbility === undefined) delete now.hiddenAbility
  else now.hiddenAbility = female.hiddenAbility
  return now
}
