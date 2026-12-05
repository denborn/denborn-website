/**
 * Black and White's particles as a frame shows them (decision 483): each one a
 * four-cornered picture on the 256 by 192 screen, with its depth, its
 * texture's corners, its colour and how much it is seen, in the order the
 * games draw them. The rules are the particle library's drawing (the B2W2
 * decompilation, fuddlesworth/pokebw2 at commit 0d9be105, `lib/spl/src/spl_draw.c`,
 * `spl_emitter.c`), written anew; none of its code taken. Pure.
 */
import { type BwCamera, cameraAxes, inView, viewOnScreen } from './camera'
import { type Vec, cosIdx, fxmul, sinIdx } from './fixed'
import type { ParticleEmitterData } from './particle-resource'
import type { Particle, ParticleSystem } from './particles'

/** One particle's picture on the screen. */
export interface ParticleQuad {
  /** The four corners, in screen pixels: top left, top right, bottom right, bottom left of its texture. */
  corners: [number, number][]
  /** How far in front of the camera it is, in world units. */
  depth: number
  /** Its set and texture. */
  set: number
  texture: number
  /** Drawn through the ortho camera: in front of everything. */
  ortho: boolean
  /** Texture coordinates of the four corners, 1 the texture's whole width or height. */
  uv: [number, number][]
  /** Red, green and blue to multiply the texture by, and how much it is seen, 0 to 1. */
  color: [number, number, number]
  alpha: number
}

/** What one particle is drawn with: its own emitter's fields, or a child's. */
interface Look {
  drawType: ParticleEmitterData['drawType']
  polygonRotAxis: ParticleEmitterData['polygonRotAxis']
  polygonReferencePlane: ParticleEmitterData['polygonReferencePlane']
  dirFromPosition: boolean
  shiftS: number
  shiftT: number
  flipS: boolean
  flipT: boolean
  /** The quad's centre on its own plane: none for a child. */
  polygonX: number
  polygonY: number
}

const CORNERS: [number, number][] = [
  [-1, 1],
  [1, 1],
  [1, -1],
  [-1, -1],
]

const units = (v: Vec): Vec => [v[0] / 4096, v[1] / 4096, v[2] / 4096]
const length = (v: Vec): number => Math.hypot(v[0], v[1], v[2])
const normalized = (v: Vec): Vec => {
  const size = length(v)
  return size === 0 ? [0, 0, 0] : [v[0] / size, v[1] / size, v[2] / size]
}
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** Every particle of the sets, in the order the games draw them: sets as loaded, newest emitter first. */
export function particleQuads(systems: readonly { id: number; system: ParticleSystem }[], camera: BwCamera): ParticleQuad[] {
  const quads: ParticleQuad[] = []
  for (const { id, system } of systems) {
    for (const emitter of system.emitters) {
      const { data } = emitter
      const parents: Look = {
        drawType: data.drawType,
        polygonRotAxis: data.polygonRotAxis,
        polygonReferencePlane: data.polygonReferencePlane,
        dirFromPosition: data.dirFromPosition,
        shiftS: data.textureRepeatShiftS,
        shiftT: data.textureRepeatShiftT,
        flipS: data.flipTextureS,
        flipT: data.flipTextureT,
        polygonX: data.polygonX / 4096,
        polygonY: data.polygonY / 4096,
      }
      const child = data.childResource
      const children: Look | undefined = child && {
        drawType: child.drawType,
        polygonRotAxis: child.polygonRotAxis,
        polygonReferencePlane: child.polygonReferencePlane,
        dirFromPosition: child.dirFromPosition,
        shiftS: child.textureRepeatShiftS,
        shiftT: child.textureRepeatShiftT,
        flipS: child.flipTextureS,
        flipT: child.flipTextureT,
        polygonX: 0,
        polygonY: 0,
      }
      const draw = (particle: Particle, look: Look): void => {
        const quad = particleQuad(particle, data, look, system.ortho, camera)
        if (quad) quads.push({ ...quad, set: id, ortho: system.ortho })
      }
      const drawParents = (): void => {
        if (!data.hideParent) for (const particle of emitter.parents) draw(particle, parents)
      }
      const drawChildren = (): void => {
        if (children) for (const particle of emitter.children) draw(particle, children)
      }
      if (data.drawChildrenFirst) {
        drawChildren()
        drawParents()
      } else {
        drawParents()
        drawChildren()
      }
    }
  }
  return quads
}

function particleQuad(particle: Particle, data: ParticleEmitterData, look: Look, ortho: boolean, camera: BwCamera): Omit<ParticleQuad, 'set' | 'ortho'> | undefined {
  const alpha = Math.floor((particle.baseAlpha * (particle.animAlpha + 1)) / 32)
  if (alpha <= 0) return undefined
  // The size: the base across by its aspect, then the animation's scale along the axes it scales.
  let sx = fxmul(particle.baseScale, data.aspectRatio)
  let sy = particle.baseScale
  if (data.scaleAnimDir !== 'y') sx = fxmul(sx, particle.animScale)
  if (data.scaleAnimDir !== 'x') sy = fxmul(sy, particle.animScale)
  const width = sx / 4096
  let height = sy / 4096
  const world = units([particle.emitterPos[0] + particle.position[0], particle.emitterPos[1] + particle.position[1], particle.emitterPos[2] + particle.position[2]])
  const base = units([data.emitterBasePos.x, data.emitterBasePos.y, data.emitterBasePos.z])
  // In the ortho camera's space the view is the identity; otherwise the battle camera's.
  const toView = (point: Vec): Vec => (ortho ? point : inView([point[0] * 4096, point[1] * 4096, point[2] * 4096], camera))
  const toScreen = (view: Vec): { x: number; y: number; depth: number } =>
    ortho ? { x: (view[0] + 4) * 32, y: (3 - view[1]) * 32, depth: (1024 - 511 * view[2]) / 513 } : viewOnScreen(view)
  const centreView = (): Vec => {
    if (!data.relativeToBasePos) return toView(world)
    const seen = toView([world[0] - base[0], world[1] - base[1], world[2] - base[2]])
    return [seen[0] + base[0], seen[1] + base[1], seen[2] + base[2]]
  }
  const s = sinIdx(particle.rotation) / 4096
  const c = cosIdx(particle.rotation) / 4096
  const cornersOnPlane = CORNERS.map(([x, y]): [number, number] => [look.polygonX + x, look.polygonY + y])
  let views: Vec[]
  switch (look.drawType) {
    case 'billboard': {
      const q = centreView()
      views = cornersOnPlane.map(([x, y]) => [q[0] + x * width * c - y * height * s, q[1] + x * width * s + y * height * c, q[2]])
      break
    }
    case 'directional_billboard': {
      const velocity = units(particle.velocity)
      const axes = ortho ? { side: [1, 0, 0] as Vec, up: [0, 1, 0] as Vec, back: [0, 0, 1] as Vec } : cameraAxes(camera)
      const along: [number, number] = [velocity[0] * axes.side[0] + velocity[1] * axes.side[1] + velocity[2] * axes.side[2], velocity[0] * axes.up[0] + velocity[1] * axes.up[1] + velocity[2] * axes.up[2]]
      const size = Math.hypot(along[0], along[1])
      if (size === 0) return undefined
      const d: [number, number] = [along[1] / size, -along[0] / size]
      const toward = Math.abs(normalized(velocity).reduce((sum, value, at) => sum + value * -(axes.back[at] ?? 0), 0))
      height *= 1 + ((1 - toward) * data.dirStretch) / 4096
      const q = centreView()
      views = cornersOnPlane.map(([x, y]) => [q[0] + x * width * d[0] - y * height * d[1], q[1] + x * width * d[1] + y * height * d[0], q[2]])
      break
    }
    case 'polygon':
    case 'directional_polygon': {
      const turned = (corner: [number, number]): Vec => {
        const local: Vec = look.polygonReferencePlane === 'xz' ? [corner[0] * width, 0, corner[1] * height] : [corner[0] * width, corner[1] * height, 0]
        if (look.polygonRotAxis === 'y') return [local[0] * c + local[2] * s, local[1], -local[0] * s + local[2] * c]
        // About (1, 1, 1), by −ρ, as the games' matrix turns it.
        const a = (1 - c) / 3
        const b = s / Math.sqrt(3)
        return [
          local[0] * (a + c) + local[1] * (a - b) + local[2] * (a + b),
          local[0] * (a + b) + local[1] * (a + c) + local[2] * (a - b),
          local[0] * (a - b) + local[1] * (a + b) + local[2] * (a + c),
        ]
      }
      let frame: [Vec, Vec, Vec] | undefined
      if (look.drawType === 'directional_polygon') {
        const dir = look.dirFromPosition ? normalized(units(particle.position).map((value) => -value) as Vec) : normalized(units(particle.velocity))
        const up: Vec = Math.abs(dir[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]
        const side = cross(dir, up)
        frame = [side, dir, cross(dir, side)]
      }
      views = cornersOnPlane.map((corner) => {
        const local = turned(corner)
        const oriented: Vec = frame
          ? [0, 1, 2].map((axis) => local[0] * (frame[0][axis] ?? 0) + local[1] * (frame[1][axis] ?? 0) + local[2] * (frame[2][axis] ?? 0)) as Vec
          : local
        return toView([world[0] + oriented[0], world[1] + oriented[1], world[2] + oriented[2]])
      })
      break
    }
  }
  if (views.some((view) => !ortho && view[2] >= -1)) return undefined
  const onScreen = views.map(toScreen)
  const repeatS = 2 ** look.shiftS * (look.flipS ? -1 : 1)
  const repeatT = 2 ** look.shiftT * (look.flipT ? -1 : 1)
  const vertex = (channel: number): number => Math.floor((channel * 31) / 32) / 31
  return {
    corners: onScreen.map((point): [number, number] => [point.x, point.y]),
    depth: onScreen.reduce((sum, point) => sum + point.depth, 0) / onScreen.length,
    texture: particle.texture,
    uv: [
      [0, 0],
      [repeatS, 0],
      [repeatS, repeatT],
      [0, repeatT],
    ],
    color: [vertex(particle.color[0]), vertex(particle.color[1]), vertex(particle.color[2])],
    alpha: alpha / 31,
  }
}
