/**
 * The weather a game master can give an encounter (decisions 521 and 524). Those that change the fight are the engine's
 * own Gen 9 weathers, started with the fight, lasting it whole, and coming back when a move's weather ends; snow is Gen
 * 9's Snow. Hail and fog only show: Gen 9 has no hail, and no weather is fog.
 */
export const ENCOUNTER_WEATHERS = ['rain', 'heavy-rain', 'sun', 'sandstorm', 'snow', 'winds', 'hail', 'fog'] as const
export type EncounterWeather = (typeof ENCOUNTER_WEATHERS)[number]

/** The engine's weather each one that changes the fight starts; none for those that only show. */
const ENGINE: Readonly<Partial<Record<EncounterWeather, string>>> = {
  rain: 'raindance',
  'heavy-rain': 'primordialsea',
  sun: 'sunnyday',
  sandstorm: 'sandstorm',
  snow: 'snowscape',
  winds: 'deltastream',
}

/** The engine's id of the weather an encounter starts under, when it changes the fight. */
export const engineWeatherOf = (weather: EncounterWeather | undefined): string | undefined => (weather === undefined ? undefined : ENGINE[weather])

/** Whether it changes the fight: the game master's list marks these with an asterisk (decision 521). */
export const changesTheFight = (weather: EncounterWeather): boolean => ENGINE[weather] !== undefined

/** The engine weathers an encounter may start under. */
export const ENGINE_ENCOUNTER_WEATHERS: ReadonlySet<string> = new Set(Object.values(ENGINE))
