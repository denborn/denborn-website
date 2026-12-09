import { useMessages } from '../../i18n'
import type { OfferedScene } from '../../scene3d/layout'
import { SCENES } from '../../scene3d/layout'
import { WheelPage } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'

export interface PlaceWheelProps {
  /** The place chosen. */
  chosen: OfferedScene
  /** The wheel came to rest on a place, or it was pressed: it is the place now. */
  onChoose: (place: OfferedScene) => void
  onDone: () => void
}

const isScene = (id: string): id is OfferedScene => SCENES.some((scene) => scene === id)

/**
 * Where an encounter is fought, or the place a campaign's pages show, on the
 * Pokédex's wheel (decisions 538 and 573): every place by its name, the one
 * chosen with its lamp lit. The place the wheel comes to rest on is the one
 * chosen, and the top screen shows it; DONE, or a press on the middle row,
 * goes back.
 */
export function PlaceWheel({ chosen, onChoose, onDone }: PlaceWheelProps) {
  const messages = useMessages()
  const text = messages.encounters
  const still = usePrefersReducedMotion()
  return (
    <WheelPage
      title={text.scene.background}
      rows={SCENES.map((id) => ({ id, name: text.scene.places[id] }))}
      chosen={chosen}
      onChoose={(id) => {
        if (isScene(id)) onChoose(id)
      }}
      onDone={onDone}
      words={{ back: messages.nav.back, done: text.done, chosen: text.scene.chosen }}
      still={still}
    />
  )
}
