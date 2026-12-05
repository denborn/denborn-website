import { describe, expect, it } from 'vitest'
import { SplRandom } from './fixed'
import type { ParticleEmitterData, ParticleResource } from './particle-resource'
import { ParticleSystem } from './particles'

/** A made-up emitter: one particle, shot up along its axis, pulled down, growing, bouncing on the ground. */
const emitter = (fields: Partial<ParticleEmitterData> = {}): ParticleEmitterData => ({
  emissionType: 'point',
  drawType: 'billboard',
  emissionAxis: 'z',
  hasRotation: false,
  randomInitAngle: false,
  autoTerminate: true,
  followEmitter: false,
  polygonRotAxis: 'y',
  polygonReferencePlane: 'xy',
  randomLoopOffset: false,
  drawChildrenFirst: true,
  hideParent: false,
  relativeToBasePos: false,
  emitterBasePos: { x: 0, y: 17359, z: 0 },
  emissionCount: 4096,
  radius: 0,
  length: 0,
  axis: { x: 0, y: 4096, z: 0 },
  color: { red: 19, green: 31, blue: 19 },
  initVelPositionAmplifier: 0,
  initVelAxisAmplifier: 1218,
  baseScale: 6334,
  aspectRatio: 4096,
  startDelay: 0,
  minRotation: 0,
  maxRotation: 0,
  initAngle: 0,
  emitterLifeTime: 1,
  particleLifeTime: 70,
  scaleVariance: 0,
  lifeTimeVariance: 0,
  velocityVariance: 0,
  emissionInterval: 1,
  baseAlpha: 31,
  airResistance: 128,
  texture: 0,
  loopTime: 1,
  dirStretch: 0,
  textureRepeatShiftS: 0,
  textureRepeatShiftT: 0,
  scaleAnimDir: 'xy',
  dirFromPosition: false,
  flipTextureS: false,
  flipTextureT: false,
  polygonX: 0,
  polygonY: 0,
  scaleAnim: { start: 1584, mid: 4096, end: 4096, in: 46, out: 46, loop: false },
  gravityBehavior: { magnitude: { x: 0, y: -183, z: 0 } },
  collisionPlaneBehavior: { y: 0, elasticity: 2457, type: 'bounce' },
  ...fields,
})
const resource = (...emitters: ParticleEmitterData[]): ParticleResource => ({ emitters, textures: [] })

describe("Black and White's particles", () => {
  it('shoot a particle along its axis, scaled by 255/256, and pull it down and grow it each frame', () => {
    const system = new ParticleSystem(resource(emitter()), new SplRandom(0))
    const made = system.createEmitter(0, (each) => {
      each.position = [2048, 18997, 29952]
    })
    system.update()
    const [particle] = made?.parents ?? []
    expect(particle?.velocity[1]).toBe(1030)
    expect(particle?.position[1]).toBe(1030)
    expect(particle?.animScale).toBe(1584)
    expect(particle?.lifeTime).toBe(70)
    system.update()
    expect(particle?.velocity[1]).toBe(847)
    expect(particle?.position[1]).toBe(1877)
    expect(particle?.animScale).toBe(1747)
  })

  it('bounce a particle off the ground, then let it go once its life is over, and the emitter with it', () => {
    const system = new ParticleSystem(resource(emitter()), new SplRandom(0))
    system.createEmitter(0, (each) => {
      each.position = [2048, 18997, 29952]
    })
    const heights: number[] = []
    for (let frame = 0; frame < 30; frame++) {
      system.update()
      const [particle] = system.emitters[0]?.parents ?? []
      if (particle) heights.push(particle.emitterPos[1] + particle.position[1])
    }
    // It never sinks under the ground by more than a frame's fall.
    expect(Math.min(...heights)).toBeGreaterThan(-4096)
    expect(heights.findIndex((height, at) => at > 0 && height > (heights[at - 1] ?? 0) && (heights[at - 1] ?? 0) < 4096)).toBeGreaterThan(0)
    for (let frame = 0; frame < 50; frame++) system.update()
    expect(system.alive).toBe(false)
  })

  it('keep the fraction of a count from one emission to the next', () => {
    const system = new ParticleSystem(resource(emitter({ emissionCount: 6144, emitterLifeTime: 4, gravityBehavior: undefined, collisionPlaneBehavior: undefined })), new SplRandom(1))
    const made = system.createEmitter(0)
    const counts: number[] = []
    for (let frame = 0; frame < 4; frame++) {
      const before = made?.parents.length ?? 0
      system.update()
      counts.push((made?.parents.length ?? 0) - before)
    }
    expect(counts).toEqual([1, 2, 1, 2])
  })

  it('makes no more than 200 particles in a set', () => {
    const system = new ParticleSystem(resource(emitter({ emissionCount: 4096 * 90, emitterLifeTime: 5, gravityBehavior: undefined, collisionPlaneBehavior: undefined })), new SplRandom(2))
    system.createEmitter(0)
    for (let frame = 0; frame < 5; frame++) system.update()
    expect(system.emitters[0]?.parents.length).toBe(200)
  })
})
