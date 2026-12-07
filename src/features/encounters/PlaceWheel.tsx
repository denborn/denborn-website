import { useState } from 'react'
import { useMessages } from '../../i18n'
import type { OfferedScene } from '../../scene3d/layout'
import { SCENES } from '../../scene3d/layout'
import { ScrollingText } from '../../ui'
import { DexKey, DexLamp, DexPage, StepBar, Wheel } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { SHEET_WHEEL } from '../sheet/BagTab'
import '../session/session.css'
import '../sheet/sheet.css'

export interface PlaceWheelProps {
  /** The encounter's place. */
  chosen: OfferedScene
  /** The wheel came to rest on a place, or it was pressed: it is the encounter's place now. */
  onChoose: (place: OfferedScene) => void
  onDone: () => void
}

const isScene = (id: string): id is OfferedScene => SCENES.some((scene) => scene === id)

/**
 * Where an encounter is fought, on the Pokédex's wheel (decision 538): every place by its name, the encounter's with its
 * lamp lit. The place the wheel comes to rest on is the encounter's, and the top screen shows it; DONE, or a press on the
 * middle row, goes back to the scene's page.
 */
export function PlaceWheel({ chosen, onChoose, onDone }: PlaceWheelProps) {
  const messages = useMessages()
  const text = messages.encounters
  const still = usePrefersReducedMotion()
  const [looked, setLooked] = useState<string>(chosen)
  const rows = SCENES.map((id) => ({ id, name: text.scene.places[id] }))
  const choose = (id: string): void => {
    if (isScene(id) && id !== chosen) onChoose(id)
  }
  return (
    <DexPage
      title={text.scene.background}
      steps={<StepBar label={text.scene.background} steps={[]} current="" onStep={() => undefined} back={{ label: messages.nav.back, onBack: onDone }} />}
      foot={
        <>
          <p className="dn-dex-foot__said" role="status">
            {text.scene.places[chosen]}
          </p>
          <DexKey shape="go" onClick={onDone}>
            {text.done}
          </DexKey>
        </>
      }
    >
      <div className="dn-team-wheel">
        <Wheel
          label={text.scene.background}
          items={rows}
          centred={looked}
          onCentre={setLooked}
          onRest={choose}
          onPick={(id) => {
            choose(id)
            onDone()
          }}
          size={SHEET_WHEEL}
          empty=""
          row={(one, lit) => (
            <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
              {/* Lit for the encounter's place: said in words too, for whoever does not see it. */}
              <DexLamp on={one.id === chosen} />
              <span className="dn-dex-bar__name">{lit ? <ScrollingText text={one.name} still={still} /> : one.name}</span>
              {one.id === chosen && <span className="dn-visually-hidden">({text.scene.chosen})</span>}
            </span>
          )}
        />
      </div>
    </DexPage>
  )
}
