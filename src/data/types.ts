/**
 * The shape of the game data pack.
 *
 * The pack is generated when the app is built (scripts/data/build-datapack.ts)
 * from the pinned engine packages and the pinned PokéAPI tables. Ids are
 * Showdown's ids: lower-case, no spaces or punctuation. They never change, so
 * saves refer to them; names and descriptions are for display only.
 */
import type { BagEffect } from '../game-rules/bag-effects.ts'
import type { LearnsetEntry } from '../game-rules/learnset.ts'
import type { StatId } from '../game-rules/stats.ts'

export type { StatId }

export interface Localized {
  en: string
  fr: string
}

export type Gender = 'M' | 'F' | 'N'

/** One thing an evolution asks for (decisions 7, 379 to 382 and 396 to 408). */
export type EvolutionNeed =
  /** The level from which the evolution is offered. */
  | { need: 'level'; level: number }
  /** One of the item in the character's own Bag, which the evolution spends: a stone, the Linking Cord, the Soothe Bell, what the games want held. */
  | { need: 'item'; item: string }
  /** A move the character has among its own. */
  | { need: 'move'; move: string }
  /** Its own Attack against its own Defense, as its sheet gives them. */
  | { need: 'stats'; attack: 'above' | 'below' | 'equal' }
  /** A species another member of the session's party is. */
  | { need: 'teammate'; species: string }
  /** A move of this type among the character's own, the type as a species' or a move's (`Fairy`). */
  | { need: 'moveType'; type: string }
  /** Another member of the session's party of this type. */
  | { need: 'teammateType'; type: string }
  /** One of these items from the character's own Bag, the one its player picks, which the evolution spends. */
  | { need: 'anyItem'; items: string[] }
  /** Pokédollars of the character's own, which the evolution spends. */
  | { need: 'money'; amount: number }
  /** A move the character has used itself so many times in fights, as its sheet counts them. */
  | { need: 'moveUses'; move: string; uses: number }
  /** Its Ability is this one, or (`has: false`) any other (decision 424). */
  | { need: 'ability'; ability: string; has: boolean }
  /** Its nature is one of these; any, in a campaign that makes every Pokémon neutral (decision 425). */
  | { need: 'nature'; natures: string[] }
  /** So many critical hits of its own in one fight, which its sheet keeps once reached (decision 428). */
  | { need: 'fightCrits'; crits: number }
  /** Its HP so far below its maximum, and it not down (decision 429). */
  | { need: 'hpLost'; hp: number }
  /** So much HP of recoil taken in fights, as its sheet counts it (decision 430). */
  | { need: 'recoilTaken'; hp: number }

export interface Evolution {
  /** The species it evolves into. */
  to: string
  /** The form of that species it evolves into, when it is one (decisions 392, 424 to 427): an Alolan Raichu, a Midnight Lycanroc. */
  form?: string
  /** Everything it asks for: the character evolves once every need is met. */
  needs: EvolutionNeed[]
  /** The look the item it spends gives, by item (decision 427): the Sweet an Alcremie is topped with. */
  looks?: Record<string, string>
}

export interface SpeciesData {
  id: string
  /** National Pokédex number. */
  num: number
  name: Localized
  types: string[]
  baseStats: Record<StatId, number>
  /** Its HP, for a species that has the same HP at any level and with any points (Shedinja's 1). */
  maxHp?: number
  /** Every Ability the species can have, Hidden Ability included. */
  abilities: string[]
  hiddenAbility?: string
  /** The genders a Pokémon of this species can be. */
  genders: Gender[]
  /** Share of males and females; absent for single-gender and genderless species. */
  genderRatio?: { M: number; F: number }
  /** Base EXP yield, for the reward default. */
  baseExp: number
  /** Showdown's tags, such as "Sub-Legendary" or "Mythical", for the GM's species filters. */
  tags: string[]
  /** The engine never lets it Dynamax, nor any form of it (Zacian, Zamazenta, Eternatus). */
  cannotDynamax?: true
  /** Earlier stages, nearest first. Stages from later generations are listed too: they only feed the learnset. */
  earlierStages: string[]
  /** Evolutions into other playable species. */
  evolutions: Evolution[]
  /** The species' moves with those of its earlier stages. */
  learnset: LearnsetEntry[]
  /**
   * The set its battle sprites come from: Gen 5 animated when Showdown has
   * them, otherwise its 3D-styled animated set, otherwise none (the name is
   * shown instead).
   */
  sprite: SpriteSet | null
  /** Whether that set has a separate female sprite. */
  femaleSprite: boolean
}

/**
 * Showdown's sets of battle sprites: its Gen 5 animations, its later 3D-style ones (a species of Generations 1 to 5 the
 * first lacks), and its Gen 5 still pictures, for a form nothing animates (decision 421).
 */
export type SpriteSet = 'gen5ani' | 'ani' | 'gen5'

/** What finds a Pokémon's battle sprites: the set they are in, and the name of their files there. */
export interface SpriteSource {
  id: string
  sprite: SpriteSet | null
  /** Whether that set has a separate female sprite. */
  femaleSprite: boolean
  /** The name of its sprites' files where it is not its id: a form's. Never worked out from the id. */
  spriteFile?: string
}

/** What every form has: a form is not a species (decision 389), and goes by its species' number. */
interface FormBase extends SpriteSource {
  /** The species it is a form of, whose National Pokédex number it has. */
  of: string
  num: number
  /** What the Pokémon is called in this form ("Alolan Vulpix"), and the form's own name ("Alolan Form"), as the games' data has them. */
  name: Localized
  formName: Localized
  types: string[]
  baseStats: Record<StatId, number>
  spriteFile: string
  /** Its cell in the sheet of Pokémon icons: its own, or its species' where the sheet has none of its own. */
  iconCell: number
}

/** All a form a Pokémon may be has of its own: what it is, as a species is. */
interface FormPokemon {
  /** Its HP, when it has the same HP at any level and with any points. */
  maxHp?: number
  abilities: string[]
  hiddenAbility?: string
  genders: Gender[]
  baseExp: number
  /** Its moves with those of the Pokémon it learns from (the engine's chain); none when they are its species' own. */
  learnset?: LearnsetEntry[]
  /** Its earlier stages, nearest first: species or forms. */
  earlierStages: string[]
  evolutions: Evolution[]
}

/** A form a Pokémon is for life (decision 389): chosen at creation, never changed but by evolving. */
export interface LifeFormData extends FormBase, FormPokemon {
  kind: 'life'
}

/**
 * A form that only looks different (the engine's `cosmeticFormes`): for life,
 * and in all but its picture and name its species.
 */
export interface LooksFormData extends FormBase {
  kind: 'looks'
  evolutions: Evolution[]
}

/**
 * A form that can be changed (decisions 389, 393 and 395): from the session's
 * screen, or by the game master's offer; a fusion only with its partner in the
 * party.
 */
export interface ChangeFormData extends FormBase, FormPokemon {
  kind: 'change'
  /** The Pokémon it is changed from: its species, or a form for life (Cosplay Pikachu). */
  from: string
  /** The species one of which must be in the party, for a fusion (decision 393). */
  partners?: string[]
  /** The moves the change into it teaches, offered at once (decisions 391 and 434): Wash Rotom's Hydro Pump. */
  taught: string[]
  /** The moves going back from it to the Pokémon it is changed from teaches (decision 434): Rotom's Thunder Shock. */
  taughtBack: string[]
}

/** A form an item held gives (decision 389): it follows the item. */
export interface ItemFormData extends FormBase, FormPokemon {
  kind: 'item'
  from: string
  /** The items of the game data that give it, any one held. */
  items: string[]
}

/** A form a move known gives (decision 393): it follows the move. */
export interface MoveFormData extends FormBase, FormPokemon {
  kind: 'move'
  from: string
  move: string
}

/**
 * A form a Pokémon takes inside a fight and nowhere else (decision 383): one
 * its Ability or a move brings, or the fight itself; or a Mega Evolution, a
 * Primal Reversion or an Ultra Burst, by an item held or a move known
 * (decisions 559 to 566). A fight shows it, with its own picture, types and
 * stats; nobody is created as one.
 */
export interface FightFormData extends FormBase {
  kind: 'fight'
  /** The Pokémon it is taken from: its species, or a form (Galarian Darmanitan's Zen Mode). */
  from: string
  /** The others it may be taken from, where there are several (Ultra Necrozma from either fusion). */
  alsoFrom?: string[]
  /** How it is taken, for a Mega Evolution, a Primal Reversion or an Ultra Burst: the items of the game data that bring it, any one held, or the move known that does (Mega Rayquaza's Dragon Ascent). */
  transform?: { by: 'mega' | 'primal' | 'ultra'; items: string[]; move?: string }
}

/**
 * What a Dynamax shows of a Pokémon with the G-Max Factor (decisions 559 and
 * 563): its Gigantamax picture, while it is giant. Its types and stats are
 * those of the Pokémon it is of; its G-Max Move takes the place of the Max Move
 * of that move's type.
 */
export interface GigantamaxFormData extends FormBase {
  kind: 'gigantamax'
  /** The Pokémon it is of: its species, or a form for life (Low Key Toxtricity, Rapid Strike Urshifu). */
  from: string
  /** Its G-Max Move. */
  move: string
}

/**
 * A form only the game master's enemies are (decision 567): Eternamax
 * Eternatus, drawn giant all fight. Nobody is created as one.
 */
export interface EnemyFormData extends FormBase, FormPokemon {
  kind: 'enemy'
}

/**
 * The female form of a species the engine splits by gender (decision 409):
 * a female of that species is this form, with its own Abilities, stats and
 * moves. It follows the gender and is never chosen; its pictures are its
 * species' female ones.
 */
export interface GenderFormData extends FormBase {
  kind: 'gender'
  gender: 'F'
  abilities: string[]
  hiddenAbility?: string
  /** Its moves with those of its species' earlier stages. */
  learnset: LearnsetEntry[]
}

/** A form that is all a Pokémon is, with data of its own. */
export type FullFormData = LifeFormData | ChangeFormData | ItemFormData | MoveFormData

export type FormData = LooksFormData | FullFormData | FightFormData | GenderFormData | GigantamaxFormData | EnemyFormData

export interface MoveData {
  id: string
  name: Localized
  description: Localized
  type: string
  category: 'Physical' | 'Special' | 'Status'
  /** 0 for moves without a fixed power. */
  power: number
  /** `true` for moves that never miss. */
  accuracy: number | true
  /** Base PP, before any PP Up. */
  pp: number
  /** True when PP Ups cannot raise this move's PP. */
  fixedPp: boolean
  priority: number
  /** How the move picks its target, in the engine's vocabulary. */
  target: string
  /** True when a GM can pick this move for the common-move supplement (decision 71). */
  supplement: boolean
}

export interface AbilityData {
  id: string
  name: Localized
  description: Localized
}

export type ItemIcon = { from: 'showdown'; index: number } | { from: 'pokeapi'; file: string }

export interface ItemData {
  id: string
  name: Localized
  description: Localized
  icon: ItemIcon
  /** True when a Pokémon can hold it (Showdown's items, Berries included). */
  holdable: boolean
  berry: boolean
  /** What it does when used from the Bag, in battle or outside. */
  bag?: BagEffect
  /** True when using it from the Bag does not use it up (the flutes). */
  reusable?: true
  /** PP Ups it gives to one move when used outside battle: 1 for PP Up, 3 for PP Max. */
  ppUps?: number
  /** True when an evolution spends it. */
  evolution?: true
  /** True when using it outside a fight gives a Pokémon that can Gigantamax the G-Max Factor for good (decision 563): Max Soup. */
  gmaxFactor?: true
}

export interface NatureData {
  id: string
  name: Localized
  /** Stat raised by 10% and stat lowered by 10%; both absent for a neutral nature. */
  plus?: StatId
  minus?: StatId
}

export interface TypeData {
  id: string
  name: Localized
  /** Damage multiplier of a move of this type against each defending type. Types not listed take ×1. */
  against: Record<string, number>
}

export interface DataPack {
  /** Stored in every save: a save made with another pack says so instead of being read as if nothing changed. */
  version: string
  sources: {
    engine: string
    pokeapi: string
  }
  species: Record<string, SpeciesData>
  /** The forms of the species, by the form's own id: those a fight brings, and the female ones (decisions 383 and 409). */
  forms: Record<string, FormData>
  moves: Record<string, MoveData>
  abilities: Record<string, AbilityData>
  items: Record<string, ItemData>
  natures: Record<string, NatureData>
  types: Record<string, TypeData>
  statNames: Record<StatId, Localized>
}
