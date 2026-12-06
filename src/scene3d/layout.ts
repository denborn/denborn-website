/**
 * The 2.5D scene's three places (decisions 513 to 515): Quaternius's Stylized Nature MegaKit [Standard] (CC0 1.0) laid
 * in Black 2 and White 2's world units around the games' two grounds, where the games' cameras look. Nothing stands on a
 * battle circle, and a path of stones stops at its edge (decisions 516 and 517). Where each thing stands is Denborn's
 * own, a proposal on the board.
 */

export type SceneName = 'forest' | 'autumn' | 'desert'
export const SCENES: readonly SceneName[] = ['forest', 'autumn', 'desert']

/** The place an encounter is fought in: one it names, or the forest (decision 523: the old backdrops show it). */
export const placeOf = (background: string | undefined): SceneName => SCENES.find((name) => name === background) ?? 'forest'

/**
 * The games' two grounds in a single battle, (x, y, z) in world units: the player's, then the foe's
 * (`view_stage.c:61-64`). Each is a disk of radius ≈5.48 (measured through Denborn's camera, report section 2).
 */
export const GROUNDS: readonly (readonly [number, number, number])[] = [
  [0, 0, 0x572f / 4096],
  [0, 0, -0xcb7d / 4096],
]
export const CIRCLE_RADIUS = 5.48
/** The grounds' top under the Pokémon (measured: report section 2). */
const GROUND_TOP = 0.109
/** The room kept clear round a circle. */
const CIRCLE_ROOM = 0.3

/** Grass.png's four colour columns, each 0.0547 of the texture's width (read from the kit on 2026-12-06). */
export type GrassColour = 'yellow' | 'green' | 'orange' | 'light'
export const GRASS_COLUMNS: Readonly<Record<GrassColour, number>> = { yellow: 0, green: 1, orange: 2, light: 3 }
export const GRASS_COLUMN_WIDTH = 0.0547

export interface Prop {
  model: string
  at: readonly [number, number, number]
  scale: number
  /** Degrees about y. */
  turn: number
  /** The leaves' colour, or a leafless plant's, sRGB. */
  tint?: string
  grass?: GrassColour
  /** 0 to 1: a little more or less light in the tint, so that no two trees are alike. */
  vary: number
  /** The far tree line casts no shadow: it would not show. */
  casts: boolean
}

export interface SceneLayout {
  name: SceneName
  /** The dirt path through both grounds, as points on the floor (x, z). */
  path: readonly (readonly [number, number])[]
  pathWidth: number
  /** The dirt round each ground. */
  clearing: number
  props: Prop[]
}

/** view_camera.c's default camera stands at (6.7, 6.7, 17.3) and looks at (0, 2.6, 0). */
const CAMERA: readonly [number, number] = [6.7, 17.3]
/** A point of the floor by where the default camera sees it: degrees left of −z, and its distance from the camera. */
function seen(yaw: number, distance: number): [number, number] {
  const a = (yaw * Math.PI) / 180
  return [CAMERA[0] - distance * Math.sin(a), CAMERA[1] - distance * Math.cos(a)]
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
function hash(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function noise(x: number, z: number): number {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const ux = (x - ix) * (x - ix) * (3 - 2 * (x - ix))
  const uz = (z - iz) * (z - iz) * (3 - 2 * (z - iz))
  const a = hash(ix, iz) + (hash(ix + 1, iz) - hash(ix, iz)) * ux
  const b = hash(ix, iz + 1) + (hash(ix + 1, iz + 1) - hash(ix, iz + 1)) * ux
  return a + (b - a) * uz
}
function fbm(x: number, z: number): number {
  let sum = 0
  let amplitude = 0.5
  for (let i = 0; i < 4; i++) {
    sum += amplitude * noise(x, z)
    x = x * 2.03 + 17.1
    z = z * 2.03 + 9.2
    amplitude *= 0.5
  }
  return sum
}

/** The floor's height: the grounds' low mounds, flat round them, hills rising far from the field. */
export function heightAt(scene: SceneName, x: number, z: number): number {
  let h = 0
  for (const [gx, , gz] of GROUNDS) h = Math.max(h, GROUND_TOP * (1 - smooth(4.9, 6.1, Math.hypot(x - gx, z - gz))))
  const rise = smooth(34, 110, Math.hypot((x + 6) * 0.85, z + 8))
  if (rise === 0) return h
  const relief =
    scene === 'autumn' ? 1.5 + 4.5 * fbm(x * 0.02, z * 0.02) : scene === 'desert' ? 0.8 + 3.5 * Math.abs(fbm(x * 0.016, z * 0.03) * 2 - 1) : 1 + 3 * fbm(x * 0.025, z * 0.025)
  return h + rise * relief
}

function segmentDistance(px: number, pz: number, a: readonly [number, number], b: readonly [number, number]): number {
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const t = Math.min(1, Math.max(0, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz)
}

/** How far a point is from the dirt (negative inside it): the clearings round the grounds and the path. */
export function dirtDistance(layout: Pick<SceneLayout, 'path' | 'pathWidth' | 'clearing'>, x: number, z: number): number {
  let d = Infinity
  for (const [gx, , gz] of GROUNDS) d = Math.min(d, Math.hypot(x - gx, z - gz) - layout.clearing)
  if (layout.pathWidth > 0)
    layout.path.forEach((a, i) => {
      const b = layout.path[i + 1]
      if (b) d = Math.min(d, segmentDistance(x, z, a, b) - layout.pathWidth)
    })
  return d
}

/** A seeded generator (mulberry32): a scene is laid out the same every time. */
function random(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(list: readonly T[], index: number): T {
  const found = list[index % list.length]
  if (found === undefined) throw new Error('pick from an empty list')
  return found
}

/** How far each model reaches from its origin on the floor, leaves included (its glTF's bounds, read 2026-12-06). */
const FOOTPRINT: Readonly<Record<string, number>> = {
  Bush_Common: 0.99, Bush_Common_Flowers: 0.99, Clover_1: 0.5, Clover_2: 0.5, Fern_1: 4.63, Flower_3_Group: 0.87, Flower_4_Group: 0.93,
  Grass_Common_Short: 0.48, Grass_Common_Tall: 0.51, Grass_Wispy_Short: 0.73, Grass_Wispy_Tall: 0.82, Mushroom_Common: 0.45,
  Plant_1: 0.76, Plant_1_Big: 1.66, Rock_Medium_1: 1.84, Rock_Medium_2: 1.71, Rock_Medium_3: 2.59,
  Pebble_Round_1: 0.28, Pebble_Round_3: 0.26, Pebble_Round_5: 0.22, Pebble_Square_2: 0.2, Pebble_Square_4: 0.17,
}
/** A model the table does not know reaches this far: far enough to keep a tree off a circle. */
const UNKNOWN_REACH = 3

/** Path stones are cut by the scene at a circle's edge (decision 517); everything else keeps off. */
export const isPathStone = (model: string): boolean => model.startsWith('RockPath')

/** How far a placed thing reaches from where it stands. */
export const reachOf = (prop: Pick<Prop, 'model' | 'scale'>): number => (FOOTPRINT[prop.model] ?? UNKNOWN_REACH) * prop.scale

/**
 * Nothing stands on a battle circle (decisions 516 and 517). A placed thing is moved straight out from the circle until
 * it clears it; a scattered one is left out.
 */
export function offCircles(scene: SceneName, prop: Prop, scattered: boolean): Prop | undefined {
  if (isPathStone(prop.model)) return prop
  let [x, , z] = prop.at
  for (const [gx, , gz] of GROUNDS) {
    const d = Math.hypot(x - gx, z - gz)
    const need = CIRCLE_RADIUS + CIRCLE_ROOM + reachOf(prop)
    if (d >= need) continue
    if (scattered) return undefined
    const k = need / Math.max(d, 0.001)
    x = gx + (x - gx) * k
    z = gz + (z - gz) * k
  }
  return { ...prop, at: [x, heightAt(scene, x, z), z] }
}

type Placed = readonly [model: string, yaw: number, distance: number, scale: number, tint?: string]

const PATHS: Readonly<Record<SceneName, readonly (readonly [number, number])[]>> = {
  forest: [[7, 17], [0, 5.449], [0, -12.718], [-5, -28], [-12, -45], [-18, -70], [-24, -105]],
  autumn: [[7, 17], [0, 5.449], [0, -12.718], [-4, -30], [-7, -50], [-14, -76], [-20, -112]],
  desert: [[7, 17], [0, 5.449], [0, -12.718], [-8, -26], [-16, -40], [-20, -60], [-30, -92]],
}

const GREEN = '#86c83c'
const PINE = '#3f8f30'
const ORANGE = '#f39a2c'
const YELLOW = '#f2c230'
const RED = '#e0482a'

/**
 * The camera looks down 12.5° and its screen's top is barely above the horizon: at 80 units off, the top edge is 6 units
 * up. So the trees whose leaves show are small and far, a tree line; the few big ones stand near the sides and show their
 * trunks, as the previews' foreground trees do.
 */
const PLACED: Readonly<Record<SceneName, readonly Placed[]>> = {
  forest: [
    ['CommonTree_3', 37, 30, 1.8], ['Pine_4', 45, 42, 1.6, PINE], ['Pine_5', 1, 50, 1.5, PINE], ['CommonTree_5', -6, 40, 1.6], ['CommonTree_1', 53, 36, 1.6],
    ['CommonTree_2', 27, 52, 1.1], ['Pine_2', 16, 62, 1.1, PINE],
    ['Rock_Medium_3', 33, 36, 2.2], ['Rock_Medium_1', 5, 56, 1.8], ['Rock_Medium_2', 22, 46, 1.5], ['Rock_Medium_1', 30, 76, 3], ['Rock_Medium_2', -2, 30, 1.4],
    ['Bush_Common', 29, 25, 1.8, '#5fae34'], ['Bush_Common', 18, 40, 1.9, '#6cb83a'], ['Bush_Common', 41, 22, 1.6, '#5fae34'], ['Bush_Common_Flowers', 33, 48, 1.8, '#6cb83a'],
    ['Bush_Common_Flowers', 6, 34, 1.6, '#6cb83a'], ['Bush_Common', -1, 58, 2, '#5fae34'], ['Bush_Common', 24, 64, 2, '#6cb83a'],
    ['Fern_1', 39, 18, 0.5], ['Fern_1', 23, 38, 0.5], ['Fern_1', 35, 44, 0.6], ['Fern_1', -3, 22, 0.5], ['Plant_1_Big', 31, 31, 1], ['Mushroom_Common', 37, 28.6, 2.5], ['Mushroom_Common', 26, 51, 2.5],
  ],
  autumn: [
    ['CommonTree_2', 38, 30, 1.8, GREEN], ['CommonTree_4', 1, 48, 1.5, ORANGE], ['TwistedTree_4', -6, 44, 0.8, RED], ['CommonTree_5', 47, 40, 1.6, GREEN], ['CommonTree_3', 54, 36, 1.6, YELLOW],
    ['CommonTree_1', 28, 54, 1.1, GREEN], ['CommonTree_5', 13, 60, 1.1, ORANGE],
    ['Rock_Medium_3', 34, 74, 4.5], ['Rock_Medium_1', 26, 60, 2.6], ['Rock_Medium_2', 6, 36, 1.6], ['Rock_Medium_1', -3, 26, 1.4], ['Rock_Medium_2', 41, 33, 1.8],
    ['Bush_Common', 29, 24, 1.8, '#e0862e'], ['Bush_Common_Flowers', 18, 38, 1.8, '#8cc63f'], ['Bush_Common', 3, 31, 1.6, '#d9692c'], ['Bush_Common', 42, 24, 1.8, '#8cc63f'], ['Bush_Common', 20, 58, 2, '#e0862e'],
    ['Fern_1', 38, 19, 0.5], ['Fern_1', 31, 42, 0.5], ['Mushroom_Common', 24, 26, 2.5], ['Mushroom_Common', 7, 33, 2.5],
  ],
  desert: [
    ['DeadTree_1', 38, 27, 1.1], ['DeadTree_3', 10, 50, 0.7], ['DeadTree_2', 47, 56, 0.8], ['DeadTree_1', -7, 44, 0.8],
    ['Rock_Medium_1', 36, 78, 6], ['Rock_Medium_3', 20, 104, 6], ['Rock_Medium_2', 4, 84, 4.5], ['Rock_Medium_1', 28, 48, 2.6], ['Rock_Medium_2', 37, 22, 1.2],
    ['Rock_Medium_3', -9, 60, 4], ['Rock_Medium_1', 52, 44, 3.5], ['Rock_Medium_3', 12, 140, 8], ['Rock_Medium_2', 44, 110, 6],
    ['Plant_1_Big', 17, 34, 0.9], ['Plant_1_Big', 40, 46, 1], ['Fern_1', -2, 40, 0.45], ['Bush_Common', 31, 26, 1.5, '#9a8a48'], ['Bush_Common', 8, 44, 1.6, '#8f7f40'],
  ],
}

/** Each tree's height in the kit (its glTF's highest point, read 2026-12-06), to size the tree line by height. */
const KIT_HEIGHT: Readonly<Record<string, number>> = {
  CommonTree_1: 7.0, CommonTree_2: 7.4, CommonTree_3: 9.2, CommonTree_4: 9.2, CommonTree_5: 6.8,
  Pine_1: 7.1, Pine_2: 7.1, Pine_3: 7.2, Pine_4: 10.0, Pine_5: 8.5,
  TwistedTree_1: 16.5, TwistedTree_2: 18.7, TwistedTree_3: 15.9, TwistedTree_4: 18.5, TwistedTree_5: 15.5,
  DeadTree_1: 9.2, DeadTree_2: 11.2, DeadTree_3: 12.9, DeadTree_4: 12.4, DeadTree_5: 16.1,
}

/** The far tree line: small trees whose leaves stand against the horizon, a few lower and a few cut by the screen's top. */
interface TreeLine {
  trees: readonly (readonly [model: string, tint?: string])[]
  count: number
  /** World units, low and high. */
  height: readonly [number, number]
}
const TREE_LINE: Readonly<Record<SceneName, TreeLine>> = {
  forest: {
    trees: [['CommonTree_1'], ['Pine_1', PINE], ['CommonTree_2'], ['Pine_3', PINE], ['CommonTree_5'], ['Pine_5', PINE], ['CommonTree_4'], ['TwistedTree_3', '#e8772e'], ['CommonTree_1'], ['Pine_2', PINE], ['DeadTree_4']],
    count: 17,
    height: [5, 8.5],
  },
  autumn: {
    trees: [['CommonTree_1', ORANGE], ['CommonTree_2', YELLOW], ['CommonTree_5', RED], ['TwistedTree_2', RED], ['CommonTree_4', ORANGE], ['CommonTree_3', GREEN], ['Pine_2', PINE], ['CommonTree_1', YELLOW]],
    count: 17,
    height: [5, 8.5],
  },
  desert: { trees: [['DeadTree_1'], ['DeadTree_2'], ['DeadTree_5']], count: 5, height: [5, 8] },
}

/** The grass and small plants, in clumps: each model with its weight, and Grass.png's column for a blade. */
const GRASS: Readonly<Record<SceneName, { clusters: number; kinds: readonly (readonly [string, number, GrassColour?])[] }>> = {
  forest: {
    clusters: 180,
    kinds: [['Grass_Common_Short', 10, 'light'], ['Grass_Common_Tall', 2, 'light'], ['Grass_Common_Short', 3, 'green'], ['Grass_Wispy_Short', 0.6, 'yellow'], ['Clover_1', 1], ['Clover_2', 0.4], ['Flower_3_Group', 0.35], ['Flower_4_Group', 0.15]],
  },
  autumn: {
    clusters: 180,
    kinds: [['Grass_Common_Short', 6, 'light'], ['Grass_Common_Tall', 1.5, 'light'], ['Grass_Common_Short', 4, 'orange'], ['Grass_Common_Tall', 1, 'orange'], ['Grass_Wispy_Short', 0.6, 'yellow'], ['Flower_3_Group', 0.35], ['Clover_2', 0.3]],
  },
  desert: {
    clusters: 70,
    kinds: [['Grass_Wispy_Short', 5, 'yellow'], ['Grass_Wispy_Tall', 3, 'yellow'], ['Grass_Common_Short', 1, 'orange'], ['Plant_1', 0.5]],
  },
}

const SEEDS: Readonly<Record<SceneName, number>> = { forest: 11, autumn: 23, desert: 37 }
const PEBBLES = ['Pebble_Round_1', 'Pebble_Round_3', 'Pebble_Round_5', 'Pebble_Square_2', 'Pebble_Square_4']
const STONES = ['RockPath_Round_Small_1', 'RockPath_Round_Small_2', 'RockPath_Round_Small_3', 'RockPath_Round_Thin']

/** Every place the games' cameras look at (the measured envelope, with a margin), and nothing behind the camera. */
const inEnvelope = (x: number, z: number): boolean => x > -56 && x < 24 && z > -95 && z < 15

/** A place laid out: the same every time for the same name. */
export function sceneLayout(name: SceneName): SceneLayout {
  const layout: SceneLayout = { name, path: PATHS[name], pathWidth: name === 'desert' ? 0 : 2.1, clearing: 6.2, props: [] }
  const rand = random(SEEDS[name])
  const on = (x: number, z: number): [number, number, number] => [x, heightAt(name, x, z), z]
  const placed: Prop[] = PLACED[name].map(([model, yaw, distance, scale, tint]) => {
    const [x, z] = seen(yaw, distance)
    return { model, at: on(x, z), scale, turn: Math.floor(rand() * 360), vary: rand(), casts: true, ...(tint ? { tint } : {}) }
  })
  const scattered: Prop[] = []
  const line = TREE_LINE[name]
  for (let i = 0; i < line.count; i++) {
    const [x, z] = seen(-8 + (i + rand() * 0.8) * (62 / line.count), 70 + rand() * 40)
    const [model, tint] = pick(line.trees, i)
    const scale = (line.height[0] + rand() * (line.height[1] - line.height[0])) / (KIT_HEIGHT[model] ?? 7)
    scattered.push({ model, at: on(x, z), scale, turn: Math.floor(rand() * 360), vary: rand(), casts: false, ...(tint ? { tint } : {}) })
  }
  // The grass in clumps, two in three near the field where each blade shows, thicker along the dirt's edge, never on it.
  const { clusters, kinds } = GRASS[name]
  const total = kinds.reduce((sum, [, weight]) => sum + weight, 0)
  const choose = (): readonly [string, number, GrassColour?] => {
    let r = rand() * total
    for (const kind of kinds) if ((r -= kind[1]) <= 0) return kind
    return pick(kinds, 0)
  }
  for (let c = 0; c < clusters; c++) {
    const near = c % 3 !== 2
    const cx = near ? -32 + rand() * 52 : -56 + rand() * 80
    const cz = near ? -42 + rand() * 57 : -95 + rand() * 110
    if (!inEnvelope(cx, cz)) continue
    const edge = dirtDistance(layout, cx, cz)
    if (edge < 0.6) continue
    if (edge > 8 && rand() < 0.35) continue
    const n = 3 + Math.floor(rand() * 7)
    for (let k = 0; k < n; k++) {
      const x = cx + (rand() - 0.5) * 4.5
      const z = cz + (rand() - 0.5) * 4.5
      if (dirtDistance(layout, x, z) < 0.5) continue
      const [model, , grass] = choose()
      scattered.push({ model, at: on(x, z), scale: 1.1 + rand() * 0.45, turn: Math.floor(rand() * 360), vary: rand(), casts: true, ...(grass ? { grass } : {}) })
    }
  }
  // In the desert the path is laid in stones, from the foe's ground on.
  if (name === 'desert')
    layout.path.forEach((a, i) => {
      const b = layout.path[i + 1]
      if (i < 2 || !b) return
      const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.4)
      for (let s = 0; s < steps; s++) {
        const x = a[0] + ((b[0] - a[0]) * s) / steps + (rand() - 0.5) * 1.2
        const z = a[1] + ((b[1] - a[1]) * s) / steps + (rand() - 0.5) * 1.2
        if (inEnvelope(x, z)) scattered.push({ model: pick(STONES, Math.floor(rand() * STONES.length)), at: on(x, z), scale: 1.6, turn: Math.floor(rand() * 360), vary: rand(), casts: false })
      }
    })
  // Pebbles by the dirt's edge.
  for (let i = 0; i < 40; i++) {
    const x = -40 + rand() * 50
    const z = -70 + rand() * 80
    const edge = dirtDistance(layout, x, z)
    if (inEnvelope(x, z) && edge >= -1.5 && edge <= 1.5) scattered.push({ model: pick(PEBBLES, i), at: on(x, z), scale: 2.2, turn: Math.floor(rand() * 360), vary: rand(), casts: false })
  }
  layout.props = [...placed.flatMap((prop) => offCircles(name, prop, false) ?? []), ...scattered.flatMap((prop) => offCircles(name, prop, true) ?? [])]
  return layout
}
