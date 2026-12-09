import { describe, expect, it } from 'vitest'
import type { DataPack, SpeciesData } from '../../data/types'
import { NO_FILTERS } from '../../domain/species-choice'
import { testPack, testRules } from '../../domain/test-pack'
import { CAMPAIGN_SCHEMA_VERSION, type CampaignDocument } from '../../shared/schema/campaign'
import { DEFAULT_LOOK } from '../../shared/schema/look'
import { type CampaignDraft, addsVersion, campaignFrom, draftOf, hasChanges } from './campaign-draft'

const base = testPack.species.sparkmouse
if (!base) throw new Error('The test pack lost its first species')
const made = (id: string, num: number): SpeciesData => ({ ...base, id, num, name: { en: id, fr: id } })

/** Two Pokémon of the first generation, one of the second and one of the third. */
const pack: DataPack = { ...testPack, species: { pup: made('pup', 1), hound: made('hound', 2), mouse: made('mouse', 160), frog: made('frog', 260) } }

/** A campaign as the device keeps one made before the way its Pokémon were chosen was remembered. */
const older = (species: string[]): CampaignDocument => ({
  kind: 'denborn.campaign',
  schemaVersion: CAMPAIGN_SCHEMA_VERSION,
  id: 'campaign-0001',
  revision: 3,
  dataPackVersion: 'test-pack',
  name: 'Dawn Patrol',
  look: DEFAULT_LOOK,
  rulesHistory: [testRules({ species })],
  characters: [],
  encounters: [],
})

const withGenerations = (draft: CampaignDraft, generations: number[]): CampaignDraft => ({ ...draft, species: { ...draft.species, filters: { ...draft.species.filters, generations } } })

describe('a campaign made when the game data had only the first generation, changed since (decision 602)', () => {
  const campaign = older(['pup', 'hound'])

  it('opens on that generation chosen, with nothing to save', () => {
    const draft = draftOf(campaign, pack)
    expect(draft.species).toEqual({ filters: { ...NO_FILTERS, generations: [1] } })
    expect(hasChanges(draft, campaign, pack)).toBe(false)
    expect(campaignFrom(draft, campaign, pack, () => 'unused')).toBe(campaign)
  })

  it('gains a version of its rules with the Pokémon of every generation chosen afterwards', () => {
    const draft = withGenerations(draftOf(campaign, pack), [1, 2, 3])
    expect(addsVersion(draft, campaign, pack)).toBe(true)
    const kept = campaignFrom(draft, campaign, pack, () => 'unused')
    expect(kept?.rulesHistory.map((rules) => rules.version)).toEqual([1, 2])
    expect(kept?.rulesHistory.at(-1)?.species).toEqual(['pup', 'hound', 'mouse', 'frog'])
    // The rules before it are still those characters were made with.
    expect(kept?.rulesHistory[0]?.species).toEqual(['pup', 'hound'])
  })

  it('opens on its Pokémon picked by hand when it has only some of a generation', () => {
    expect(draftOf(older(['pup']), pack).species).toEqual({ filters: NO_FILTERS, handpick: ['pup'] })
  })
})
