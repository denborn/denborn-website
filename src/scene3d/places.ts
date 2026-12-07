/**
 * The places fights are fought in, in the order the game master is offered them: each read from its own file
 * (`places/<name>.json`, `place.ts`). A new place is a new file, named here.
 */
import { type Place, readPlace } from './place.ts'
import autumn from './places/autumn.json' with { type: 'json' }
import beachShore from './places/beach-shore.json' with { type: 'json' }
import beach from './places/beach.json' with { type: 'json' }
import city from './places/city.json' with { type: 'json' }
import dampCave from './places/damp-cave.json' with { type: 'json' }
import deepSea from './places/deep-sea.json' with { type: 'json' }
import desert from './places/desert.json' with { type: 'json' }
import earthyCave from './places/earthy-cave.json' with { type: 'json' }
import forest from './places/forest.json' with { type: 'json' }
import iceCave from './places/ice-cave.json' with { type: 'json' }
import lab from './places/lab.json' with { type: 'json' }
import meadow from './places/meadow.json' with { type: 'json' }
import mountain from './places/mountain.json' with { type: 'json' }
import powerPlant from './places/power-plant.json' with { type: 'json' }
import river from './places/river.json' with { type: 'json' }
import route from './places/route.json' with { type: 'json' }
import thunderPlains from './places/thunder-plains.json' with { type: 'json' }
import village from './places/village.json' with { type: 'json' }
import volcanoCave from './places/volcano-cave.json' with { type: 'json' }

/**
 * The places a game master is offered, in the order of the old backdrops (decision 268), the autumn meadow after the meadow
 * (decision 533 names those still to come), then those made from the kits dropped with the city (decision 551). A place's
 * name is its old backdrop's, so that an encounter that named one is fought there (decision 537).
 */
export const SCENES = ['forest', 'earthy-cave', 'desert', 'deep-sea', 'damp-cave', 'city', 'beach', 'beach-shore', 'meadow', 'autumn', 'ice-cave', 'mountain', 'volcano-cave', 'thunder-plains', 'route', 'river', 'lab', 'village', 'power-plant'] as const
/**
 * Candidates for a place, on the board under "To decide" only (decision 525: the owner picks each place's look): never
 * offered to a game master, and taken out once a place is ruled.
 */
export const CANDIDATES: readonly SceneName[] = []
/** A place offered to game masters. */
export type OfferedScene = (typeof SCENES)[number]
/** A place the scene can draw. While candidates are on the board, the union of an offered place and a candidate. */
export type SceneName = OfferedScene

const FILES: Readonly<Record<SceneName, unknown>> = {
  forest,
  'earthy-cave': earthyCave,
  desert,
  'deep-sea': deepSea,
  'damp-cave': dampCave,
  city,
  beach,
  'beach-shore': beachShore,
  meadow,
  autumn,
  'ice-cave': iceCave,
  mountain,
  'volcano-cave': volcanoCave,
  'thunder-plains': thunderPlains,
  route,
  river,
  lab,
  village,
  'power-plant': powerPlant,
}

/** Each place read, once: a file that is not as a place is written stops the app where it is first read, saying what is wrong. */
const PLACES = new Map([...SCENES, ...CANDIDATES].map((name) => [name, readPlace(name, FILES[name])]))

export function placeNamed(name: SceneName): Place {
  const place = PLACES.get(name)
  if (!place) throw new Error(`No place is named ${name}`)
  return place
}
