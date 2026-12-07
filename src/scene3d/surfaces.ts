/**
 * How each kit's materials are drawn (decisions 513 and 549), by their names in the kit's glTF files: the texture, how it
 * is lit, whether it casts a shadow, how it sways. Read by the scene and by `scripts/assets/pin-scenes.ts`, which takes
 * from each kit only the textures named here. A kit's materials are added as a place first uses them.
 */
import type { KitName } from './kits.ts'
import { type SceneName, placeNamed } from './places.ts'

export type Kind = 'bark' | 'canopy' | 'plant' | 'grass' | 'rock'

/** How one of the kit's materials is drawn. */
export interface Surface {
  /** Its texture, by its file in the kit; none for a surface drawn in one colour. */
  texture?: string
  /** The colour of a surface with no texture, sRGB. */
  colour?: string
  /** How much of what is behind it hides: 1, or nothing, for none showing through (glass is less). */
  opacity?: number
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
 * The nature kit's glTF materials, by name. Its trees' and bushes' leaves are white masks: the layout gives each its colour
 * (the kit's coloured leaves are for its paid version's look).
 */
const NATURE: Readonly<Record<string, Surface>> = {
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

/** A hard surface of a building or a prop: its texture, lit, casting its shadow, never swaying. */
const built = (texture: string): Surface => ({ texture, kind: 'rock', alphaTest: 0, double: false, casts: true, aoFloor: 1, sway: 0, flutter: 0 })

/** A surface of one colour, sRGB: the kit gives it no texture. */
const plain = (colour: string, opacity = 1): Surface => ({ colour, ...(opacity < 1 ? { opacity } : {}), kind: 'rock', alphaTest: 0, double: false, casts: opacity === 1, aoFloor: 1, sway: 0, flutter: 0 })

/**
 * The Downtown City MegaKit's glTF materials (decision 549), by name, each with the texture its own files give it (read
 * 2026-12-07). Its glass has no texture: a dark colour that lets the fake interiors behind it show.
 */
const CITY: Readonly<Record<string, Surface>> = {
  MI_Asphalt: built('T_Concrete_Asphalt_BaseColor.png'),
  MI_Concrete: built('T_Concrete_BaseColor.png'),
  MI_Dirt: built('T_Dirt_BaseColor.png'),
  MI_FakeInterior_1: built('T_lit_interior_1.png'),
  MI_FakeInterior_2: built('T_lit_interior_2.png'),
  MI_FakeInterior_3: built('T_lit_interior_1.png'),
  MI_FakeInterior_4: built('T_dark_interior.png'),
  MI_Glass: plain('#404044', 0.6),
  MI_InteriorFloor: built('T_MarbleFloor_BaseColor.png'),
  MI_InteriorWall: built('T_RedBrick_BaseColor.png'),
  MI_Ornaments: built('T_Ornaments_BaseColor.png'),
  MI_RedBrick: built('T_RedBrick_BaseColor.png'),
  MI_RedBrick_Pale: built('T_RedBrick_BaseColor.png'),
  MI_Trim: built('T_Trim_BaseColor.png'),
  MI_Trim_Dark: built('T_Trim_BaseColor.png'),
  MI_Trim_Green: built('T_Trim_BaseColor.png'),
  MI_Trim_MetalConcrete: built('T_MetalConcrete_BaseColor.png'),
}

/**
 * The Modular SciFi MegaKit's glTF materials (decision 551), by name, each with the texture its own files give it (read
 * 2026-12-07). Those it gives only a colour, or none (its lights are lit by an engine's glow the scene does not draw), are
 * drawn in Denborn's own colour.
 */
const SCIFI: Readonly<Record<string, Surface>> = {
  MI_Decal_Grey: { ...built('T_Decals.png'), alphaTest: 0.5, casts: false },
  MI_Decal_Red: { ...built('T_Decals.png'), alphaTest: 0.5, casts: false },
  MI_Decal_Line: plain('#e77900'),
  MI_PaddedWall: built('T_PaddedWall_BaseColor.png'),
  MI_Trim_01: built('T_Trim_01_BaseColor_Red.png'),
  MI_Trim_01_Floor: built('T_Trim_01_BaseColor_Red.png'),
  MI_Trim_01_Stairs: built('T_Trim_01_BaseColor_Red.png'),
  MI_Trim_02: built('T_Trim_02_BaseColor_Red.png'),
  MI_Trim_02_Floor: built('T_Trim_02_BaseColor.png'),
  MI_Trim_02_Rails: built('T_Trim_02_BaseColor_Red.png'),
  MI_Trim_02_Variation: built('T_Trim_02_BaseColor.png'),
  MI_Trim_03: built('T_Trim_03_BaseColor.png'),
  MI_Trim_03_Cables: built('T_Trim_03_Cables.png'),
  MI_Trim_03_Cables_Blue: built('T_Trim_03_Cables.png'),
  MI_Trim_03_Dark: built('T_Trim_03_Cables.png'),
  M_Alien_Body_Blue: plain('#4c7ca0'),
  M_Alien_Cyan: plain('#3da095'),
  M_Alien_Eyes: plain('#0a0f12'),
  M_Alien_Orange: plain('#9e4120'),
  M_Black: plain('#0e0e10'),
  M_Decal_Screen: built('T_Decals.png'),
  M_Decal_White: { ...built('T_Decals.png'), alphaTest: 0.5, casts: false },
  M_Glass: plain('#9fb8c8', 0.5),
  M_Light: plain('#f2fbff'),
  M_LightFade_Red: plain('#ff5a48'),
}

/** The Sci-Fi Essentials Kit's glTF materials (decision 551), by name, each with the texture its own files give it (read 2026-12-07). */
const SCIFI_ESSENTIALS: Readonly<Record<string, Surface>> = {
  MI_Enemies: built('T_Enemies_BaseColor_png.png'),
  MI_Enemies_Large: built('T_Enemies_Large_BaseColor.png'),
  MI_Guns_Batch1: built('T_Guns_Batch1_BaseColor.png'),
  MI_Guns_Batch2: built('T_Guns_Batch2_BaseColor.png'),
  MI_Props_Batch1: built('T_Props_Batch1_BaseColor.png'),
  MI_Props_Batch2: built('T_Props_Batch2_BaseColor.png'),
  MI_Props_Crates: built('T_Props_Crates_BaseColor.png'),
  MI_Trim_01: built('T_Trim_01_BaseColor_Red.png'),
  MI_Trim_02: built('T_Trim_02_BaseColor.png'),
  MI_Trim_03: built('T_Trim_03_BaseColor.png'),
  MI_Trim_03_Dark: built('T_Trim_03_Cables.png'),
}

/**
 * The Medieval Village MegaKit's glTF materials (decision 551), by name, each with the texture its own files give it (read
 * 2026-12-07). Its vines are a leaf mask; its window glass has only a faint colour. A house is its walls only, hollow: they are
 * drawn from both sides, so that a window or a door never shows through to what is behind the house.
 */
const wall = (texture: string): Surface => ({ ...built(texture), double: true })
const VILLAGE: Readonly<Record<string, Surface>> = {
  MI_Brick: wall('T_Brick_BaseColor.png'),
  MI_MetalOrnaments: built('T_MetalOrnaments_BaseColor.png'),
  MI_Plaster: wall('T_Plaster_BaseColor.png'),
  MI_RedBrick: wall('T_RedBrick_BaseColor.png'),
  MI_RockTrim: wall('T_RockTrim_BaseColor.png'),
  MI_RoundTiles: wall('T_RoundTiles_BaseColor.png'),
  MI_UnevenBrick: wall('T_UnevenBrick_BaseColor.png'),
  MI_Vine: { texture: 'T_VineLeaf_png.png', kind: 'plant', alphaTest: 0.5, double: true, casts: true, aoFloor: 0.8, sway: 0, flutter: 0.3 },
  MI_WindowGlass: plain('#2a3440', 0.6),
  MI_WoodTrim: wall('T_WoodTrim_BaseColor.png'),
  MI_WoodTrim_Wear: wall('T_WoodTrim_BaseColor.png'),
}

/** Each kit's materials, by name. */
export const SURFACES: Readonly<Record<KitName, Readonly<Record<string, Surface>>>> = {
  megakit: NATURE,
  city: CITY,
  scifi: SCIFI,
  'scifi-essentials': SCIFI_ESSENTIALS,
  village: VILLAGE,
  props: {},
}

/** A surface a kit names; an unknown one is an error, never drawn some other way. */
export function surfaceOf(kit: KitName, name: string): Surface {
  const surface = SURFACES[kit][name]
  if (!surface) throw new Error(`The ${kit} kit's material ${name} has no way to be drawn`)
  return surface
}

/**
 * The texture a kit's surface is drawn with in a place: the place's file's, where it names one for it (the desert's rocks are
 * the nature kit's desert rock; another kit's surface is named `kit/material` there), else the surface's own.
 */
export function textureOf(scene: SceneName, kit: KitName, name: string): string | undefined {
  return placeNamed(scene).textures[kit === 'megakit' ? name : `${kit}/${name}`] ?? surfaceOf(kit, name).texture
}
