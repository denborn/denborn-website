/**
 * What a campaign's look shows of the game data (decision 573): its icon is
 * an item's, a Pokémon's, or a Pokémon's sprite. A look is only shown: one
 * that names an item or a Pokémon this app's game data lacks has no icon, and
 * the unknown Pokémon's question mark stands in (decision 600).
 */
import type { DataPack, ItemData, Localized } from '../data/types.ts'
import { type CampaignIcon, type CampaignLook, ICON_KINDS } from '../shared/schema/look.ts'
import { answers } from '../shared/text/plain.ts'
import { type PokemonNow, pokemonNow } from './pokemon-now.ts'

export type IconShown = { kind: 'item'; item: ItemData } | { kind: 'pokemon' | 'sprite'; pokemon: PokemonNow }

/** What an icon draws; nothing for no icon, or for one of something the game data does not have. */
export function iconShown(icon: CampaignIcon | undefined, pack: DataPack): IconShown | undefined {
  if (!icon) return undefined
  if (icon.kind === 'item') {
    const item = pack.items[icon.item]
    return item && { kind: 'item', item }
  }
  // Its species' own picture: no form, and no gender's (decision 573's reading).
  const pokemon = pokemonNow(pack, { species: icon.species, gender: 'N' })
  return pokemon && { kind: icon.kind, pokemon }
}

/** What names no icon on the wheel of icons: the unknown Pokémon's question mark stands for the campaign. No icon is named by nothing. */
export const NO_ICON = ''

/** What names an icon on the wheel of icons: its kind, then what it is of. */
export function iconKey(icon: CampaignIcon | undefined): string {
  if (!icon) return NO_ICON
  return `${icon.kind}:${icon.kind === 'item' ? icon.item : icon.species}`
}

/** An icon a campaign may be given, as its wheel lists it. */
export interface IconOffer {
  id: string
  /** The name of the item or of the Pokémon it is of. */
  name: string
  icon: CampaignIcon
}

/**
 * The icons a campaign may be given (decision 573), in the order of their names whatever their kind, a Pokémon's icon before
 * its sprite: every item's, every Pokémon's, and every Pokémon's sprite. Narrowed to one kind, and to the names that answer
 * what is searched for.
 */
export function iconsOffered(pack: DataPack, language: keyof Localized, look: { kind?: CampaignIcon['kind'] | undefined; search: string }): IconOffer[] {
  const of = (icon: CampaignIcon, name: string): IconOffer => ({ id: iconKey(icon), name, icon })
  const all = [
    ...Object.values(pack.items).map((item) => of({ kind: 'item', item: item.id }, item.name[language])),
    ...Object.values(pack.species).flatMap((species) => [of({ kind: 'pokemon', species: species.id }, species.name[language]), of({ kind: 'sprite', species: species.id }, species.name[language])]),
  ]
  return all
    .filter((offer) => (look.kind === undefined || offer.icon.kind === look.kind) && answers(offer.name, look.search))
    .sort((a, b) => a.name.localeCompare(b.name, language) || ICON_KINDS.indexOf(a.icon.kind) - ICON_KINDS.indexOf(b.icon.kind))
}

/** A look of these parts: a place, its cutscenes, and an icon where it has one. */
export function lookOf(scene: string, icon: CampaignIcon | undefined, cutscenes: readonly string[]): CampaignLook {
  return { scene, cutscenes: [...cutscenes], ...(icon ? { icon } : {}) }
}
