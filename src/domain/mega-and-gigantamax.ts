/**
 * Which form a Pokémon takes when it Mega Evolves or Gigantamaxes (decisions 559 to 565), as the game data has them:
 * the Mega form its Mega Stone (or, for Rayquaza, Dragon Ascent) brings, and its Gigantamax form; and how an enemy may
 * start a fight.
 */
import type { DataPack, FightFormData, GigantamaxFormData } from '../data/types.ts'
import type { Enemy } from '../shared/schema/encounter.ts'
import { speciesEntry } from './species-entry.ts'

/** The Gigantamax form of a species or form, by its engine id; none for one that has no Gigantamax form. */
export function gigantamaxFormOf(pack: DataPack, engineSpecies: string): GigantamaxFormData | undefined {
  return Object.values(pack.forms).find((form): form is GigantamaxFormData => form.kind === 'gigantamax' && form.from === engineSpecies)
}

/** The Mega form a species or form takes holding `item`, or knowing one of `moves` (Mega Rayquaza); none when it takes none. */
export function megaFormOf(pack: DataPack, engineSpecies: string, item: string | undefined, moves: readonly string[]): FightFormData | undefined {
  return Object.values(pack.forms).find(
    (form): form is FightFormData =>
      form.kind === 'fight' &&
      form.transform?.by === 'mega' &&
      (form.from === engineSpecies || (form.alsoFrom?.includes(engineSpecies) ?? false)) &&
      ((item !== undefined && form.transform.items.includes(item)) || (form.transform.move !== undefined && moves.includes(form.transform.move))),
  )
}

/** How an enemy may start a fight besides as it is (decisions 559 and 560): Mega Evolved, Dynamaxed or Gigantamaxed, giant to the fight's end. */
export type EnemyStart = 'mega' | 'dynamax' | 'gigantamax'

interface Holder {
  species: string
  heldItem?: string | undefined
  moves: readonly { id: string }[]
}

/** A form its held item brings it into as it enters, or a fight's form it may take with the item (Primal, Ultra Burst). */
function itemFormOf(pack: DataPack, engineSpecies: string, item: string | undefined): FightFormData | undefined {
  if (item === undefined) return undefined
  return Object.values(pack.forms).find(
    (form): form is FightFormData =>
      form.kind === 'fight' && form.transform !== undefined && (form.from === engineSpecies || (form.alsoFrom?.includes(engineSpecies) ?? false)) && form.transform.items.includes(item),
  )
}

/** The form a fight may bring it into by the item it holds or a move it knows (Mega Evolution, Primal Reversion, Ultra Burst); none when it has none. */
export function transformOf(pack: DataPack, engineSpecies: string, item: string | undefined, moves: readonly string[]): FightFormData | undefined {
  return itemFormOf(pack, engineSpecies, item) ?? megaFormOf(pack, engineSpecies, item, moves)
}

/**
 * How it may start a fight, playing as `engineSpecies`, as the engine allows: Mega Evolved by the Mega Stone it holds
 * (or Dragon Ascent); giant only when nothing keeps it from Dynamaxing, which is a Mega Stone or the orb or crystal of a
 * form a fight brings, or being Zacian, Zamazenta or Eternatus; Gigantamaxed when it has a Gigantamax form too.
 */
export function possibleStarts(pack: DataPack, holder: Holder, engineSpecies: string): EnemyStart[] {
  const moves = holder.moves.map((slot) => slot.id)
  const mega = megaFormOf(pack, engineSpecies, holder.heldItem, moves) !== undefined
  const giant = !mega && !speciesEntry(pack, holder.species)?.cannotDynamax && itemFormOf(pack, engineSpecies, holder.heldItem) === undefined
  return [...(mega ? ['mega' as const] : []), ...(giant ? ['dynamax' as const] : []), ...(giant && gigantamaxFormOf(pack, engineSpecies) ? ['gigantamax' as const] : [])]
}

/** How a saved enemy starts a fight; nothing for as it is. Its G-Max Factor without its being giant is no start (`undefined` too). */
export function startOf(enemy: Pick<Enemy, 'startsAs' | 'gigantamax'>): EnemyStart | undefined {
  if (enemy.startsAs === 'mega') return 'mega'
  if (enemy.startsAs === 'giant') return enemy.gigantamax ? 'gigantamax' : 'dynamax'
  return undefined
}

/** What a saved enemy holds of a start. */
export function startFields(start: EnemyStart | undefined): Pick<Enemy, 'startsAs' | 'gigantamax'> {
  if (start === 'mega') return { startsAs: 'mega' }
  if (start === 'dynamax') return { startsAs: 'giant' }
  if (start === 'gigantamax') return { startsAs: 'giant', gigantamax: true }
  return {}
}
