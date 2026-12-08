/**
 * Items of Denborn's own the engine must know, as a Pokémon holds them (decision 562): the Dynamax Stone, with which
 * its holder may Dynamax once a fight (engine/dynamax.ts). Read by Denborn's mod and by the build of the game data,
 * which checks that every held item of Denborn's own is here; so this module imports nothing.
 */
export const OWN_ENGINE_ITEMS = {
  dynamaxstone: {
    name: 'Dynamax Stone',
    num: -5620,
    gen: 9,
    /** Held like a Mega Stone (decision 562): nothing takes it from a Pokémon that can Dynamax. */
    onTakeItem(_item: unknown, holder: { baseSpecies: { cannotDynamax?: boolean } }): boolean {
      return Boolean(holder.baseSpecies.cannotDynamax)
    },
  },
} as const
