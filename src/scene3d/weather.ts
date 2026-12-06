/**
 * Which weather the scene shows (decisions 514 and 521): the engine's, while one holds; else the one the game master
 * gave the encounter, which for fog and hail only shows. The engine's weathers are Gen 9's own (its ids).
 */
import type { Weather } from './moods'

/** Each of the engine's weathers as the scene shows it. Extremely harsh sunlight shows as harsh sun. */
const SHOWN: Readonly<Record<string, Weather>> = {
  raindance: 'rain',
  primordialsea: 'heavy-rain',
  sunnyday: 'sun',
  desolateland: 'sun',
  sandstorm: 'sandstorm',
  snowscape: 'snow',
  hail: 'hail',
  deltastream: 'winds',
}

/** The weather shown: the engine's while it has one, the encounter's otherwise, a clear sky if neither. */
export function shownWeather(engine: string | undefined, encounter: Weather | undefined): Weather {
  return (engine === undefined ? undefined : SHOWN[engine]) ?? encounter ?? 'clear'
}
