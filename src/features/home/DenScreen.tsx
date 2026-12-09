import { type ReactNode, useEffect } from 'react'
import { sound } from '../../sound/sound'
// From the kit's own files, not its one door (src/ui/index.ts): what every visit starts from brings only the pieces it shows.
import { Screen } from '../../ui/Screen'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import type { Sky } from '../../ui/sky'
import { type DenLight, type DenWeather, TitleScene } from '../../ui/title-scene'
import type { Transfer } from '../../ui/transfer'
import type { Evolution } from '../../ui/evolution-show'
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
  /** The den's light: blue on the import screen (decision 334), red while a session is joined (decision 357), raging over the campaigns (decision 572). */
  light?: DenLight
  /** Rain, or none: a session's waiting room is dry (decision 358). */
  weather?: DenWeather
  /** The light of the hour over the plain (decision 358); the storm's night when left out. */
  sky?: Sky | undefined
  /** How many walk on the plain at once: a session's whole party (decision 360). */
  stage?: number | undefined
  /** One of those on the plain evolves, and the den plays it (decisions 366 and 375). */
  evolution?: Evolution | undefined
  /** It has changed form, or could not be played. */
  onEvolved?: (() => void) | undefined
  /** What the page lays on the ground round the den: a joined session's halos (decision 357). */
  ground?: ReactNode
  /** What covers the whole scene: the burst of a session being reached (decision 358). */
  cover?: ReactNode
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
 * and carries the character being brought in (decisions 334 and 338). While a
 * session is joined its light is red, and once it is reached the den is dry,
 * lit by the hour, the party round it (decisions 357, 358 and 360). Over the
 * campaigns it rages (decision 572).
 */
const thunder = (): void => sound.cue({ cue: 'thunder' })

export function DenScreen(props: DenScreenProps) {
  const { label, intro = false, lightning = false, animated, onStorm, title, cast, light, transfer, onLanded, onSwallowed, children } = props
  const { weather, sky, stage, evolution, onEvolved, ground, cover } = props
  const reduced = usePrefersReducedMotion()
  const chosen = useTitleAnimation() === 'on'
  const still = reduced || !(animated ?? chosen)
  // The storm of the title and the home is heard (decision 459): its rain while it falls, a thunder at each bolt. The den behind
  // another page, which has no lightning, stays silent; raging over the campaigns, each of its bolts is heard too (decision 591).
  const storm = lightning && !still
  const heard = storm || (light === 'rage' && !still)
  useEffect(() => {
    if (!storm) return
    sound.rain(true)
    return () => sound.rain(false)
  }, [storm])
  return (
    <Screen kind="scene" label={label}>
      <TitleScene
        intro={intro}
        still={still}
        lightning={lightning}
        onStrike={heard ? thunder : undefined}
        {...(onStorm ? { onStorm } : {})}
        {...(cast ? { cast } : {})}
        {...(light ? { light } : {})}
        transfer={transfer}
        onLanded={onLanded}
        onSwallowed={onSwallowed}
        {...(weather ? { weather } : {})}
        sky={sky}
        stage={stage}
        evolution={evolution}
        onEvolved={onEvolved}
        ground={ground}
        cover={cover}
      >
        {title}
      </TitleScene>
      {children}
    </Screen>
  )
}
