/**
 * Which cries a device keeps ahead for offline use (decision 457): those of
 * the Pokémon it plays, as its sprites are (sprite-needs.ts); any other cry
 * is kept the first time it is heard. Pure: the documents, the game data and
 * the list of cries are handed in.
 */
import type { DataPack } from '../data/types.ts'
import { type DeviceHoldings, looksKept } from './sprite-needs.ts'

/** The cries' addresses, each once, in the order the sprites of the same Pokémon are fetched. */
export function criesToKeep(pack: DataPack, holdings: DeviceHoldings, cries: Readonly<Record<string, string>>): string[] {
  return [...new Set(looksKept(pack, holdings).flatMap(({ looks }) => cries[looks.id] ?? []))]
}
