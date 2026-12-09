/**
 * A campaign's look (decisions 573 and 594): the icon its game master gave
 * it, the cutscenes that come with its name, and the place its pages show.
 * Not a rule: changing it makes no new version of the rules.
 */
import { z } from 'zod'
import { DEFAULT_SCENE } from '../../data/battle-scene.ts'
import { assetName, dataId } from './common.ts'

/** An item's icon, a Pokémon's icon, or a Pokémon's sprite: its species' own picture. */
export const campaignIcon = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('item'), item: dataId }),
  z.object({ kind: z.literal('pokemon'), species: dataId }),
  z.object({ kind: z.literal('sprite'), species: dataId }),
])

export type CampaignIcon = z.infer<typeof campaignIcon>

/** The kinds of icon, in the order a creation code numbers them: one added later goes last. */
export const ICON_KINDS = ['item', 'pokemon', 'sprite'] as const satisfies readonly CampaignIcon['kind'][]

/** The most cutscenes a campaign has at once (decision 594): as many as a screen has corners. */
export const CUTSCENES_MAX = 4

export const campaignLook = z.object({
  /** None chosen: the den's emblem stands for the campaign. */
  icon: campaignIcon.optional(),
  /**
   * The cutscenes the app has (src/data/cutscenes.ts) that come with its name, several at once (decision 594), in the order
   * they are drawn and come in. None chosen: an empty panel. One this version of the app does not have is not drawn. A look
   * that names none, as one kept before a campaign could have several, has none.
   */
  cutscenes: z.array(assetName).max(CUTSCENES_MAX).default([]),
  /** One of a fight's places (src/scene3d/places.ts); one this version of the app does not have is shown as the forest, as an encounter's. */
  scene: assetName,
})

export type CampaignLook = z.infer<typeof campaignLook>

/** The look of a campaign nobody gave one: no icon, no cutscene, the place of an encounter that names none. */
export const DEFAULT_LOOK: CampaignLook = { cutscenes: [], scene: DEFAULT_SCENE.background }
