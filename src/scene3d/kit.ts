/**
 * Quaternius's Stylized Nature MegaKit [Standard] (CC0 1.0, decision 513) as the 2.5D scene reads it: how each of its
 * materials is drawn, its models loaded from `public/scenes/<kit>/` (put there by `scripts/assets/pin-scenes.ts`), a
 * place's models set where its layout says and merged one mesh a material, and the floor.
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { GRASS_COLUMNS, GRASS_COLUMN_WIDTH, type Prop, type SceneName, heightAt } from './layout'
import { placeNamed } from './places'
import { type KitName, kitUrl, modelOf } from './kits'
import { type Surface, surfaceOf } from './surfaces'


/** A tree's or a bush's leaves when the layout gives no colour: the place's for how its model's name starts, else its `*`. */
function leafTint(scene: SceneName, model: string): string {
  const leaves = placeNamed(scene).leaves
  const start = Object.keys(leaves).find((name) => name !== '*' && model.startsWith(name))
  return leaves[start ?? '*'] ?? '#ffffff'
}

interface Part {
  /** The kit its material is one of. */
  kit: KitName
  surface: string
  geometry: THREE.BufferGeometry
  /** The lowest u of its texture coordinates: which of Grass.png's columns it uses. */
  uMin: number
}
export interface Model {
  parts: Part[]
  minY: number
  height: number
  /** How far it reaches from its origin on the floor. */
  reach: number
}

/** A 1 × 1 clear picture in place of every texture a glTF file names: the scene loads each texture once itself. */
const EMPTY = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

const manager = new THREE.LoadingManager()
manager.setURLModifier((url) => (url.endsWith('.png') ? EMPTY : url))
const gltfLoader = new GLTFLoader(manager)

/**
 * Each model as first read, kept for every scene after: places share models, and a fight's scene built again, or the next
 * fight's, finds them here instead of fetching and reading them anew (decision 526). A scene never changes them: it places
 * copies (`placeProps`).
 */
const read = new Map<string, Promise<Model>>()

function loadModel(name: string): Promise<Model> {
  const known = read.get(name)
  if (known) return known
  const { kit, name: file } = modelOf(name)
  const loading = gltfLoader.loadAsync(`${kitUrl(kit)}${file}.gltf`).then((gltf) => {
    gltf.scene.updateMatrixWorld(true)
    const parts: Part[] = []
    const box = new THREE.Box3()
    let reach = 0
    gltf.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      const material = object.material as THREE.Material
      surfaceOf(kit, material.name)
      const geometry = (object.geometry as THREE.BufferGeometry).clone().applyMatrix4(object.matrixWorld)
      geometry.computeBoundingBox()
      if (geometry.boundingBox) box.union(geometry.boundingBox)
      const position = geometry.getAttribute('position')
      for (let i = 0; i < position.count; i++) reach = Math.max(reach, Math.hypot(position.getX(i), position.getZ(i)))
      const uv = geometry.getAttribute('uv')
      let uMin = Infinity
      for (let i = 0; i < uv.count; i++) uMin = Math.min(uMin, uv.getX(i))
      parts.push({ kit, surface: material.name, geometry, uMin })
    })
    return { parts, minY: box.min.y, height: Math.max(0.01, box.max.y - box.min.y), reach }
  })
  read.set(name, loading)
  // One that could not be read is read again by the next scene that needs it.
  loading.catch(() => {
    if (read.get(name) === loading) read.delete(name)
  })
  return loading
}

export async function loadModels(names: Iterable<string>): Promise<Map<string, Model>> {
  return new Map(await Promise.all([...names].map(async (name) => [name, await loadModel(name)] as const)))
}

/**
 * A place's props, set in the world and merged one geometry a material (a phone draws each material once). Every vertex
 * carries what the shaders read: its wind (height from the model's foot, phase, sway, flutter), its tree's canopy
 * sphere, its tint and the kit's baked shade.
 */
export function placeProps(scene: SceneName, props: readonly Prop[], models: ReadonlyMap<string, Model>): Map<string, THREE.BufferGeometry[]> {
  const byMaterial = new Map<string, THREE.BufferGeometry[]>()
  const box = new THREE.Box3()
  const partBox = new THREE.Box3()
  for (const prop of props) {
    const model = models.get(prop.model)
    if (!model) throw new Error(`The MegaKit's ${prop.model} is not loaded`)
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...prop.at),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (prop.turn * Math.PI) / 180),
      new THREE.Vector3(prop.scale, prop.scale, prop.scale),
    )
    box.makeEmpty()
    const hasCanopy = model.parts.some((part) => surfaceOf(part.kit, part.surface).kind === 'canopy')
    for (const part of model.parts) if (surfaceOf(part.kit, part.surface).kind === 'canopy' && part.geometry.boundingBox) box.union(partBox.copy(part.geometry.boundingBox).applyMatrix4(matrix))
    const centre = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3())
    const size = box.isEmpty() ? new THREE.Vector3() : box.getSize(new THREE.Vector3())
    // A tree's or a bush's leaves take the layout's colour; a leafless plant only when the layout gives one.
    const leaf = new THREE.Color(prop.tint ?? leafTint(scene, prop.model)).multiplyScalar(0.88 + 0.24 * prop.vary)
    const other = !hasCanopy && prop.tint ? new THREE.Color(prop.tint) : new THREE.Color(1, 1, 1)
    for (const part of model.parts) {
      const surface = surfaceOf(part.kit, part.surface)
      const column = Math.floor((part.uMin + 1e-4) / GRASS_COLUMN_WIDTH)
      const uShift = part.kit === 'megakit' && part.surface === 'Grass' && prop.grass ? (GRASS_COLUMNS[prop.grass] - column) * GRASS_COLUMN_WIDTH : 0
      const geometry = placed(part, {
        matrix,
        model,
        surface,
        phase: (prop.at[0] * 0.37 + prop.at[2] * 0.71 + prop.vary * 6) % (2 * Math.PI),
        scale: prop.scale,
        tint: surface.kind === 'canopy' ? leaf : other,
        canopy: new THREE.Vector4(centre.x, centre.y, centre.z, Math.max(size.x, size.y, size.z) / 2),
        uShift,
      })
      // The far tree line casts no shadow: its geometry goes in a mesh of its own.
      // One mesh a kit's material: two kits may name a material alike.
      const material = `${part.kit}/${part.surface}`
      const key = prop.casts ? material : `${material}:still`
      const list = byMaterial.get(key) ?? []
      if (list.length === 0) byMaterial.set(key, list)
      list.push(geometry)
    }
  }
  return byMaterial
}

interface Placing {
  matrix: THREE.Matrix4
  model: Model
  surface: Surface
  phase: number
  scale: number
  tint: THREE.Color
  canopy: THREE.Vector4
  uShift: number
}

function placed(part: Part, p: Placing): THREE.BufferGeometry {
  const src = part.geometry
  const position = src.getAttribute('position')
  const normal = src.getAttribute('normal')
  const uv = src.getAttribute('uv')
  const shade = src.getAttribute('color') as THREE.BufferAttribute | undefined
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(p.matrix)
  const n = position.count
  const pos = new Float32Array(n * 3)
  const nor = new Float32Array(n * 3)
  const tex = new Float32Array(n * 2)
  const wind = new Float32Array(n * 4)
  const canopy = new Float32Array(n * 4)
  const tint = new Float32Array(n * 3)
  const ao = new Float32Array(n)
  const v = new THREE.Vector3()
  const sway = p.surface.sway * p.scale * p.model.height
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(position, i)
    const h = Math.min(1, Math.max(0, (v.y - p.model.minY) / p.model.height))
    v.applyMatrix4(p.matrix)
    pos.set([v.x, v.y, v.z], i * 3)
    v.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize()
    nor.set([v.x, v.y, v.z], i * 3)
    tex.set([uv.getX(i) + p.uShift, uv.getY(i)], i * 2)
    wind.set([h, p.phase, sway, p.surface.flutter], i * 4)
    canopy.set([p.canopy.x, p.canopy.y, p.canopy.z, p.canopy.w], i * 4)
    tint.set([p.tint.r, p.tint.g, p.tint.b], i * 3)
    ao[i] = shade ? shade.getX(i) : 1
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(tex, 2))
  g.setAttribute('aWind', new THREE.BufferAttribute(wind, 4))
  g.setAttribute('aCanopy', new THREE.BufferAttribute(canopy, 4))
  g.setAttribute('aTint', new THREE.BufferAttribute(tint, 3))
  g.setAttribute('aAO', new THREE.BufferAttribute(ao, 1))
  const index = src.getIndex()
  const indices = new Uint32Array(index ? index.count : n)
  for (let i = 0; i < indices.length; i++) indices[i] = index ? index.getX(i) : i
  // The layout never mirrors a model, so the faces keep their winding.
  g.setIndex(new THREE.BufferAttribute(indices, 1))
  return g
}

/** The floor: a grid fine round the grounds (their mounds' edges) and coarse elsewhere, with the place's hills. */
export function floorGeometry(scene: SceneName): THREE.BufferGeometry {
  const axis = (from: number, to: number, fineFrom: number, fineTo: number): number[] => {
    const out: number[] = []
    for (let v = from; v < fineFrom; v += 3) out.push(v)
    for (let v = fineFrom; v < fineTo; v += 0.35) out.push(v)
    for (let v = fineTo; v <= to; v += 3) out.push(v)
    return out
  }
  const xs = axis(-180, 140, -9, 9)
  const zs = axis(-240, 80, -21, 14)
  const pos = new Float32Array(xs.length * zs.length * 3)
  zs.forEach((z, j) => {
    xs.forEach((x, i) => pos.set([x, heightAt(scene, x, z), z], (j * xs.length + i) * 3))
  })
  const indices: number[] = []
  for (let j = 0; j + 1 < zs.length; j++)
    for (let i = 0; i + 1 < xs.length; i++) {
      const a = j * xs.length + i
      const c = a + xs.length
      // Counter-clockwise seen from above: the floor faces up.
      indices.push(a, c, a + 1, a + 1, c, c + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

/**
 * The place's water, where it has some: a flat sheet at its level over the floor's whole extent, each vertex carrying how
 * deep the water is there (negative where the floor stands above it and hides it).
 */
export function waterGeometry(scene: SceneName, level: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(320, 320, 128, 128).rotateX(-Math.PI / 2).translate(-20, level, -80)
  const position = g.getAttribute('position')
  const depth = new Float32Array(position.count)
  for (let i = 0; i < position.count; i++) depth[i] = level - heightAt(scene, position.getX(i), position.getZ(i))
  g.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1))
  return g
}
