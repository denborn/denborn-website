/**
 * What the 2.5D scene draws over its 3D world at 256 × 192 (decisions 510 and 519): the Pokémon's shadows inside the
 * world (lit, toned and hazed with it); then, flat, what lies behind everything (Black and White's background, the
 * stage's fade, the terrain, the fan project's back plane); the Pokémon and the fan project's pictures in Essentials'
 * order of depth, each toned, flashed, greyed, added or taken away as the Battler and the animation layers drew them;
 * Black and White's particles, hidden by the world's depth and the Pokémon's where the DS's one depth buffer hides
 * them; and the front plane.
 */
import * as THREE from 'three'
import type { Quad } from './projection'

/** How a picture repeats past its edges, as Black and White's particle textures say. */
export interface Wrap {
  s: 'clamp' | 'repeat' | 'mirror'
  t: 'clamp' | 'repeat' | 'mirror'
}

/** A picture on the flat layer, with what is done to its colours. */
export interface Flat {
  quad: Quad
  /** Essentials' depth: the far Pokémon 45, the near one 50; drawn in this order. */
  depth: number
  blend?: 'normal' | 'add' | 'subtract'
  /** RGSS's tone: red, green and blue added (−255 to 255), then grey (0 to 255) taken first. */
  tone?: readonly [number, number, number, number] | undefined
  /** Drawn towards a colour: red, green, blue and how far (0 to 255). */
  flash?: readonly [number, number, number, number] | undefined
  /** A downed Pokémon's grey (0 to 1) and brightness (1 as it is). */
  grey?: number
  bright?: number
  /** A Pokémon writes its depth, so that a particle behind it is hidden by it. */
  solid?: boolean
  /** How much nearer the world may be and not hide it, in the depth buffer's units: a picture laid on the ground (`depthSlack`). */
  slack?: number
}

/** What is drawn over the world, in this order. */
export interface Layers {
  shadows: readonly Quad[]
  back: readonly Flat[]
  flat: readonly Flat[]
  particles: readonly Quad[]
  front: readonly Flat[]
}

export const NO_LAYERS: Layers = { shadows: [], back: [], flat: [], particles: [], front: [] }

const QUAD_VS = /* glsl */ `
precision highp float;
attribute vec4 position; attribute vec2 uv; attribute vec4 color;
varying vec2 v_uv; varying vec4 v_color;
void main() { v_uv = uv; v_color = color; gl_Position = position; }`
const QUAD_FS = /* glsl */ `
precision highp float;
uniform sampler2D map; uniform sampler2D worldDepth; uniform vec2 size; uniform bool testWorld; uniform float slack;
uniform vec4 tone; uniform vec4 flash; uniform vec2 pose;
varying vec2 v_uv; varying vec4 v_color;
void main() {
  if (testWorld && gl_FragCoord.z > texture2D(worldDepth, gl_FragCoord.xy / size).r + 0.000001 + slack) discard;
  vec4 t = texture2D(map, v_uv);
  if (t.a <= 0.0) discard;
  vec3 c = t.rgb / t.a * v_color.rgb;
  float lumaTone = dot(c, vec3(0.299, 0.587, 0.114));
  c = clamp(mix(c, vec3(lumaTone), tone.a / 255.0) + tone.rgb / 255.0, 0.0, 1.0);
  float lumaPose = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(c, vec3(lumaPose), pose.x) * pose.y;
  c = mix(c, flash.rgb / 255.0, flash.a / 255.0);
  float a = t.a * v_color.a;
  gl_FragColor = vec4(c * a, a);
}`
const SHADOW_FS = /* glsl */ `
precision highp float;
uniform sampler2D map; varying vec2 v_uv; varying vec4 v_color;
void main() { if (texture2D(map, v_uv).a <= 0.0) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, v_color.a); }`

type Batch = THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial>

/** Sets a uniform the shader declares. */
export function setUniform(material: THREE.ShaderMaterial, name: string, value: unknown): void {
  const uniform = material.uniforms[name]
  if (!uniform) throw new Error(`The shader has no uniform ${name}`)
  uniform.value = value
}

/** Writes quads into a geometry, growing its buffers when they are too small. */
function fill(geometry: THREE.BufferGeometry, quads: readonly Quad[]): void {
  const vertices = quads.length * 6
  const room = (geometry.getAttribute('position') as THREE.BufferAttribute | undefined)?.count ?? 0
  if (room < vertices) {
    const grown = Math.max(6, vertices * 2)
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(grown * 4), 4).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(grown * 2), 2).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(grown * 4), 4).setUsage(THREE.DynamicDrawUsage))
  }
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute
  const color = geometry.getAttribute('color') as THREE.BufferAttribute
  let k = 0
  for (const quad of quads)
    for (const c of [0, 1, 2, 0, 2, 3]) {
      const corner = quad.corners[c] ?? [0, 0, 0]
      const st = quad.uv[c] ?? [0, 0]
      // A corner given its depth is handed to the chip undivided, so that its picture is mapped with the perspective.
      const w = quad.depths?.[c] ?? 1
      position.setXYZW(k, corner[0] * w, corner[1] * w, corner[2] * w, w)
      uv.setXY(k, st[0], st[1])
      color.setXYZW(k, quad.color[0], quad.color[1], quad.color[2], quad.alpha)
      k++
    }
  position.needsUpdate = true
  uv.needsUpdate = true
  color.needsUpdate = true
  geometry.setDrawRange(0, vertices)
}

export interface Overlay {
  texture(key: string, source: TexImageSource, wrap?: Wrap): void
  has(key: string): boolean
  /** The Pokémon's shadows, put into the world scene before it is drawn. */
  shadows(quads: readonly Quad[]): void
  /** Everything else, onto the screen after the world and its passes. */
  draw(layers: Layers, worldDepth: THREE.Texture, width: number, height: number): void
  dispose(): void
}

const NO_TONE = new THREE.Vector4(0, 0, 0, 0)
const NO_FLASH = new THREE.Vector4(0, 0, 0, 0)

export function createOverlay(renderer: THREE.WebGLRenderer, world: THREE.Scene): Overlay {
  const pictures = new Map<string, THREE.Texture>()
  const shadowMeshes: Batch[] = []
  const overlay = new THREE.Scene()
  const flat = new THREE.Camera()
  const batches: Batch[] = []
  const wrapOf = (w: Wrap['s']): THREE.Wrapping => (w === 'repeat' ? THREE.RepeatWrapping : w === 'mirror' ? THREE.MirroredRepeatWrapping : THREE.ClampToEdgeWrapping)
  const batchAt = (index: number): Batch => {
    const known = batches[index]
    if (known) return known
    const material = new THREE.RawShaderMaterial({
      vertexShader: QUAD_VS,
      fragmentShader: QUAD_FS,
      uniforms: {
        map: { value: null },
        worldDepth: { value: null },
        size: { value: new THREE.Vector2() },
        testWorld: { value: false },
        slack: { value: 0 },
        tone: { value: new THREE.Vector4() },
        flash: { value: new THREE.Vector4() },
        pose: { value: new THREE.Vector2(0, 1) },
      },
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
    })
    const batch = new THREE.Mesh(new THREE.BufferGeometry(), material)
    batch.frustumCulled = false
    overlay.add(batch)
    batches.push(batch)
    return batch
  }
  const shadowAt = (index: number): Batch => {
    const known = shadowMeshes[index]
    if (known) return known
    const material = new THREE.RawShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: SHADOW_FS, uniforms: { map: { value: null } }, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material)
    mesh.frustumCulled = false
    // Layer 1: drawn by the world's camera, never by the sun's shadow camera.
    mesh.layers.set(1)
    mesh.renderOrder = 10
    world.add(mesh)
    shadowMeshes.push(mesh)
    return mesh
  }
  /** One batch a picture: its texture, its colours, its blending and its depth. */
  const set = (batch: Batch, quads: readonly Quad[], item: Partial<Flat> & { depthTest: boolean; depthWrite: boolean; testWorld: boolean }, worldDepth: THREE.Texture, size: THREE.Vector2, order: number): void => {
    const material = batch.material
    setUniform(material, 'map', pictures.get(quads[0]?.texture ?? '') ?? null)
    setUniform(material, 'worldDepth', worldDepth)
    setUniform(material, 'size', size)
    setUniform(material, 'testWorld', item.testWorld)
    setUniform(material, 'slack', item.slack ?? 0)
    setUniform(material, 'tone', item.tone ? new THREE.Vector4(...item.tone) : NO_TONE)
    setUniform(material, 'flash', item.flash ? new THREE.Vector4(...item.flash) : NO_FLASH)
    setUniform(material, 'pose', new THREE.Vector2(item.grey ?? 0, item.bright ?? 1))
    material.depthTest = item.depthTest
    material.depthWrite = item.depthWrite
    material.blendEquation = item.blend === 'subtract' ? THREE.ReverseSubtractEquation : THREE.AddEquation
    material.blendSrc = THREE.OneFactor
    material.blendDst = item.blend === 'add' || item.blend === 'subtract' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor
    batch.renderOrder = order
    fill(batch.geometry, quads)
    batch.visible = true
  }
  return {
    texture(key, source, wrap = { s: 'clamp', t: 'clamp' }) {
      let texture = pictures.get(key)
      if (texture) texture.image = source
      else {
        texture = new THREE.Texture(source)
        texture.magFilter = THREE.NearestFilter
        texture.minFilter = THREE.NearestFilter
        texture.generateMipmaps = false
        texture.flipY = false
        texture.premultiplyAlpha = true
        texture.colorSpace = THREE.NoColorSpace
        pictures.set(key, texture)
      }
      texture.wrapS = wrapOf(wrap.s)
      texture.wrapT = wrapOf(wrap.t)
      texture.needsUpdate = true
    },
    has: (key) => pictures.has(key),
    shadows(quads) {
      for (const mesh of shadowMeshes) mesh.visible = false
      quads.forEach((quad, i) => {
        const mesh = shadowAt(i)
        setUniform(mesh.material, 'map', pictures.get(quad.texture) ?? null)
        fill(mesh.geometry, [quad])
        mesh.visible = true
      })
    },
    draw(layers, worldDepth, width, height) {
      renderer.setRenderTarget(null)
      renderer.clearDepth()
      for (const batch of batches) batch.visible = false
      const size = new THREE.Vector2(width, height)
      let used = 0
      const flatOne = (item: Flat): void => {
        // A Pokémon drawn through the battle's camera in depth can be hidden by the world; on the flat layer it never is.
        const solid = item.solid === true
        set(batchAt(used), [item.quad], { ...item, depthTest: solid, depthWrite: solid, testWorld: item.quad.world }, worldDepth, size, used)
        used++
      }
      layers.back.forEach(flatOne)
      ;[...layers.flat].sort((a, b) => a.depth - b.depth).forEach(flatOne)
      // Black and White's particles, batched by texture: hidden by the world's depth and by the Pokémon's (decision 510).
      let i = 0
      const particles = layers.particles
      while (i < particles.length) {
        const first = particles[i]
        if (!first) break
        let j = i
        while (j < particles.length && particles[j]?.texture === first.texture && particles[j]?.world === first.world) j++
        set(batchAt(used), particles.slice(i, j), { depthTest: true, depthWrite: false, testWorld: first.world }, worldDepth, size, used)
        used++
        i = j
      }
      layers.front.forEach(flatOne)
      renderer.render(overlay, flat)
    },
    dispose() {
      for (const texture of pictures.values()) texture.dispose()
      for (const mesh of [...batches, ...shadowMeshes]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    },
  }
}
