/**
 * The 2.5D scene drawn (decisions 484 to 486, 507, 510, 513 to 517): the MegaKit's place lit as its previews (a soft
 * banded sun with a rim and leaves lit through, a sky-and-ground ambient, soft shadows, haze in the horizon's colour,
 * light shafts, a light bloom, a colour grade), its leaves and grass swaying, wind lines, a weather in the 3D world, at
 * the DS's 256 × 192 and anti-aliased as the DS's 3D is (view_core.c:207). The Pokémon, their shadows and a move's
 * particles are drawn by overlay.ts through the same camera. Loaded on demand: three.js never joins the first download.
 */
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { TexturePass } from 'three/examples/jsm/postprocessing/TexturePass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { BwCamera } from '../animations/bw/camera'
import { floorGeometry, loadModels, placeProps, waterGeometry } from './kit'
import { type KitName, kitUrl, modelOf } from './kits'
import { CIRCLE_RADIUS, GROUNDS, type SceneName, sceneLayout } from './layout'
import { placeNamed } from './places'
import { lightAt } from './light'
import { type Particles, type Weather, moodOf } from './moods'
import { type Layers, type Wrap, createOverlay, setUniform } from './overlay'
import { FAR, NEAR, projection, view } from './projection'
import * as G from './shaders'
import { type Kind, surfaceOf, textureOf } from './surfaces'

export interface SceneLook {
  scene: SceneName
  weather: Weather
  /** Less motion (decision 514): nothing sways, no wind line passes, a weather's particles stand still. */
  still: boolean
  /** The encounter's hour, 0 to 23 (decision 275), and its minute: the light steps with it (decision 522). */
  hour: number
  minute?: number
}

export interface SceneView {
  size(width: number, height: number): void
  /** How far Trick Room has turned the world's colours to their negative, 0 to 1 (decision 518). */
  trickRoom(amount: number): void
  /** The weather shown from now on (decision 514), the place kept as it is. */
  weather(weather: Weather): void
  /** Whether a picture is already there. */
  has(key: string): boolean
  texture(key: string, source: TexImageSource, wrap?: Wrap): void
  /** One frame: the camera, what stands over the world, the scene's own clock in seconds, and how many times wider the camera sees (a giant on the scene). */
  draw(camera: BwCamera, layers: Layers, seconds: number, wide?: number): void
  /** What the last frame cost the device, for the board. */
  info(): { drawCalls: number; triangles: number }
  /** Drawn without a graphics chip (a software renderer): lighter, and to be drawn less often. */
  readonly software: boolean
  dispose(): void
}

/** The sun, towards it: behind the field and to the right, 38° up, so that leaves are lit through and shadows come forward. */
const SUN = new THREE.Vector3(0.45, 0.62, -0.65).normalize()
const WIND_DIR = new THREE.Vector2(0.97, 0.24).normalize()
const PARTICLE_KINDS: Readonly<Record<Particles['kind'], number>> = { rain: 0, hail: 1, snow: 2, sand: 3, leaves: 4 }
/** Where light shafts stand: degrees left of the default camera's −z, distance from it, width. */
const SHAFTS: readonly (readonly [number, number, number])[] = [[30, 40, 1.6], [20, 52, 2.4], [12, 46, 1.3], [26, 70, 2.6], [16, 86, 2], [34, 60, 1.8], [6, 58, 1.5], [22, 34, 1.1]]
/** three's mergeGeometries as it behaves: typed as never failing, it gives null when the parts do not share their attributes. */
const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry | null => mergeGeometries(parts)
const LINES = 32
const SEGMENTS = 40

/**
 * Each texture of the kits as first loaded, by its kit and file, kept for every scene after (decision 526). A scene that ends
 * lets go of its copy on the graphics chip; the next scene puts the same picture there again without fetching it.
 */
const textures = new Map<string, Promise<THREE.Texture>>()
const textureLoader = new THREE.TextureLoader()

/** The texture a kit's surface is drawn with in a place; none for a surface drawn in one colour. */
function textureFor(scene: SceneName, kit: KitName, surface: string): Promise<THREE.Texture | undefined> {
  const file = textureOf(scene, kit, surface)
  return file === undefined ? Promise.resolve(undefined) : textureNamed(kit, file)
}

function textureNamed(kit: KitName, file: string): Promise<THREE.Texture> {
  const name = `${kit}/${file}`
  const known = textures.get(name)
  if (known) return known
  const loading = textureLoader.loadAsync(`${kitUrl(kit)}${file}`).then((texture) => {
    texture.flipY = false
    texture.colorSpace = THREE.SRGBColorSpace
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = 4
    return texture
  })
  textures.set(name, loading)
  // One that could not be loaded is asked for again by the next scene that needs it.
  loading.catch(() => {
    if (textures.get(name) === loading) textures.delete(name)
  })
  return loading
}

/**
 * Starts fetching and reading a place's models and textures, so that its scene, built a moment later, finds them ready: as a
 * fight starts, while its entry plays (decision 526). What fails here is said by the scene that needs it.
 */
export function prepareScene(scene: SceneName): void {
  loadModels(new Set(sceneLayout(scene).props.map((prop) => prop.model)))
    .then((models) => {
      for (const model of models.values()) for (const part of model.parts) textureFor(scene, part.kit, part.surface).catch(() => undefined)
    })
    .catch(() => undefined)
}

export async function createScene(canvas: HTMLCanvasElement, look: SceneLook): Promise<SceneView> {
  let mood = moodOf(look.scene, look.weather)
  const layout = sceneLayout(look.scene)
  // The games' light at the hour: its colour tints the sun, the ambient and the sky, its strength dims them (decision 522).
  const hourLight = lightAt(look.scene, look.hour, look.minute)
  const lit = new THREE.Color(...hourLight.colour)
  const colour = (hex: string): THREE.Color => new THREE.Color(hex)
  const byHour = (hex: string, power = 1): THREE.Color => colour(hex).multiply(lit).multiplyScalar(hourLight.strength ** power)
  /** A colour kept as written, for what is drawn after the tone mapping (the weather's particles). */
  const shown = (hex: string): THREE.Color => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
  // A browser drawing without a graphics chip (SwiftShader, llvmpipe) would starve the page: such a device gets a lighter scene,
  // without shadows, bloom, anti-aliasing or scattered grass, and fewer falling things. Denborn's own; no rule of the fight.
  const context = renderer.getContext()
  const chip = context.getExtension('WEBGL_debug_renderer_info')
  const software = /swiftshader|llvmpipe|software|basic render/i.test(chip ? String(context.getParameter(chip.UNMASKED_RENDERER_WEBGL)) : '')
  renderer.setPixelRatio(1)
  renderer.autoClear = false
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = mood.exposure
  renderer.shadowMap.enabled = !software
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.info.autoReset = false

  const scene = new THREE.Scene()
  // Everything of the world in one group; the Pokémon's shadows are put in the scene beside it.
  const world = new THREE.Group()
  scene.add(world)
  const horizon = byHour(mood.horizon, 1.5)
  scene.fog = new THREE.FogExp2(mood.haze ? byHour(mood.haze, 1.5) : horizon, mood.hazeDensity)

  // Shared by every material of the place, so that one change reaches all: the clock is set every frame, the rest by the weather.
  const clock: THREE.IUniform<number> = { value: 0 }
  const windStrength: THREE.IUniform<number> = { value: mood.wind }
  const wet: THREE.IUniform<number> = { value: mood.wet }
  const snow: THREE.IUniform<number> = { value: mood.snow }
  const wind = { uTime: clock, uWind: windStrength, uWindDir: { value: WIND_DIR } }
  const shared: Record<string, THREE.IUniform> = {
    ...wind,
    uWrap: { value: 0.6 },
    uBands: { value: 0.3 },
    uRim: { value: 0.35 },
    uTranslucency: { value: 0.6 },
    uWet: wet,
    uSnow: snow,
    uGrassA: { value: colour(mood.grassA) },
    uGrassB: { value: colour(mood.grassB) },
    uGrassDry: { value: colour(mood.grassDry) },
    uDirt: { value: colour(mood.dirt) },
    uDirtDark: { value: colour(mood.dirtDark) },
    uPath: { value: Array.from({ length: 8 }, (_, i) => new THREE.Vector2(...(layout.path[Math.min(i, layout.path.length - 1)] ?? [0, 0]))) },
    uPathCount: { value: layout.path.length },
    uPathWidth: { value: layout.pathWidth },
    uClear: { value: GROUNDS.map(([x, , z]) => new THREE.Vector2(x, z)) },
    uClearing: { value: layout.clearing },
    uBaseRadius: { value: CIRCLE_RADIUS },
    uSand: { value: placeNamed(look.scene).ground.sand ? 1 : 0 },
  }

  const disposables: { dispose(): void }[] = []
  const stylize = (material: THREE.MeshLambertMaterial, kind: Kind | 'ground', aoFloor: number, clip = false): THREE.MeshLambertMaterial => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared, { uAOFloor: { value: aoFloor } })
      shader.defines = { ...shader.defines, [`MK_${kind.toUpperCase()}`]: '', ...(clip ? { MK_CLIP: '' } : {}) }
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${G.WIND}\nattribute vec4 aWind; attribute vec4 aCanopy; attribute vec3 aTint; attribute float aAO;\nvarying vec3 vWorld; varying vec3 vTint; varying float vAO; varying float vInside;`)
        .replace('#include <beginnormal_vertex>', VERTEX_NORMAL)
        .replace('#include <begin_vertex>', VERTEX_WIND)
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vWorld; varying vec3 vTint; varying float vAO; varying float vInside;\nuniform float uWet; uniform float uSnow; uniform float uRim; uniform float uTranslucency; uniform float uAOFloor;\nuniform vec2 uClear[2]; uniform float uBaseRadius;\nfloat mkBaseDistance(vec2 p) { return min(length(p - uClear[0]), length(p - uClear[1])); }\n${G.NOISE}\n#ifdef MK_GROUND\n${G.GROUND}\n#endif`,
        )
        .replace('#include <lights_lambert_pars_fragment>', G.LIGHT)
        .replace('#include <map_fragment>', FRAGMENT_COLOUR)
        .replace('#include <normal_fragment_maps>', FRAGMENT_SURFACE)
        .replace('#include <lights_fragment_end>', FRAGMENT_LIGHT)
        .replace('#include <fog_fragment>', FRAGMENT_FOG)
    }
    material.customProgramCacheKey = () => `mk-${kind}${clip ? '-clip' : ''}`
    disposables.push(material)
    return material
  }
  /** The shadow a swaying thing casts sways with it. */
  const swayingDepth = (): THREE.MeshDepthMaterial => {
    const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, wind)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${G.WIND}\nattribute vec4 aWind;`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += mkWind(transformed, aWind);')
    }
    material.customProgramCacheKey = () => 'mk-depth-wind'
    disposables.push(material)
    return material
  }

  // The sky: painted, with clouds; it shows when a move's camera lifts.
  const skyMaterial = new THREE.ShaderMaterial({
    vertexShader: G.SKY_VS,
    fragmentShader: G.SKY_FS,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: byHour(mood.zenith, 1.5) },
      uHorizon: { value: horizon },
      uSunDir: { value: SUN },
      uSunColor: { value: colour(mood.sun) },
      uCloudLight: { value: byHour(mood.cloud, 1.5) },
      uCloudShade: { value: byHour(mood.cloudShade, 1.5) },
      uSkyTime: { value: 0 },
      uCover: { value: mood.cover },
      uCirrus: { value: mood.cirrus },
    },
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 24), skyMaterial)
  sky.renderOrder = -10
  sky.frustumCulled = false
  world.add(sky)
  disposables.push(sky.geometry, skyMaterial)

  // The sun with soft shadows over the field, and the sky's and the ground's light.
  const sun = new THREE.DirectionalLight(colour(mood.sun).multiply(lit), mood.sunPower * hourLight.strength)
  sun.target.position.set(-10, 0, -18)
  sun.position.copy(sun.target.position).addScaledVector(SUN, 160)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 400 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 0.05
  sun.shadow.radius = 2.5
  sun.shadow.intensity = 0.8
  const hemisphere = new THREE.HemisphereLight(byHour(mood.hemiSky), byHour(mood.hemiGround), mood.hemi)
  world.add(sun, sun.target, hemisphere)

  const floor = new THREE.Mesh(floorGeometry(look.scene), stylize(new THREE.MeshLambertMaterial(), 'ground', 1))
  floor.receiveShadow = true
  world.add(floor)
  disposables.push(floor.geometry)

  // A sea or a lake, lit as the floor is; the floor hides it where it stands higher.
  const { water } = placeNamed(look.scene)
  if (water) {
    const material = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false })
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uTime: clock, uShallow: { value: colour(water.shallow) }, uDeep: { value: colour(water.deep) }, uFoam: { value: colour(water.foam) } })
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aDepth; varying float vDepth; varying vec2 vWater;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDepth = aDepth; vWater = position.xz;')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${G.WATER_PARS}`).replace('#include <map_fragment>', G.WATER_COLOUR)
    }
    material.customProgramCacheKey = () => 'mk-water'
    const sheet = new THREE.Mesh(waterGeometry(look.scene, water.level), material)
    sheet.receiveShadow = true
    sheet.frustumCulled = false
    world.add(sheet)
    disposables.push(sheet.geometry, material)
  }

  const props = software ? layout.props.filter((prop) => !/^(Grass|Clover|Flower)/.test(prop.model)) : layout.props
  const models = await loadModels(new Set(props.map((prop) => prop.model)))
  // Each mesh's kit and material, from the key it was merged under (`kit/material`, `:still` for one that casts no shadow).
  const placed = [...placeProps(look.scene, props, models)].map(([key, geometries]) => {
    const [material = '', still] = key.split(':')
    return { ...modelOf(material), still, geometries }
  })
  // Every texture the place needs at once, not one after another.
  const maps = new Map(await Promise.all(placed.map(async ({ kit, name }) => [`${kit}/${name}`, await textureFor(look.scene, kit, name)] as const)))
  for (const texture of new Set(maps.values())) if (texture) disposables.push(texture)
  for (const { kit, name, still, geometries } of placed) {
    const surface = surfaceOf(kit, name)
    const merged = merge(geometries)
    for (const geometry of geometries) geometry.dispose()
    if (!merged) throw new Error(`The ${kit} kit's ${name} could not be put together`)
    const material = stylize(
      new THREE.MeshLambertMaterial({
        map: maps.get(`${kit}/${name}`) ?? null,
        // A surface with no texture is its colour; one that shows through (glass) lets what is behind it show.
        ...(surface.colour ? { color: new THREE.Color(surface.colour) } : {}),
        ...(surface.opacity !== undefined && surface.opacity < 1 ? { transparent: true, opacity: surface.opacity, depthWrite: false } : {}),
        alphaTest: surface.alphaTest,
        alphaToCoverage: surface.alphaTest > 0,
        side: surface.double ? THREE.DoubleSide : THREE.FrontSide,
      }),
      surface.kind,
      surface.aoFloor,
      // Path stones and pebbles stop at a battle circle's edge (decision 517).
      kit === 'megakit' && name === 'PathRocks',
    )
    const mesh = new THREE.Mesh(merged, material)
    mesh.castShadow = surface.casts && still === undefined
    mesh.receiveShadow = true
    if (mesh.castShadow && surface.sway > 0) mesh.customDepthMaterial = swayingDepth()
    mesh.frustumCulled = false
    world.add(mesh)
    disposables.push(merged)
  }

  const shaftMaterial = shafts(world, mood.shafts, colour(mood.sun))
  const lineMaterial = windLines(world, look.still ? 0 : mood.lines, 0.8 + 0.4 * Math.min(2, mood.wind))
  disposables.push(shaftMaterial, lineMaterial)

  const camera = new THREE.PerspectiveCamera()
  camera.matrixAutoUpdate = false
  camera.matrixWorldAutoUpdate = false
  camera.near = NEAR
  camera.far = FAR
  camera.projectionMatrix.fromArray(projection())
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  camera.layers.enable(1)

  const lighter = (particles: Particles): Particles => (software ? { ...particles, count: Math.ceil(particles.count / 4) } : particles)
  let weather = mood.particles ? weatherLayer(lighter(mood.particles), shown) : undefined

  let width = 256
  let height = 192
  const target = (w: number, h: number): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: software ? 0 : 4, depthTexture: new THREE.DepthTexture(w, h) })
  let worldTarget = target(width, height)
  const composer = new EffectComposer(renderer)
  const texturePass = new TexturePass(worldTarget.texture)
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uSaturation: { value: mood.saturation }, uContrast: { value: mood.contrast }, uTint: { value: new THREE.Vector3(...mood.tint) }, uVignette: { value: 0.25 } },
    vertexShader: G.GRADE_VS,
    fragmentShader: G.GRADE_FS,
  })
  composer.addPass(texturePass)
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.22 * mood.bloom, 0.5, 0.82)
  bloom.enabled = !software
  composer.addPass(bloom)
  composer.addPass(grade)
  composer.addPass(new OutputPass())
  const negative = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uNegative: { value: 0 } }, vertexShader: G.GRADE_VS, fragmentShader: G.NEGATIVE_FS })
  negative.enabled = false
  composer.addPass(negative)
  const overlay = createOverlay(renderer, scene)
  const worldView = new THREE.Matrix4()
  let wideShown = 1

  /** Everything a weather changes, the place kept as it is (decision 514). */
  const apply = (next: Weather): void => {
    mood = moodOf(look.scene, next)
    renderer.toneMappingExposure = mood.exposure
    const fog = scene.fog as THREE.FogExp2
    fog.color.copy(mood.haze ? byHour(mood.haze, 1.5) : byHour(mood.horizon, 1.5))
    fog.density = mood.hazeDensity
    windStrength.value = mood.wind
    wet.value = mood.wet
    snow.value = mood.snow
    setUniform(skyMaterial, 'uZenith', byHour(mood.zenith, 1.5))
    setUniform(skyMaterial, 'uHorizon', byHour(mood.horizon, 1.5))
    setUniform(skyMaterial, 'uSunColor', colour(mood.sun))
    setUniform(skyMaterial, 'uCloudLight', byHour(mood.cloud, 1.5))
    setUniform(skyMaterial, 'uCloudShade', byHour(mood.cloudShade, 1.5))
    setUniform(skyMaterial, 'uCover', mood.cover)
    setUniform(skyMaterial, 'uCirrus', mood.cirrus)
    sun.color.copy(colour(mood.sun).multiply(lit))
    sun.intensity = mood.sunPower * hourLight.strength
    hemisphere.color.copy(byHour(mood.hemiSky))
    hemisphere.groundColor.copy(byHour(mood.hemiGround))
    hemisphere.intensity = mood.hemi
    setUniform(shaftMaterial, 'uShaftStrength', 0.12 * mood.shafts)
    setUniform(shaftMaterial, 'uShaftColor', colour(mood.sun))
    setUniform(lineMaterial, 'uLineCount', look.still ? 0 : mood.lines)
    setUniform(lineMaterial, 'uLineSpeed', 0.8 + 0.4 * Math.min(2, mood.wind))
    bloom.strength = 0.22 * mood.bloom
    setUniform(grade.material, 'uSaturation', mood.saturation)
    setUniform(grade.material, 'uContrast', mood.contrast)
    setUniform(grade.material, 'uTint', new THREE.Vector3(...mood.tint))
    weather?.dispose()
    weather = mood.particles ? weatherLayer(lighter(mood.particles), shown) : undefined
  }
  let weatherShown = look.weather
  let drawCalls = 0
  let triangles = 0

  return {
    size(w, h) {
      width = w
      height = h
      renderer.setSize(w, h, false)
      worldTarget.dispose()
      worldTarget = target(w, h)
      texturePass.map = worldTarget.texture
      composer.setPixelRatio(1)
      composer.setSize(w, h)
    },
    trickRoom(amount) {
      negative.enabled = amount > 0
      setUniform(negative.material, 'uNegative', amount)
    },
    weather(next) {
      if (next === weatherShown) return
      weatherShown = next
      apply(next)
    },
    has: (key) => overlay.has(key),
    texture: (key, source, wrap) => {
      overlay.texture(key, source, wrap)
    },
    draw(bw, layers, seconds, wide = 1) {
      const time = look.still ? 0 : seconds
      if (wide !== wideShown) {
        wideShown = wide
        camera.projectionMatrix.fromArray(projection(wide))
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      }
      clock.value = time
      setUniform(skyMaterial, 'uSkyTime', time * mood.cloudSpeed)
      setUniform(shaftMaterial, 'uShaftTime', time)
      setUniform(lineMaterial, 'uLineTime', time)
      worldView.fromArray(view(bw))
      camera.matrixWorldInverse.copy(worldView)
      camera.matrixWorld.copy(worldView).invert()
      renderer.info.reset()
      overlay.shadows(layers.shadows)
      renderer.setRenderTarget(worldTarget)
      renderer.clear()
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      composer.render()
      const depth = worldTarget.depthTexture
      if (!depth) throw new Error('The scene has no depth to hide things by')
      overlay.draw(layers, depth, width, height)
      if (weather) {
        setUniform(weather.material, 'time', time)
        setUniform(weather.material, 'viewport', new THREE.Vector2(width, height))
        setUniform(weather.material, 'worldDepth', depth)
        setUniform(weather.material, 'viewProjection', new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        renderer.render(weather.scene, weather.camera)
      }
      drawCalls = renderer.info.render.calls
      triangles = renderer.info.render.triangles
    },
    info: () => ({ drawCalls, triangles }),
    software,
    dispose() {
      overlay.dispose()
      weather?.dispose()
      for (const each of disposables) each.dispose()
      worldTarget.dispose()
      composer.dispose()
      renderer.dispose()
      // Browsers keep a handful of WebGL contexts: this one is given back now.
      renderer.forceContextLoss()
    },
  }
}

const VERTEX_NORMAL = /* glsl */ `#include <beginnormal_vertex>
#ifdef MK_CANOPY
  objectNormal = normalize(mix(objectNormal, normalize(position - aCanopy.xyz), 0.85));
#endif
#ifdef MK_GRASS
  objectNormal = normalize(mix(objectNormal, vec3(0.0, 1.0, 0.0), 0.8));
#endif`

const VERTEX_WIND = /* glsl */ `#include <begin_vertex>
#ifndef MK_GROUND
  transformed += mkWind(transformed, aWind);
  vTint = aTint;
  vAO = aAO;
  vInside = clamp(length(position - aCanopy.xyz) / max(aCanopy.w, 0.001), 0.0, 1.0);
#endif
vWorld = transformed;`

const FRAGMENT_COLOUR = /* glsl */ `#include <map_fragment>
#if defined(USE_MAP) && (defined(MK_CANOPY) || defined(MK_PLANT))
  // Sparse leaves lose their alpha in the smaller mipmaps and far trees go bare: alpha is raised a quarter a mip level.
  vec2 mkTexel = vMapUv * vec2(textureSize(map, 0));
  float mkMip = max(0.0, 0.5 * log2(max(dot(dFdx(mkTexel), dFdx(mkTexel)), dot(dFdy(mkTexel), dFdy(mkTexel)))));
  diffuseColor.a *= 1.0 + mkMip * 0.25;
#endif
#ifdef MK_CLIP
  // Stones are cut where they would enter a battle circle (decision 517).
  if (mkBaseDistance(vWorld.xz) < uBaseRadius + 0.12) discard;
#endif
#ifdef MK_GROUND
  diffuseColor.rgb = mkGround(vWorld.xz);
  float mkBase = mkOnBase(vWorld.xz);
#else
  #ifdef MK_CANOPY
    diffuseColor.rgb = vTint * mix(0.62, 1.0, smoothstep(0.2, 1.0, vInside));
  #else
    diffuseColor.rgb *= vTint;
  #endif
  diffuseColor.rgb *= mix(uAOFloor, 1.0, vAO);
#endif`

const FRAGMENT_SURFACE = /* glsl */ `#include <normal_fragment_maps>
#if defined(MK_CANOPY) || defined(MK_GRASS)
  normal = normalize(vNormal);
#endif
vec3 mkUp = inverseTransformDirection(normal, viewMatrix);
float mkSnow = uSnow * smoothstep(0.45, 0.85, mkUp.y);
#ifdef MK_GROUND
  // A battle circle stays clear under snow (decision 516).
  mkSnow *= 1.0 - 0.75 * mkBase;
#endif
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0), mkSnow);
#if defined(MK_GROUND) || defined(MK_ROCK) || defined(MK_BARK)
  diffuseColor.rgb *= 1.0 - 0.18 * uWet;
#endif`

const FRAGMENT_LIGHT = /* glsl */ `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{
  vec3 mkL = directionalLights[0].direction;
  vec3 mkV = normalize(vViewPosition);
  float mkRim = pow(1.0 - clamp(dot(normal, mkV), 0.0, 1.0), 3.0) * clamp(dot(normal, mkL) + 0.5, 0.0, 1.0);
  reflectedLight.directDiffuse += mkRim * uRim * directionalLights[0].color * material.diffuseColor * RECIPROCAL_PI;
  #if defined(MK_CANOPY) || defined(MK_GRASS) || defined(MK_PLANT)
    float mkBack = pow(clamp(dot(-mkV, mkL), 0.0, 1.0), 3.0);
    reflectedLight.directDiffuse += mkBack * uTranslucency * directionalLights[0].color * material.diffuseColor * RECIPROCAL_PI * (0.4 + 0.6 * vInside);
  #endif
}
#endif`

const FRAGMENT_FOG = /* glsl */ `#if defined(MK_GROUND) && defined(USE_FOG)
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp(- fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
    float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  // However thick the haze, a battle circle shows through it (decision 516).
  fogFactor = mix(fogFactor, min(fogFactor, 0.3), mkBase);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#else
  #include <fog_fragment>
#endif`

/** Light shafts between the trees, along the sun. */
function shafts(scene: THREE.Object3D, strength: number, sunColour: THREE.Color): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    vertexShader: G.SHAFT_VS,
    fragmentShader: G.SHAFT_FS,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    fog: false,
    uniforms: { uSunDir: { value: SUN }, uShaftTime: { value: 0 }, uShaftColor: { value: sunColour }, uShaftStrength: { value: 0.12 * strength } },
  })
  const shaft: number[] = []
  const corner: number[] = []
  const seed: number[] = []
  const index: number[] = []
  SHAFTS.forEach(([yaw, distance, width], k) => {
    const a = (yaw * Math.PI) / 180
    const x = 6.7 - distance * Math.sin(a)
    const z = 17.3 - distance * Math.cos(a)
    for (const [t, s] of [[0, -1], [1, -1], [1, 1], [0, 1]] as const) {
      shaft.push(x, z, 40, width)
      corner.push(t, s)
      seed.push(k / SHAFTS.length)
    }
    index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3)
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((shaft.length / 4) * 3), 3))
  geometry.setAttribute('aShaft', new THREE.Float32BufferAttribute(shaft, 4))
  geometry.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 2))
  geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1))
  geometry.setIndex(index)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  scene.add(mesh)
  return material
}

/** Thin white wind lines that pass now and then, more with a stronger wind (decision 514). */
function windLines(scene: THREE.Object3D, count: number, speed: number): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    vertexShader: G.LINE_VS,
    fragmentShader: G.LINE_FS,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    fog: false,
    uniforms: { uLineTime: { value: 0 }, uLineCount: { value: count }, uWindDir: { value: WIND_DIR }, uLineSpeed: { value: speed }, uLineAlpha: { value: 0.6 } },
  })
  const line: number[] = []
  const index: number[] = []
  for (let i = 0; i < LINES; i++)
    for (let s = 0; s <= SEGMENTS; s++) {
      line.push(i, s / SEGMENTS, -1, i, s / SEGMENTS, 1)
      const v = (i * (SEGMENTS + 1) + s) * 2
      if (s < SEGMENTS) index.push(v, v + 2, v + 1, v + 1, v + 2, v + 3)
    }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(line.length), 3))
  geometry.setAttribute('aLine', new THREE.Float32BufferAttribute(line, 3))
  geometry.setIndex(index)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 6
  scene.add(mesh)
  return material
}

/**
 * A weather's particles, drawn after the Pokémon so that rain falls in front of them too, hidden only by the 3D world in
 * front of them (a proposal: how the games place a weather against the Pokémon is not read yet). They fill the air the
 * games' cameras see: their screen's top is 6 to 8 units up across the field.
 */
function weatherLayer(particles: Particles, shown: (hex: string) => THREE.Color): { scene: THREE.Scene; camera: THREE.Camera; material: THREE.RawShaderMaterial; dispose(): void } {
  const material = new THREE.RawShaderMaterial({
    vertexShader: G.WEATHER_VS,
    fragmentShader: G.WEATHER_FS,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      viewProjection: { value: new THREE.Matrix4() },
      viewport: { value: new THREE.Vector2(256, 192) },
      time: { value: 0 },
      kind: { value: PARTICLE_KINDS[particles.kind] },
      boxMin: { value: new THREE.Vector3(-44, 0, -62) },
      boxSize: { value: new THREE.Vector3(62, 12, 80) },
      windDir: { value: WIND_DIR },
      speed: { value: particles.speed },
      drift: { value: particles.drift },
      size: { value: particles.size },
      streak: { value: particles.streak },
      colourA: { value: shown(particles.colours[0]) },
      colourB: { value: shown(particles.colours[1]) },
      worldDepth: { value: null },
      opacity: { value: particles.opacity },
    },
  })
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
  geometry.setAttribute('corner', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  // Where each starts and how fast it goes: the same every time.
  const seeds = new Float32Array(particles.count * 4)
  let s = 7
  for (let i = 0; i < seeds.length; i++) seeds[i] = (s = (s * 16807) % 2147483647) / 2147483647
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4))
  geometry.instanceCount = particles.count
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  const scene = new THREE.Scene()
  scene.add(mesh)
  return {
    scene,
    camera: new THREE.Camera(),
    material,
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
