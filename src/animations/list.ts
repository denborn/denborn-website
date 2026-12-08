/**
 * Where a fight's animations are (decision 467): `/animations/list.json`,
 * written beside them when they are pinned (scripts/assets/pin-animations.ts)
 * and, from the release, by the build. It names each animation's file, each
 * sheet with its size, each sound. It is fetched once; without it no
 * animation plays, and nothing else is missing.
 */
import { z } from 'zod'

export const ANIMATION_LIST_URL = '/animations/list.json'

const url = z.string().regex(/^\/animations\/[a-z0-9~./-]+$/)

const index = z.string().regex(/^\d{1,4}$/)
/** Black and White 2's own (decision 483): each move's script, the particle sets with their textures' picture, the backgrounds and their palettes, the palette animations. */
const bwList = z.object({
  moves: z.record(z.string().min(1).max(64), url),
  particles: z.record(index, z.object({ url, picture: url })),
  backgrounds: z.record(index, z.object({ url, width: z.number().int().min(8).max(1024), height: z.number().int().min(8).max(1024), palettes: z.record(z.string().max(16), url) })),
  paletteAnimations: z.record(index, z.object({ palettes: z.array(z.number().int().min(8).max(15)).max(128), durations: z.array(z.number().int().min(0).max(65535)).max(128) })),
})
export type BwList = z.infer<typeof bwList>
const NO_BW: BwList = { moves: {}, particles: {}, backgrounds: {}, paletteAnimations: {} }

const animationList = z.object({
  version: z.string().min(1).max(64),
  animations: z.record(z.string().min(1).max(160), url),
  sheets: z.record(z.string().min(1).max(160), z.object({ url, width: z.number().int().min(1).max(8192), height: z.number().int().min(1).max(8192) })),
  sounds: z.record(z.string().min(1).max(160), url),
  /** Showdown's pictures of a weather and a terrain (decision 473); a list pinned before them has none. */
  pictures: z.record(z.string().min(1).max(160), url).default({}),
  bw: bwList.default(NO_BW),
  /** The move whose animation each Max Move and G-Max Move plays (decisions 559 to 571); a list pinned before them has none. */
  aliases: z.record(z.string().min(1).max(64), z.string().min(1).max(64)).default({}),
})

export type AnimationList = z.infer<typeof animationList>

/** No animation at all: what stands when the list cannot be had. */
export const NO_ANIMATIONS: AnimationList = { version: 'none', animations: {}, sheets: {}, sounds: {}, pictures: {}, bw: NO_BW, aliases: {} }

let listed: Promise<AnimationList> | undefined

/** The list, fetched once and checked; a list that cannot be had or read is no animation, and is asked for again the next time. */
export function loadAnimationList(fetcher: typeof fetch = fetch): Promise<AnimationList> {
  listed ??= fetcher(ANIMATION_LIST_URL)
    .then(async (response) => (response.ok ? animationList.parse(await response.json()) : NO_ANIMATIONS))
    .catch(() => NO_ANIMATIONS)
    .then((list) => {
      if (list === NO_ANIMATIONS) listed = undefined
      return list
    })
  return listed
}
