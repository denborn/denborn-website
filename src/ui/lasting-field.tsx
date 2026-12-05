import { AnimatePresence, motion } from 'motion/react'
import { DURATION, EASE } from './motion'

/** Showdown's picture of each weather, by the engine's id (its `battle.css`): a snow shows its hail's. */
const WEATHER_PICTURE: Record<string, string> = {
  sunnyday: 'weather-sunnyday', desolateland: 'weather-sunnyday', raindance: 'weather-raindance', primordialsea: 'weather-raindance',
  sandstorm: 'weather-sandstorm', hail: 'weather-hail', snow: 'weather-hail', snowscape: 'weather-hail', deltastream: 'weather-strongwind',
}
/** The weathers Showdown draws stronger: the three of the legends. */
const INTENSE = new Set(['desolateland', 'primordialsea', 'deltastream'])

export interface LastingFieldProps {
  weather: string | undefined
  terrain: string | undefined
  /** Showdown's pictures, by their id in the animations' list. */
  pictures: Readonly<Record<string, string>>
  /** Whether they slide in and out: not for a device that asks for less motion, nor with Battle Scene off (decision 476). */
  moving: boolean
}

/**
 * What lasts over a fight's field, seen on its scene (decision 473): the
 * weather's picture at half strength (nine tenths for the legends' three) and
 * the terrain's, as Pokémon Showdown lays them, both behind the Pokémon. The
 * terrain rises from the ground as it comes and sinks as it goes, the weather
 * falls from the sky and rises away. Put among a `SceneWorld`'s children,
 * before the far spot. Nothing in it is pressed or read: the plan says it.
 */
export function LastingFieldView({ weather, terrain, pictures, moving }: LastingFieldProps) {
  const terrainUrl = terrain ? pictures[`weather-${terrain}`] : undefined
  const weatherPicture = weather ? WEATHER_PICTURE[weather] : undefined
  const weatherUrl = weatherPicture ? pictures[weatherPicture] : undefined
  const transition = moving ? { duration: DURATION.slow, ease: EASE.out } : { duration: 0 }
  return (
    <>
      <AnimatePresence initial={moving}>
        {terrainUrl && (
          <motion.span
            key={terrain}
            className="dn-lasting"
            style={{ backgroundImage: `url(${terrainUrl})` }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={transition}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>
      <AnimatePresence initial={moving}>
        {weatherUrl && weather && (
          <motion.span
            key={weather}
            className="dn-lasting"
            style={{ backgroundImage: `url(${weatherUrl})`, opacity: INTENSE.has(weather) ? 0.9 : 0.5 }}
            initial={{ y: '-100%' }}
            animate={{ y: 0 }}
            exit={{ y: '-100%' }}
            transition={transition}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>
    </>
  )
}
