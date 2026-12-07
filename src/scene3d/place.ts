/**
 * A place fights are fought in (decisions 513 to 515, 525 and 533), as data: what of the kit stands where round the games'
 * two grounds, the colours of its clear noon, the season whose hours light it, its ground and its relief. Read from
 * `places/*.json` and refused when wrong (`readPlace`): the scene knows no place by name. Where each thing stands and every
 * colour are Denborn's own, proposals ruled on the board.
 */
import { z } from 'zod'

const colour = z.string().regex(/^#[0-9a-f]{6}$/, 'a colour is written #rrggbb')
/** A model of the kit, by its file's name. */
const model = z.string().regex(/^([a-z-]+\/)?[A-Za-z0-9_]+$/, 'a model is named as its file, after its kit and a slash when not the nature kit\'s')
const pair = z.tuple([z.number(), z.number()])

/** Grass.png's four colour columns, a blade's colour (`layout.ts`). */
export const GRASS_COLOURS = ['yellow', 'green', 'orange', 'light'] as const
export type GrassColour = (typeof GRASS_COLOURS)[number]

/** The seasons whose hours the light of the hour changes at (`light.ts`). */
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const
export type Season = (typeof SEASONS)[number]

/** What a weather makes fall or blow. */
const particles = z.object({
  kind: z.enum(['rain', 'hail', 'snow', 'sand', 'leaves']),
  count: z.number().int().min(0),
  /** World units a second. */
  speed: z.number(),
  drift: z.number(),
  /** In DS pixels. */
  size: z.number(),
  /** Seconds of motion a streak shows. */
  streak: z.number(),
  opacity: z.number(),
  colours: z.tuple([colour, colour]),
})
export type Particles = z.infer<typeof particles>

/** How a place looks in a weather: the sky, the sun, the haze, the floor's colours, the wind, and what falls or blows. Colours are sRGB. */
const mood = z.object({
  zenith: colour,
  horizon: colour,
  sun: colour,
  sunPower: z.number(),
  hemiSky: colour,
  hemiGround: colour,
  hemi: z.number(),
  /** The haze's colour; the horizon's when none. */
  haze: colour.optional(),
  hazeDensity: z.number(),
  cover: z.number(),
  cirrus: z.number(),
  cloud: colour,
  cloudShade: colour,
  cloudSpeed: z.number(),
  grassA: colour,
  grassB: colour,
  grassDry: colour,
  dirt: colour,
  dirtDark: colour,
  wind: z.number(),
  /** How many wind lines run at once. */
  lines: z.number(),
  shafts: z.number(),
  bloom: z.number(),
  saturation: z.number(),
  contrast: z.number(),
  tint: z.tuple([z.number(), z.number(), z.number()]),
  exposure: z.number(),
  wet: z.number(),
  snow: z.number(),
  particles: particles.optional(),
})
export type Mood = z.infer<typeof mood>

const placeSchema = z
  .object({
    /**
     * Its light: the hour's, as the games light their outdoor backgrounds (decisions 506 and 522), or one of its own whatever the
     * hour, as they light their caves (decision 535): its mood as written.
     */
    light: z.enum(['hour', 'fixed']),
    /** The season whose hours its light of the hour changes at (decision 522; which season a place keeps is a reading, DECISIONS.md 2.2). */
    season: z.enum(SEASONS),
    /** Its clear noon, which every weather is made from (`moods.ts`). */
    clear: mood,
    /** The two colours of the leaves a weather of winds blows. */
    windLeaves: z.tuple([colour, colour]),
    /** A tree's or a bush's leaves, when the place gives it no colour: by how its model's name starts, `*` for any other. */
    leaves: z.record(z.string(), colour).refine((leaves) => '*' in leaves, 'the leaves need a colour for any other model, under *'),
    /** The texture a surface of the kit is drawn with here, in the place of its own. */
    textures: z.record(z.string(), z.string().regex(/^[A-Za-z0-9_]+\.png$/)),
    /** Its ground: whether the wind draws ripples in it, as in sand. */
    ground: z.object({ sand: z.boolean() }).strict(),
    /**
     * The hills far from the field: their height, base plus amount times a fractal noise of x and z scaled so, ridged or not,
     * rising from a distance of the field's middle (34 when not said; never so near that a ground is not flat).
     */
    relief: z.object({ base: z.number(), amount: z.number(), scale: pair, ridged: z.boolean(), from: z.number().min(24).max(100).optional() }).strict(),
    /** A sea or a lake where the floor goes below its surface: the surface's height, its colour where shallow and where deep, its foam at the shore. */
    water: z.object({ level: z.number().max(0), shallow: colour, deep: colour, foam: colour }).strict().optional(),
    /** The dirt path through both grounds and beyond, as points on the floor (x, z); its half-width, 0 for none drawn. */
    path: z.array(pair).min(3),
    pathWidth: z.number().min(0),
    /** The dirt round each ground: its radius. */
    clearing: z.number().positive(),
    /** Whether stones are laid along the path from the foe's ground on. */
    pathStones: z.boolean(),
    /** Whether pebbles lie along the dirt's edge (none on a floor that is built). */
    pebbles: z.boolean(),
    /** The seed its scattered things and their turns are drawn from: the same place every time. */
    seed: z.number().int(),
    /**
     * What stands where by hand: a model, where the default camera sees it (degrees left of its view, distance), its scale, its
     * leaves' colour; or the same written out, with the turn a building or a prop that must face the field keeps (degrees
     * about the vertical; drawn at random otherwise) and how high above the ground it stands (a storey, a roof).
     */
    placed: z.array(
      z.union([
        z.tuple([model, z.number(), z.number().positive(), z.number().positive(), colour.optional()]),
        z.object({ model, yaw: z.number(), distance: z.number().positive(), scale: z.number().positive(), tint: colour.optional(), turn: z.number().optional(), rise: z.number().positive().optional() }).strict(),
      ]),
    ),
    /** The far tree line: which trees in turn, with their leaves' colour, how many, and how high in world units. */
    treeLine: z
      .object({
        trees: z.array(z.tuple([model, colour.optional()])).min(1),
        count: z.number().int().min(0),
        height: pair,
      })
      .strict(),
    /** The grass and small plants, in clumps: how many clumps, and each model with its weight and its blade's colour. */
    grass: z
      .object({
        clusters: z.number().int().min(0),
        kinds: z.array(z.tuple([model, z.number().positive(), z.enum(GRASS_COLOURS).optional()])).min(1),
      })
      .strict(),
  })
  .strict()
export type Place = z.infer<typeof placeSchema>

/** A place's file read, or refused with what is wrong in it and the file's name. */
export function readPlace(name: string, data: unknown): Place {
  const read = placeSchema.safeParse(data)
  if (!read.success) throw new Error(`The place ${name} is not as a place is written: ${read.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`)
  return read.data
}
