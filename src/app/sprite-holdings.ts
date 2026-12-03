/**
 * What this device keeps, as far as its battle sprites go (decision 385,
 * pwa/sprite-needs.ts): read from its library. A document that cannot be
 * read counts for nothing here; the screens that list it say so.
 */
import type { DeviceHoldings } from '../pwa/sprite-needs'
import type { CampaignDocument } from '../shared/schema/campaign'
import type { CharacterDocument } from '../shared/schema/character'
import type { Stored } from '../storage/library'

/** The part of the library the holdings are read from. */
export interface KeptDocuments {
  characters: () => Stored<CharacterDocument>[]
  campaigns: () => Stored<CampaignDocument>[]
}

const readable = <T>(entries: readonly Stored<T>[]): T[] => entries.flatMap((entry) => (entry.read.ok ? [entry.read.value] : []))

export function holdingsOf(library: KeptDocuments): DeviceHoldings {
  const campaigns = readable(library.campaigns())
  return {
    // A game master's device keeps the characters that joined its campaigns, and plays their fights.
    characters: [...readable(library.characters()), ...campaigns.flatMap((campaign) => campaign.characters)],
    enemies: campaigns.flatMap((campaign) => campaign.encounters.flatMap((encounter) => encounter.enemies)),
  }
}
