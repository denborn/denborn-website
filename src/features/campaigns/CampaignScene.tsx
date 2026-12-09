import { DEFAULT_HOUR } from '../../data/battle-scene'
import { useMessages } from '../../i18n'
import { placeOf } from '../../scene3d/layout'
import type { CampaignLook } from '../../shared/schema/look'
import { CampaignCutIn } from '../../ui'
import { FightScene } from '../../ui/fight-scene'

/** The name of a campaign's top screen: the same screen from one of its pages to the next, whatever the address. */
export const CAMPAIGN_TOP = 'campaign'

export interface CampaignSceneProps {
  /** Tells one campaign from another: another one's cutscenes and title come in anew. */
  id: string
  name: string
  look: CampaignLook
  /** Nothing moves: the cutscene and the title are there at once. */
  still: boolean
}

/**
 * A campaign's top screen (decisions 573 and 576): the place its pages show,
 * as a fight draws it, in the middle of the day under a clear sky, and over
 * it its cutscenes and its title. A campaign with no cutscene has the empty
 * panel; one with no name yet has no title. A cutscene chosen comes in as a
 * campaign's does, and one taken off goes.
 */
export function CampaignScene({ id, name, look, still }: CampaignSceneProps) {
  const places = useMessages().encounters.scene.places
  const place = placeOf(look.scene)
  return (
    <>
      <FightScene place={place} hour={DEFAULT_HOUR} weather="clear" label={places[place]} />
      <CampaignCutIn shown={{ id, name, cutscenes: look.cutscenes }} still={still} />
    </>
  )
}
