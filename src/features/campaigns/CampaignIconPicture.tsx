import type { DataPack } from '../../data/types'
import { iconShown } from '../../domain/campaign-look'
import type { CampaignIcon } from '../../shared/schema/look'
import { ItemIconImage, PokemonIcon, PokemonSprite } from '../../ui'

export interface CampaignIconPictureProps {
  pack: DataPack
  /** The campaign's icon; none for a campaign that has none. */
  icon: CampaignIcon | undefined
  /** DS pixels per pixel of an item's or a Pokémon's icon; a sprite is drawn at half of it, being that much larger. */
  scale?: number
}

/** The cell of the Pokémon icons' sheet that is no Pokémon's: the question mark the games show for one they do not know. */
const UNKNOWN_POKEMON = 0

/**
 * A campaign's icon (decision 573): an item's, a Pokémon's, or a Pokémon's
 * sprite, standing still. A campaign with none, or with one of something
 * this app's game data lacks, shows the unknown Pokémon's question mark
 * (decision 600), never the ball that says the app is loading. Decoration:
 * the campaign is named beside it.
 */
export function CampaignIconPicture({ pack, icon, scale = 1 }: CampaignIconPictureProps) {
  const shown = iconShown(icon, pack)
  if (!shown) return <PokemonIcon num={UNKNOWN_POKEMON} scale={scale} />
  if (shown.kind === 'item') return <ItemIconImage icon={shown.item.icon} scale={scale} />
  if (shown.kind === 'pokemon') return <PokemonIcon num={shown.pokemon.iconCell} scale={scale} />
  return <PokemonSprite species={shown.pokemon} name="" scale={scale / 2} decorative />
}
