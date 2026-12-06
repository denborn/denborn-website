/**
 * How each of the MegaKit's materials is drawn (decision 513), by its name in the kit's glTF files: its texture, how it
 * is lit, whether it casts a shadow, how it sways. Read by the scene and by `scripts/assets/pin-scenes.ts`, which takes
 * from the kit only the textures named here.
 */
import type { SceneName } from './layout'

export type Kind = 'bark' | 'canopy' | 'plant' | 'grass' | 'rock'

/** How one of the kit's materials is drawn. */
export interface Surface {
  texture: string
  kind: Kind
  alphaTest: number
  double: boolean
  casts: boolean
  /** How dark the kit's vertex colour (its baked shade) may make a vertex. */
  aoFloor: number
  /** Sway at the top at wind 1, as a share of the placed model's height. */
  sway: number
  flutter: number
}

const bark = (texture: string, sway = 0.025): Surface => ({ texture, kind: 'bark', alphaTest: 0, double: false, casts: true, aoFloor: 0.45, sway, flutter: 0 })
const canopy = (texture: string): Surface => ({ texture, kind: 'canopy', alphaTest: 0.5, double: true, casts: true, aoFloor: 1, sway: 0.035, flutter: 1 })

/**
 * The kit's glTF materials, by name. Its trees' and bushes' leaves are white masks: the layout gives each its colour (the
 * kit's coloured leaves are for its paid version's look).
 */
export const SURFACES: Readonly<Record<string, Surface>> = {
  Bark_NormalTree: bark('Bark_NormalTree.png'),
  Bark_TwistedTree: bark('Bark_TwistedTree.png'),
  Bark_DeadTree: bark('Bark_DeadTree.png', 0.012),
  Leaves_NormalTree: canopy('Leaves_NormalTree.png'),
  Leaves_TwistedTree: canopy('Leaves_TwistedTree.png'),
  Leaves_Pine: canopy('Leaf_Pine_C.png'),
  Leaves: { texture: 'Leaves.png', kind: 'plant', alphaTest: 0.5, double: true, casts: true, aoFloor: 0.6, sway: 0.08, flutter: 0.6 },
  Flowers: { texture: 'Flowers.png', kind: 'plant', alphaTest: 0.5, double: true, casts: false, aoFloor: 0.8, sway: 0.08, flutter: 0.6 },
  Grass: { texture: 'Grass.png', kind: 'grass', alphaTest: 0, double: true, casts: false, aoFloor: 0.6, sway: 0.15, flutter: 0.3 },
  Rocks: { texture: 'Rocks_Diffuse.png', kind: 'rock', alphaTest: 0, double: false, casts: true, aoFloor: 1, sway: 0, flutter: 0 },
  PathRocks: { texture: 'PathRocks_Diffuse.png', kind: 'rock', alphaTest: 0, double: false, casts: false, aoFloor: 1, sway: 0, flutter: 0 },
  Mushrooms: { texture: 'Mushrooms.png', kind: 'plant', alphaTest: 0, double: true, casts: false, aoFloor: 1, sway: 0, flutter: 0 },
}

/** A surface the kit names; an unknown one is an error, never drawn some other way. */
export function surfaceOf(name: string): Surface {
  const surface = SURFACES[name]
  if (!surface) throw new Error(`The MegaKit's material ${name} has no way to be drawn`)
  return surface
}

/** The texture a surface is drawn with in a place: the desert's rocks are the kit's desert rock. */
export const textureOf = (scene: SceneName, name: string): string => (name === 'Rocks' && scene === 'desert' ? 'Rocks_Desert_Diffuse.png' : surfaceOf(name).texture)
