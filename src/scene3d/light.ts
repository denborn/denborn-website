/**
 * The light of the hour (decisions 506 and 522): the scene's sun keeps its angle, and its colour, its strength and the
 * sky's step with the encounter's hour as Black 2 and White 2 step their light, by periods, never blended
 * (`zone_field_light_status.c:110-124`). The colours are the games' own: the first light of the outdoor areas' table
 * (`res/lighting/field/area_0.json`, read for its figures), each period ending at one of its season's change hours
 * (`game_rtc.c:11-16`) and minutes after it. Which season each place keeps is its file's, a reading to confirm (DECISIONS.md 2.2).
 */
import type { Season } from './place.ts'
import { type SceneName, placeNamed } from './places.ts'

type Rgb = readonly [number, number, number]

/** The hours the periods change at, by season (`LIGHT_CHANGE_HOURS`): spring, summer, autumn, winter. */
const CHANGE_HOURS: Readonly<Record<Season, readonly number[]>> = {
  spring: [5, 10, 17, 20, 0],
  summer: [4, 9, 19, 21, 0],
  autumn: [6, 10, 17, 20, 0],
  winter: [7, 11, 17, 19, 0],
}

/** area_0.json's periods in its order: the change hour each ends at (an index), the minutes after it, its first light's colour (0 to 31). */
const PERIODS: readonly (readonly [hour: number, minutes: number, colour: Rgb])[] = [
  [4, 0, [11, 11, 16]],
  [0, 0, [11, 11, 16]],
  [0, 30, [12, 12, 18]],
  [0, 60, [12, 12, 22]],
  [0, 240, [15, 15, 22]],
  [1, 90, [18, 18, 21]],
  [1, 120, [22, 22, 20]],
  [2, -90, [24, 22, 20]],
  [2, -60, [22, 20, 18]],
  [2, 0, [20, 18, 16]],
  [2, 60, [19, 16, 12]],
  [2, 90, [17, 13, 10]],
  [3, 0, [16, 13, 10]],
  [3, 60, [11, 12, 15]],
  [3, 180, [11, 11, 16]],
]

/** The light the games give at noon in spring, against which the scene's sun was tuned. */
const NOON: Rgb = [22, 22, 20]
const luma = ([r, g, b]: Rgb): number => 0.2126 * r + 0.7152 * g + 0.0722 * b

export interface HourLight {
  /** The light's colour, its largest channel 1. */
  colour: Rgb
  /** How bright it is against the noon the scene was made at. */
  strength: number
}

/** A place lit by a light of its own (decision 535): its colours as written, whatever the hour. */
const OWN: HourLight = { colour: [1, 1, 1], strength: 1 }

/** The games' light at an hour (0 to 23) and minute of a place's season; a place with a light of its own keeps it. */
export function lightAt(scene: SceneName, hour: number, minute = 0): HourLight {
  const place = placeNamed(scene)
  if (place.light === 'fixed') return OWN
  const hours = CHANGE_HOURS[place.season]
  const now = (hour % 24) * 60 + minute
  // A period ends at its change hour and minutes after it; one ending at midnight ends at the day's end.
  const ends = PERIODS.map(([index, minutes]) => {
    const end = (hours[index] ?? 0) * 60 + minutes
    return end <= 0 ? end + 24 * 60 : end
  })
  // The period the time is in: the one that ends soonest after it (the last ends at midnight, so there always is one).
  const soonest = Math.min(...ends.filter((end) => end > now))
  const colour = PERIODS[ends.indexOf(soonest)]?.[2] ?? NOON
  const largest = Math.max(...colour)
  return { colour: [colour[0] / largest, colour[1] / largest, colour[2] / largest], strength: luma(colour) / luma(NOON) }
}
