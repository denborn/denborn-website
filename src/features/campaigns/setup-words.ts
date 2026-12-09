/**
 * The parts of a campaign's making (decision 576), and the words its screens
 * share: those of the dictionaries, handed down from the screen that reads
 * them.
 */
import type { Messages } from '../../i18n/en'
import type { ChoiceFilters } from '../../shared/schema/species-choice'

/** The parts of a campaign's making, in their order along the bar. */
export const SETUP_TABS = ['infos', 'pokemon', 'character', 'objects'] as const
export type SetupTab = (typeof SETUP_TABS)[number]

/** Which side of a number the stat total is held to; `any` holds it to none. */
export type TotalSide = 'any' | NonNullable<ChoiceFilters['statTotal']>['side']

export type CampaignSetupWords = Messages['campaigns']['setup']
