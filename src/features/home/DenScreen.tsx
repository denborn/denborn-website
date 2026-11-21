import type { ReactNode } from 'react'
// From the kit's own files, not its one door (src/ui/index.ts): what every visit starts from brings only the pieces it shows.
import { Screen } from '../../ui/Screen'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { type DenLight, TitleScene } from '../../ui/title-scene'
import type { Transfer } from '../../ui/transfer'
import type { CastMember } from '../../ui/wanderers'
import { useTitleAnimation } from '../options/title-animation'

/**
 * The den's name as a screen. Every page that shows it gives it this key, so
 * that it is one and the same screen from page to page: the rain goes on
 * falling while the other screen changes (decision 218).
 */
export const DEN = 'den'

export interface DenScreenProps {
  /** What the page is, for assistive technology. */
  label: string
  /** The home's title: the intro plays from the den in daylight (decision 205). */
  intro?: boolean
  /** The storm's bolts and flashes, which are the home's alone. */
  lightning?: boolean
  /** Whether the scene moves, for a page that is told so: without it, the Options' switch says (decision 206). */
  animated?: boolean | undefined
  /** Called once, when the intro reaches the storm. */
  onStorm?: (() => void) | undefined
  /** The app's name, on the scene: the home's. */
  title?: ReactNode
  /** The characters on the plain: the list of characters' and the import screen's (decisions 225 and 334). */
  cast?: readonly CastMember[]
  /** The den's light: blue on the import screen (decision 334). */
  light?: DenLight
  /** The character the blue light carries in, or into the den (decision 338). */
  transfer?: Transfer | undefined
  /** It has come down onto the den. */
  onLanded?: (() => void) | undefined
  /** It has sunk into the den. */
  onSwallowed?: (() => void) | undefined
  /** What else the screen holds, over the scene. */
  children?: ReactNode
}

/**
 * The den as a top screen. On the home it is the title screen (decisions 203
 * and 205): its intro, the storm with its lightning, the app's name. On a page
 * that has nothing of its own to show there it is the den at night, in the
 * rain, without the name, a bolt or a flash (decision 217). The rain hangs
 * with reduced motion, and with the Options' switch off (decision 206). On
 * the list of characters, they are on the plain round it (decision 225), and
 * stand still when the rain hangs. On the import screen its light is blue,
 * and carries the character being brought in (decisions 334 and 338).
 */
export function DenScreen({ label, intro = false, lightning = false, animated, onStorm, title, cast, light, transfer, onLanded, onSwallowed, children }: DenScreenProps) {
  const reduced = usePrefersReducedMotion()
  const chosen = useTitleAnimation() === 'on'
  return (
    <Screen kind="scene" label={label}>
      <TitleScene
        intro={intro}
        still={reduced || !(animated ?? chosen)}
        lightning={lightning}
        {...(onStorm ? { onStorm } : {})}
        {...(cast ? { cast } : {})}
        {...(light ? { light } : {})}
        transfer={transfer}
        onLanded={onLanded}
        onSwallowed={onSwallowed}
      >
        {title}
      </TitleScene>
      {children}
    </Screen>
  )
}
