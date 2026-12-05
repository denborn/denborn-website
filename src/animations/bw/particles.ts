/**
 * Black and White's particles (decision 483): the DS particle library as the
 * games' battle uses it, frame by frame, in the games' own integers. The rules
 * are read in the B2W2 decompilation (fuddlesworth/pokebw2 at commit 0d9be105,
 * `lib/spl/src/`: the manager's and an emitter's update, emission, behaviours,
 * animations, children) and written anew; none of its code is taken. Where
 * the battle places an emitter and moves it is bw-emitters.ts's; how a frame
 * is drawn, particle-draw.ts's. Pure: a set's data and the random numbers are
 * handed in.
 */
import { type SplRandom, type Vec, acosIdx, add, cosIdx, cross, dot, fxmul, fxmulDown, idiv, normalize, sinIdx } from './fixed'
import type { ParticleEmitterData, ParticleResource } from './particle-resource'

/** A system's room, as the battle makes them: 200 particles, parents and children together, and 24 emitters. */
const PARTICLES_MAX = 200
const EMITTERS_MAX = 24

const shr = (value: number, bits: number): number => Math.floor(value / 2 ** bits)
const u8 = (value: number): number => ((Math.floor(value) % 256) + 256) % 256
const u16 = (value: number): number => ((Math.floor(value) % 65536) + 65536) % 65536

export type Rgb = [number, number, number]

export interface Particle {
  /** Where it is, from `emitterPos`. */
  position: Vec
  velocity: Vec
  emitterPos: Vec
  baseScale: number
  animScale: number
  color: Rgb
  baseAlpha: number
  animAlpha: number
  rotation: number
  angularVelocity: number
  lifeTime: number
  age: number
  texture: number
  loopTimeFactor: number
  lifeTimeFactor: number
  lifeRateOffset: number
}

export interface Emitter {
  readonly index: number
  readonly data: ParticleEmitterData
  /** Where it is in the world, its set's base position included. */
  position: Vec
  axis: Vec
  radius: number
  length: number
  initVelPositionAmplifier: number
  initVelAxisAmplifier: number
  baseScale: number
  particleLifeTime: number
  baseAlpha: number
  age: number
  started: boolean
  carry: number
  /** Newest first, as the library keeps them. */
  parents: Particle[]
  children: Particle[]
  /** The battle's motion, after each update. */
  onUpdate: ((emitter: Emitter) => void) | undefined
}

/** What the battle writes into an emitter's behaviours, for every emitter of that kind in the set (the last written wins). */
export interface BehaviourOverride {
  magnetTarget?: Vec
  convergenceTarget?: Vec
  spinAxis?: 'x' | 'y' | 'z'
}

export class ParticleSystem {
  /** Newest first. */
  emitters: Emitter[] = []
  readonly overrides = new Map<number, BehaviourOverride>()
  /** Drawn through the ortho camera, once an ortho command has run for it. */
  ortho = false

  readonly resource: ParticleResource
  private readonly random: SplRandom

  constructor(resource: ParticleResource, random: SplRandom) {
    this.resource = resource
    this.random = random
  }

  private count(): number {
    return this.emitters.reduce((sum, emitter) => sum + emitter.parents.length + emitter.children.length, 0)
  }

  /** Whether it still has an emitter. */
  get alive(): boolean {
    return this.emitters.length > 0
  }

  /** Creates an emitter at its base position; `init` places it as the battle does. Nothing past the 24th. */
  createEmitter(index: number, init?: (emitter: Emitter) => void): Emitter | undefined {
    const data = this.resource.emitters[index]
    if (!data || this.emitters.length >= EMITTERS_MAX) return undefined
    const emitter: Emitter = {
      index,
      data,
      position: [data.emitterBasePos.x, data.emitterBasePos.y, data.emitterBasePos.z],
      axis: [data.axis.x, data.axis.y, data.axis.z],
      radius: data.radius,
      length: data.length,
      initVelPositionAmplifier: data.initVelPositionAmplifier,
      initVelAxisAmplifier: data.initVelAxisAmplifier,
      baseScale: data.baseScale,
      particleLifeTime: data.particleLifeTime,
      baseAlpha: data.baseAlpha,
      age: 0,
      started: false,
      carry: 0,
      parents: [],
      children: [],
      onUpdate: undefined,
    }
    init?.(emitter)
    this.emitters.unshift(emitter)
    return emitter
  }

  /** One frame of every emitter, newest first. */
  update(): void {
    for (const emitter of [...this.emitters]) {
      if (!emitter.started && emitter.age >= emitter.data.startDelay) {
        emitter.started = true
        emitter.age = 0
      }
      this.updateEmitter(emitter)
      const { autoTerminate, emitterLifeTime } = emitter.data
      const over = autoTerminate && emitterLifeTime !== 0 && emitter.started && emitter.age > emitterLifeTime
      if (over && emitter.parents.length === 0 && emitter.children.length === 0) this.emitters.splice(this.emitters.indexOf(emitter), 1)
    }
  }

  private updateEmitter(emitter: Emitter): void {
    const { data } = emitter
    const interval = Math.max(1, data.emissionInterval)
    if ((data.emitterLifeTime === 0 || emitter.age < data.emitterLifeTime) && emitter.age % interval === 0 && emitter.started) this.emit(emitter)
    for (const particle of [...emitter.parents]) {
      const lifeRate = u8(shr(particle.lifeTimeFactor * particle.age, 8))
      const loopRate = u8(particle.lifeRateOffset + shr(particle.loopTimeFactor * particle.age, 8))
      this.animate(emitter, particle, lifeRate, loopRate)
      const acceleration: Vec = [0, 0, 0]
      if (data.followEmitter) particle.emitterPos = [...emitter.position]
      this.behave(emitter, particle, acceleration)
      particle.rotation = u16(particle.rotation + particle.angularVelocity)
      this.move(data, particle, acceleration)
      if (data.childResource) this.emitChildren(emitter, particle)
      particle.age += 1
      if (particle.age > particle.lifeTime) emitter.parents.splice(emitter.parents.indexOf(particle), 1)
    }
    if (data.childResource) this.updateChildren(emitter)
    emitter.age += 1
    emitter.onUpdate?.(emitter)
  }

  private move(data: ParticleEmitterData, particle: Particle, acceleration: Vec): void {
    const drag = data.airResistance + 384
    for (const axis of [0, 1, 2] as const) {
      particle.velocity[axis] = shr(particle.velocity[axis] * drag, 9) + acceleration[axis]
      particle.position[axis] += particle.velocity[axis]
    }
  }

  // --- Emission ---------------------------------------------------------------------------------------------------

  /** The emitter's two axes across its emission axis, and the normal they make. */
  private crossAxes(emitter: Emitter): { c1: Vec; c2: Vec; n: Vec } {
    const axis: Vec = { z: [0, 0, 4096] as Vec, y: [0, 4096, 0] as Vec, x: [4096, 0, 0] as Vec, emitter: normalize(emitter.axis) }[emitter.data.emissionAxis]
    const up: Vec = Math.abs(dot([0, 4096, 0], axis)) === 4096 ? [4096, 0, 0] : [0, 4096, 0]
    const c1 = normalize(cross(axis, up))
    const c2 = normalize(cross(axis, c1))
    return { c1, c2, n: normalize(cross(c1, c2)) }
  }

  private emit(emitter: Emitter): void {
    const { data } = emitter
    const total = data.emissionCount + emitter.carry
    emitter.carry = total & 4095
    const n = shr(total, 12)
    const axes = ['circle_border', 'circle_border_uniform', 'circle', 'cylinder_surface', 'cylinder', 'hemisphere_surface', 'hemisphere'].includes(data.emissionType)
      ? this.crossAxes(emitter)
      : undefined
    const tilt = (x: number, y: number, z: number): Vec =>
      axes
        ? [
            fxmul(x, axes.c1[0]) + fxmul(y, axes.c2[0]) + fxmul(z, axes.n[0]),
            fxmul(x, axes.c1[1]) + fxmul(y, axes.c2[1]) + fxmul(z, axes.n[1]),
            fxmul(x, axes.c1[2]) + fxmul(y, axes.c2[2]) + fxmul(z, axes.n[2]),
          ]
        : [x, y, z]
    const r = emitter.radius
    const random = this.random
    for (let j = 0; j < n; j++) {
      if (this.count() >= PARTICLES_MAX) return
      let position: Vec = [0, 0, 0]
      let radial: Vec | undefined
      switch (data.emissionType) {
        case 'point':
          break
        case 'sphere_surface': {
          const u = random.unitVec3()
          position = [fxmul(u[0], r), fxmul(u[1], r), fxmul(u[2], r)]
          break
        }
        case 'circle_border': {
          const u = random.unitVecXY()
          position = tilt(fxmul(u[0], r), fxmul(u[1], r), 0)
          break
        }
        case 'circle_border_uniform': {
          const angle = idiv(j * 65536, n)
          position = tilt(fxmul(sinIdx(angle), r), fxmul(cosIdx(angle), r), 0)
          break
        }
        case 'sphere': {
          const u = random.unitVec3()
          const x = fxmul(fxmul(u[0], r), random.range(4096))
          const y = fxmul(fxmul(u[1], r), random.range(4096))
          const z = fxmul(fxmul(u[2], r), random.range(4096))
          position = [x, y, z]
          break
        }
        case 'circle': {
          const u = random.unitVecXY()
          const x = fxmul(fxmul(u[0], r), random.range(4096))
          const y = fxmul(fxmul(u[1], r), random.range(4096))
          position = tilt(x, y, 0)
          break
        }
        case 'cylinder_surface': {
          const w = random.unitVecXY()
          radial = w
          position = tilt(fxmul(w[0], r), fxmul(w[1], r), random.range(emitter.length))
          break
        }
        case 'cylinder': {
          const w = random.unitVecXY()
          const x = fxmul(fxmul(w[0], r), random.range(4096))
          const y = fxmul(fxmul(w[1], r), random.range(4096))
          position = tilt(x, y, random.range(emitter.length))
          break
        }
        case 'hemisphere_surface':
        case 'hemisphere': {
          let u = random.unitVec3()
          const normal = axes ? cross(axes.c1, axes.c2) : ([0, 0, 4096] as Vec)
          const side = dot(normal, u)
          if (data.emissionType === 'hemisphere_surface' ? side <= 0 : side < 0) u = [-u[0], -u[1], -u[2]]
          if (data.emissionType === 'hemisphere_surface') position = [fxmul(u[0], r), fxmul(u[1], r), fxmul(u[2], r)]
          else {
            const x = fxmul(fxmul(u[0], r), shr(random.range(4096), 1) + 2048)
            const y = fxmul(fxmul(u[1], r), shr(random.range(4096), 1) + 2048)
            const z = fxmul(fxmul(u[2], r), shr(random.range(4096), 1) + 2048)
            position = [x, y, z]
          }
          break
        }
      }
      const positionAmp = random.vary(emitter.initVelPositionAmplifier, data.velocityVariance)
      const axisAmp = random.vary(emitter.initVelAxisAmplifier, data.velocityVariance)
      let direction: Vec
      if (radial && axes) direction = normalize(add(tiltOnly(radial[0], axes.c1), tiltOnly(radial[1], axes.c2)))
      else if (position[0] === 0 && position[1] === 0 && position[2] === 0) direction = random.unitVec3()
      else direction = normalize(position)
      const velocity: Vec = [0, 1, 2].map((axis) => fxmul(direction[axis] ?? 0, positionAmp) + fxmul(emitter.axis[axis] ?? 0, axisAmp)) as Vec
      const baseScale = random.vary(emitter.baseScale, data.scaleVariance)
      const header: Rgb = [data.color.red, data.color.green, data.color.blue]
      let color = header
      if (data.colorAnim?.randomStart) {
        const { start, end } = data.colorAnim
        color = ([[start.red, start.green, start.blue], header, [end.red, end.green, end.blue]] as Rgb[])[random.bits12() % 3] ?? header
      }
      const rotation = data.randomInitAngle ? random.bits16() : data.initAngle
      const angularVelocity = data.hasRotation ? shr((data.maxRotation - data.minRotation) * random.bits12() + data.minRotation * 4096, 12) : 0
      const lifeTime = shr(emitter.particleLifeTime * (255 - shr(data.lifeTimeVariance * random.byte(), 8)), 8) + 1
      let texture = data.texture
      if (data.textureAnim) texture = data.textureAnim.randomStart ? (data.textureAnim.textures[random.bits12() % data.textureAnim.textures.length] ?? texture) : (data.textureAnim.textures[0] ?? texture)
      const lifeRateOffset = data.randomLoopOffset ? random.byte() : 0
      emitter.parents.unshift({
        position,
        velocity,
        emitterPos: [...emitter.position],
        baseScale,
        animScale: 4096,
        color,
        baseAlpha: emitter.baseAlpha,
        animAlpha: 31,
        rotation,
        angularVelocity,
        lifeTime,
        age: 0,
        texture,
        loopTimeFactor: idiv(65535, data.loopTime),
        lifeTimeFactor: idiv(65535, lifeTime),
        lifeRateOffset,
      })
    }
  }

  // --- Animations and behaviours -------------------------------------------------------------------------------------

  private animate(emitter: Emitter, particle: Particle, lifeRate: number, loopRate: number): void {
    const { scaleAnim, colorAnim, alphaAnim, textureAnim, color } = emitter.data
    if (scaleAnim) {
      const t = scaleAnim.loop ? loopRate : lifeRate
      particle.animScale = threeSegments(t, scaleAnim.start, scaleAnim.mid, scaleAnim.end, scaleAnim.in, scaleAnim.out)
    }
    if (colorAnim && !colorAnim.randomStart) {
      const t = colorAnim.loop ? loopRate : lifeRate
      const start: Rgb = [colorAnim.start.red, colorAnim.start.green, colorAnim.start.blue]
      const end: Rgb = [colorAnim.end.red, colorAnim.end.green, colorAnim.end.blue]
      const header: Rgb = [color.red, color.green, color.blue]
      const toward = (from: Rgb, to: Rgb, done: number, over: number): Rgb => from.map((channel, at) => channel + idiv(done * ((to[at] ?? 0) - channel), over)) as Rgb
      if (t < colorAnim.in) particle.color = start
      else if (t < colorAnim.peak) particle.color = colorAnim.interpolate ? toward(start, header, t - colorAnim.in, colorAnim.peak - colorAnim.in) : header
      else if (t < colorAnim.out) particle.color = colorAnim.interpolate ? toward(header, end, t - colorAnim.peak, colorAnim.out - colorAnim.peak) : end
      else particle.color = end
    }
    if (alphaAnim) {
      const t = alphaAnim.loop ? loopRate : lifeRate
      const a = threeSegments(t, alphaAnim.start, alphaAnim.mid, alphaAnim.end, alphaAnim.in, alphaAnim.out)
      particle.animAlpha = shr(a * (255 - shr(alphaAnim.randomRange * this.random.byte(), 8)), 8)
    }
    if (textureAnim && !textureAnim.randomStart) {
      const t = textureAnim.loop ? loopRate : lifeRate
      for (let i = 0; i < textureAnim.textures.length; i++) {
        if (t < textureAnim.step * (i + 1)) {
          particle.texture = textureAnim.textures[i] ?? particle.texture
          break
        }
      }
    }
  }

  private behave(emitter: Emitter, particle: Particle, acceleration: Vec): void {
    const { data } = emitter
    const override = this.overrides.get(emitter.index)
    if (data.gravityBehavior) {
      const { magnitude } = data.gravityBehavior
      acceleration[0] += magnitude.x
      acceleration[1] += magnitude.y
      acceleration[2] += magnitude.z
    }
    if (data.randomBehavior && particle.age % Math.max(1, data.randomBehavior.applyInterval) === 0) {
      const { magnitude } = data.randomBehavior
      acceleration[0] += this.random.range(magnitude.x)
      acceleration[1] += this.random.range(magnitude.y)
      acceleration[2] += this.random.range(magnitude.z)
    }
    if (data.magnetBehavior) {
      const target = override?.magnetTarget ?? vecOf(data.magnetBehavior.target)
      for (const axis of [0, 1, 2] as const) acceleration[axis] += shr(data.magnetBehavior.force * (target[axis] - particle.position[axis] - particle.velocity[axis]), 12)
    }
    if (data.spinBehavior) {
      const s = sinIdx(data.spinBehavior.angle)
      const c = cosIdx(data.spinBehavior.angle)
      const [x, y, z] = particle.position
      const axis = override?.spinAxis ?? data.spinBehavior.axis
      if (axis === 'x') particle.position = [x, fxmulDown(y, c) - fxmulDown(z, s), fxmulDown(y, s) + fxmulDown(z, c)]
      else if (axis === 'y') particle.position = [fxmulDown(x, c) + fxmulDown(z, s), y, -fxmulDown(x, s) + fxmulDown(z, c)]
      else particle.position = [fxmulDown(x, c) - fxmulDown(y, s), fxmulDown(x, s) + fxmulDown(y, c), z]
    }
    if (data.collisionPlaneBehavior) {
      const plane = data.collisionPlaneBehavior.y
      const base = particle.emitterPos[1]
      const height = base + particle.position[1]
      if ((base < plane && height > plane) || (base >= plane && height < plane)) {
        particle.position[1] = plane - base
        if (data.collisionPlaneBehavior.type === 'kill') particle.age = particle.lifeTime
        else particle.velocity[1] = -fxmul(particle.velocity[1], data.collisionPlaneBehavior.elasticity)
      }
    }
    if (data.convergenceBehavior) {
      const target = override?.convergenceTarget ?? vecOf(data.convergenceBehavior.target)
      for (const axis of [0, 1, 2] as const) particle.position[axis] += fxmul(data.convergenceBehavior.force, target[axis] - particle.position[axis])
    }
  }

  // --- Children --------------------------------------------------------------------------------------------------------

  private emitChildren(emitter: Emitter, parent: Particle): void {
    const child = emitter.data.childResource
    if (!child) return
    const k = Math.floor((parent.age * 4096 - parent.lifeTime * child.emissionDelay * 16) / 4096)
    if (k < 0 || k % Math.max(1, child.emissionInterval) !== 0) return
    for (let i = 0; i < child.emissionCount; i++) {
      if (this.count() >= PARTICLES_MAX) return
      const velocity: Vec = [0, 1, 2].map((axis) => fxmul(parent.velocity[axis] ?? 0, child.velocityRatio * 16) + this.random.range(child.randomInitVelMag)) as Vec
      emitter.children.unshift({
        position: [...parent.position],
        velocity,
        emitterPos: [...parent.emitterPos],
        baseScale: shr(shr(parent.baseScale * parent.animScale, 12) * (child.scaleRatio + 1), 6),
        animScale: 4096,
        color: child.useChildColor ? [child.color.red, child.color.green, child.color.blue] : [...parent.color],
        baseAlpha: shr(parent.baseAlpha * (parent.animAlpha + 1), 5),
        animAlpha: 31,
        rotation: child.rotationType === 'none' ? 0 : parent.rotation,
        angularVelocity: child.rotationType === 'angle_and_velocity' ? parent.angularVelocity : 0,
        lifeTime: child.lifeTime,
        age: 0,
        texture: child.texture,
        loopTimeFactor: 0,
        lifeTimeFactor: 0,
        lifeRateOffset: 0,
      })
    }
  }

  private updateChildren(emitter: Emitter): void {
    const child = emitter.data.childResource
    if (!child) return
    for (const particle of [...emitter.children]) {
      const t = u8(idiv(particle.age * 256, particle.lifeTime))
      if (child.hasScaleAnim) particle.animScale = child.endScale + idiv((child.endScale - 4096) * (t - 255), 255)
      if (child.hasAlphaAnim) particle.animAlpha = idiv((255 - t) * 31, 255)
      const acceleration: Vec = [0, 0, 0]
      if (child.followEmitter) particle.emitterPos = [...emitter.position]
      if (child.hasBehaviors) this.behave(emitter, particle, acceleration)
      particle.rotation = u16(particle.rotation + particle.angularVelocity)
      this.move(emitter.data, particle, acceleration)
      particle.age += 1
      if (particle.age > particle.lifeTime) emitter.children.splice(emitter.children.indexOf(particle), 1)
    }
  }
}

/** Scale's and alpha's shape over a life of 0 to 255: from start to mid by `in`, mid until `out`, then to end. */
function threeSegments(t: number, start: number, mid: number, end: number, rise: number, fall: number): number {
  if (t < rise) return start + idiv((mid - start) * t, rise)
  if (t < fall) return mid
  return end + idiv((end - mid) * (t - 255), 255 - fall)
}

const vecOf = (v: { x: number; y: number; z: number }): Vec => [v.x, v.y, v.z]
const tiltOnly = (amount: number, axis: Vec): Vec => [fxmul(amount, axis[0]), fxmul(amount, axis[1]), fxmul(amount, axis[2])]

/** Turns `axis` towards a direction across the ground, as the battle aims an emitter between two points: the angle's arc cosine as the games take it. */
export function aimedAxis(axis: Vec, toward: Vec): { axis: Vec; angle: number } {
  const horizontal = normalize([axis[0], 0, axis[2]])
  const facing = normalize([toward[0], 0, toward[2]])
  const angle = acosIdx(dot(horizontal, facing))
  const about = normalize(cross(horizontal, facing))
  // A rotation by `angle` about `about` (an all-zero matrix when `about` is zero, as the games' is).
  const s = sinIdx(angle) / 4096
  const c = cosIdx(angle) / 4096
  const [x, y, z] = about.map((value) => value / 4096) as Vec
  if (x === 0 && y === 0 && z === 0) return { axis: [0, 0, 0], angle }
  const t = 1 - c
  const rows: Vec[] = [
    [t * x * x + c, t * x * y + s * z, t * x * z - s * y],
    [t * x * y - s * z, t * y * y + c, t * y * z + s * x],
    [t * x * z + s * y, t * y * z - s * x, t * z * z + c],
  ]
  const turned: Vec = [0, 1, 2].map((column) => axis[0] * (rows[0]?.[column] ?? 0) + axis[1] * (rows[1]?.[column] ?? 0) + axis[2] * (rows[2]?.[column] ?? 0)) as Vec
  return { axis: normalize(turned), angle }
}
