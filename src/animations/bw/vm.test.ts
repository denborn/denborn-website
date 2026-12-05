import { describe, expect, it } from 'vitest'
import { DEFAULT_CAMERA, SINGLE_CAMERAS, SINGLE_POSITIONS } from './camera'
import { Motion } from './motion'
import type { ParticleEmitterData } from './particle-resource'
import { bwSceneMap } from './scene-map'
import type { BwCheckedProgram } from './script'
import { BwPlayback, type BwWorld } from './vm'

const ATTACKER = 14
const DEFENDER = 16
const program = (...commands: BwCheckedProgram['commands']): BwCheckedProgram => ({ variants: [0], commands })
const world = (particles: Record<number, ParticleEmitterData[]> = {}): BwWorld => ({
  program: () => undefined,
  particles: (set) => (particles[set] ? { emitters: particles[set], textures: [] } : undefined),
  paletteAnimation: () => undefined,
})
const start = (made: BwCheckedProgram) => ({ program: made, variant: 0, attacker: 0 as const, defender: 1 as const, seed: 1 })

describe("the motion Black and White's battle moves things by", () => {
  it('steps to its end in so many working ticks, a working tick every wait + 1', () => {
    const motion = new Motion('step', [0], [40], 4, 1, 0)
    const values: number[] = []
    while (!motion.done) values.push(motion.tick()[0] ?? 0)
    expect(values).toEqual([10, 10, 20, 20, 30, 30, 40])
  })

  it('swings out and back as many times as asked, and ends where it began', () => {
    const motion = new Motion('swing', [100], [20], 2, 0, 2)
    const values: number[] = []
    while (!motion.done) values.push(motion.tick()[0] ?? 0)
    expect(values).toEqual([110, 120, 110, 100, 110, 120, 110, 100])
  })
})

describe("Black and White's script machine", () => {
  it('runs a command a frame, or several in a frame between SetYield FALSE and TRUE, and ends', () => {
    const one = BwPlayback.length(world(), start(program(['WaitFrames', 0], ['End'])))
    const grouped = new BwPlayback(world(), start(program(['SetYield', 0], ['PlaySE', 'SEQ_SE_A', 1, ATTACKER, 0, 0, 100, 0, 0, 0], ['PlaySE', 'SEQ_SE_B', 2, DEFENDER, 0, 0, 100, 0, 0, 0], ['SetYield', 1], ['End'])))
    grouped.step()
    expect(grouped.sounds.map((each) => [each.sound, each.frame, each.pan])).toEqual([
      ['SEQ_SE_A', 0, -128],
      ['SEQ_SE_B', 0, 127],
    ])
    expect(one).toBe(3)
  })

  it("moves a Pokémon by steps, the foe's the other way, and at the end puts a Pokémon moved off its place back, hidden", () => {
    const playback = new BwPlayback(world(), start(program(['MultiCellSpriteMoveXY', ATTACKER, 1, 0x4000, 0, 4, 0, 0], ['MultiCellSpriteMoveXY', DEFENDER, 1, 0x4000, 0, 4, 0, 0], ['Wait', 0], ['End'])))
    const xs: number[][] = []
    while (playback.step()) {
      const frame = playback.shownFrame
      if (frame) xs.push([frame.sprites[0].position[0] - SINGLE_POSITIONS[0][0], frame.sprites[1].position[0] - SINGLE_POSITIONS[1][0]])
    }
    expect(xs.at(-2)).toEqual([0x4000, -0x4000])
    expect(playback.shownFrame?.sprites[0].hidden).toBe(true)
    expect(playback.shownFrame?.sprites[0].position).toEqual(SINGLE_POSITIONS[0])
  })

  it("takes the camera to the defender, draws the Pokémon in depth meanwhile, and at rest again after the camera's wait", () => {
    const playback = new BwPlayback(world(), start(program(['CameraMovePreset', 1, 11, 4, 0, 0], ['Wait', 1], ['CameraMovePreset', 1, 8, 4, 0, 0], ['Wait', 1], ['End'])))
    const cameras: string[] = []
    const depth: boolean[] = []
    while (playback.step()) {
      const frame = playback.shownFrame
      if (!frame) continue
      cameras.push(frame.camera.position.join(','))
      depth.push(frame.sprites[0].depth)
    }
    expect(cameras).toContain(SINGLE_CAMERAS[1].position.join(','))
    expect(cameras.at(-1)).toBe(DEFAULT_CAMERA.position.join(','))
    expect(depth).toContain(true)
    expect(depth.at(-1)).toBe(false)
  })

  it("waits for a set's particles to die before going on", () => {
    const emitter = {
      emissionType: 'point', drawType: 'billboard', emissionAxis: 'z', hasRotation: false, randomInitAngle: false, autoTerminate: true, followEmitter: false,
      polygonRotAxis: 'y', polygonReferencePlane: 'xy', randomLoopOffset: false, drawChildrenFirst: true, hideParent: false, relativeToBasePos: false,
      emitterBasePos: { x: 0, y: 0, z: 0 }, emissionCount: 4096, radius: 0, length: 0, axis: { x: 0, y: 4096, z: 0 }, color: { red: 31, green: 31, blue: 31 },
      initVelPositionAmplifier: 0, initVelAxisAmplifier: 0, baseScale: 4096, aspectRatio: 4096, startDelay: 0, minRotation: 0, maxRotation: 0, initAngle: 0,
      emitterLifeTime: 1, particleLifeTime: 20, scaleVariance: 0, lifeTimeVariance: 0, velocityVariance: 0, emissionInterval: 1, baseAlpha: 31, airResistance: 128,
      texture: 0, loopTime: 1, dirStretch: 0, textureRepeatShiftS: 0, textureRepeatShiftT: 0, scaleAnimDir: 'xy', dirFromPosition: false, flipTextureS: false,
      flipTextureT: false, polygonX: 0, polygonY: 0,
    } satisfies ParticleEmitterData
    const frames = BwPlayback.length(world({ 7: [emitter] }), start(program(['ParticleLoad', 7], ['EmitterAdd', 7, 0, 11, 8, 0x2000, 0, 0, 0x1000, 0x1000, 0x1000, 0x1000], ['Wait', 0], ['End'])))
    expect(frames).toBeGreaterThan(20)
    expect(frames).toBeLessThan(30)
  })
})

describe("Black and White's screen laid on Denborn's scene", () => {
  it('stands each Pokémon on its own feet at rest, its layer untouched', () => {
    const playback = new BwPlayback(world(), start(program(['WaitFrames', 1], ['End'])))
    playback.step()
    const frame = playback.shownFrame
    if (!frame) throw new Error('no frame')
    const anchors = { near: { feet: { x: 60, y: 150 }, pixel: 1.5 }, far: { feet: { x: 180, y: 90 }, pixel: 1 } }
    const map = bwSceneMap(anchors, frame, { x: 128, y: 64 })
    expect(map.layers.near.scale).toBeCloseTo(1)
    expect(map.layers.near.x).toBeCloseTo(0)
    expect(map.layers.far.y).toBeCloseTo(0)
    expect(map.sprites.near.x).toBeCloseTo(0)
    // A point at the far Pokémon's depth is laid by the far Pokémon's feet and size.
    const far = map.point(184.1, 98.3, map.depths.far)
    expect(far.x).toBeCloseTo(180, 0)
    expect(far.scale).toBe(1)
  })
})
