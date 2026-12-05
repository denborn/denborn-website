/**
 * A particle set of Black and White 2's battle (decision 483) as the app
 * reads it: its emitters and its textures, converted once when the
 * animations are pinned from the decompilation's own description of them
 * (`res/particles/btlv_effvm_particles/<n>/particles.json` of
 * fuddlesworth/pokebw2 at commit 0d9be105), the fields keeping the data
 * format's names. Fixed-point fields are the games' integers: 4096ths, angles
 * in 65536ths of a turn, colours and alphas 0 to 31, lives in frames. A file
 * from outside is untrusted: it is checked here before anything reads it.
 */
import { z } from 'zod'

const int = z.number().int().min(-0x80000000).max(0xffffffff)
const vec = z.object({ x: int, y: int, z: int })
const color = z.object({ red: z.number().int().min(0).max(31), green: z.number().int().min(0).max(31), blue: z.number().int().min(0).max(31) })
const drawType = z.enum(['billboard', 'directional_billboard', 'polygon', 'directional_polygon'])
const rotAxis = z.enum(['y', 'xyz'])
const plane = z.enum(['xy', 'xz'])
const textureIndex = z.number().int().min(0).max(255)

const scaleAnim = z.object({ start: int, mid: int, end: int, in: int, out: int, loop: z.boolean() })
const colorAnim = z.object({ start: color, end: color, in: int, peak: int, out: int, randomStart: z.boolean(), loop: z.boolean(), interpolate: z.boolean() })
const alphaAnim = z.object({ start: int, mid: int, end: int, randomRange: int, loop: z.boolean(), in: int, out: int })
const textureAnim = z.object({ textures: z.array(textureIndex).min(1).max(16), step: int, randomStart: z.boolean(), loop: z.boolean() })
const child = z.object({
  hasBehaviors: z.boolean(),
  hasScaleAnim: z.boolean(),
  hasAlphaAnim: z.boolean(),
  rotationType: z.enum(['none', 'angle', 'angle_and_velocity']),
  followEmitter: z.boolean(),
  useChildColor: z.boolean(),
  drawType,
  polygonRotAxis: rotAxis,
  polygonReferencePlane: plane,
  randomInitVelMag: int,
  endScale: int,
  lifeTime: int,
  velocityRatio: int,
  scaleRatio: int,
  color,
  emissionCount: int,
  emissionDelay: int,
  emissionInterval: int,
  texture: textureIndex,
  textureRepeatShiftS: int,
  textureRepeatShiftT: int,
  flipTextureS: z.boolean(),
  flipTextureT: z.boolean(),
  dirFromPosition: z.boolean(),
})

export const particleEmitter = z.object({
  emissionType: z.enum(['point', 'sphere_surface', 'circle_border', 'circle_border_uniform', 'sphere', 'circle', 'cylinder_surface', 'cylinder', 'hemisphere_surface', 'hemisphere']),
  drawType,
  emissionAxis: z.enum(['z', 'y', 'x', 'emitter']),
  hasRotation: z.boolean(),
  randomInitAngle: z.boolean(),
  autoTerminate: z.boolean(),
  followEmitter: z.boolean(),
  polygonRotAxis: rotAxis,
  polygonReferencePlane: plane,
  randomLoopOffset: z.boolean(),
  drawChildrenFirst: z.boolean(),
  hideParent: z.boolean(),
  relativeToBasePos: z.boolean(),
  emitterBasePos: vec,
  emissionCount: int,
  radius: int,
  length: int,
  axis: vec,
  color,
  initVelPositionAmplifier: int,
  initVelAxisAmplifier: int,
  baseScale: int,
  aspectRatio: int,
  startDelay: int,
  minRotation: int,
  maxRotation: int,
  initAngle: int,
  emitterLifeTime: int,
  particleLifeTime: int,
  scaleVariance: int,
  lifeTimeVariance: int,
  velocityVariance: int,
  emissionInterval: int,
  baseAlpha: z.number().int().min(0).max(31),
  airResistance: int,
  texture: textureIndex,
  loopTime: int,
  dirStretch: int,
  textureRepeatShiftS: int,
  textureRepeatShiftT: int,
  scaleAnimDir: z.enum(['xy', 'x', 'y']),
  dirFromPosition: z.boolean(),
  flipTextureS: z.boolean(),
  flipTextureT: z.boolean(),
  polygonX: int,
  polygonY: int,
  scaleAnim: scaleAnim.optional(),
  colorAnim: colorAnim.optional(),
  alphaAnim: alphaAnim.optional(),
  textureAnim: textureAnim.optional(),
  childResource: child.optional(),
  gravityBehavior: z.object({ magnitude: vec }).optional(),
  randomBehavior: z.object({ magnitude: vec, applyInterval: int }).optional(),
  magnetBehavior: z.object({ target: vec, force: int }).optional(),
  spinBehavior: z.object({ angle: int, axis: z.enum(['x', 'y', 'z']) }).optional(),
  collisionPlaneBehavior: z.object({ y: int, elasticity: int, type: z.enum(['kill', 'bounce']) }).optional(),
  convergenceBehavior: z.object({ target: vec, force: int }).optional(),
})

/** A texture: where it is in the set's picture, its size, and how it repeats past its edge. */
const particleTexture = z.object({
  x: z.number().int().min(0).max(8192),
  y: z.number().int().min(0).max(8192),
  width: z.union([z.literal(8), z.literal(16), z.literal(32), z.literal(64), z.literal(128), z.literal(256), z.literal(512), z.literal(1024)]),
  height: z.union([z.literal(8), z.literal(16), z.literal(32), z.literal(64), z.literal(128), z.literal(256), z.literal(512), z.literal(1024)]),
  repeat: z.enum(['none', 's', 't', 'st']),
  flip: z.enum(['none', 's', 't', 'st']),
})

export const particleResource = z.strictObject({
  emitters: z.array(particleEmitter).max(64),
  textures: z.array(particleTexture).max(64),
})

export type ParticleEmitterData = z.infer<typeof particleEmitter>
export type ParticleTextureData = z.infer<typeof particleTexture>
export type ParticleResource = z.infer<typeof particleResource>
