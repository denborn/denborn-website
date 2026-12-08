/**
 * One world, one camera, one projection (the 2.5D scene's brief): Black 2 and White 2's camera as WebGL matrices, and
 * every flat thing (a Pokémon, its shadow, a move's particle) as a textured quad in clip space, drawn through the same
 * camera as the 3D world. Read in the B2W2 decompilation (report section 3) and written anew; none of its code taken.
 */
import { type BwCamera, SINGLE_POSITIONS, cameraAxes, inView, onScreen, pixelsPerUnit } from '../animations/bw/camera'
import type { Vec } from '../animations/bw/fixed'
import type { BwFrame, BwSprite } from '../animations/bw/vm'

const FX = 4096
/** view_camera.c's near and far planes, and its field of view (13° up from the middle: sin 0x399, cos 0xf97). */
export const NEAR = 1
export const FAR = 512
const TANGENT = 0x399 / 0xf97
const ASPECT = 5530 / 4096

/** While a command is chosen the camera sits closer, on the player's Pokémon (report section 4). */
export const COMMAND_ZOOM: BwCamera = { position: [0x5b33, 0x5333, 0x114cd], target: [-0x1000, 0x119a, 0] }

/** A clip-space quad: corners top left, top right, bottom right, bottom left. */
export interface Quad {
  texture: string
  corners: readonly (readonly [number, number, number])[]
  uv: readonly (readonly [number, number])[]
  color: readonly [number, number, number]
  alpha: number
  /** Whether the 3D world can hide it: drawn through the battle's camera, not on the flat layer. */
  world: boolean
  /**
   * Each corner's depth in front of the camera, for a picture laid in the world in perspective (the ground): its picture
   * is then spread as the world is, not flat across the screen, where two triangles would each bend it their own way.
   */
  depths?: readonly number[]
}

/** The perspective matrix of view_camera.c (column-major, WebGL clip space), its view `wide` times wider: pulled back for a giant. */
export function projection(wide = 1): number[] {
  const f = 1 / (TANGENT * wide)
  return [f / ASPECT, 0, 0, 0, 0, f, 0, 0, 0, 0, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0]
}

/** The camera's view matrix (column-major), in world units. */
export function view(camera: BwCamera): number[] {
  const { side, up, back } = cameraAxes(camera)
  const p: Vec = [camera.position[0] / FX, camera.position[1] / FX, camera.position[2] / FX]
  const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  return [side[0], up[0], back[0], 0, side[1], up[1], back[1], 0, side[2], up[2], back[2], 0, -dot(side, p), -dot(up, p), -dot(back, p), 1]
}

/** Clip depth (−1 near, 1 far) of a point at a depth in front of the camera, as the perspective gives it. */
export const clipZ = (depth: number): number => (FAR + NEAR) / (FAR - NEAR) - (2 * FAR * NEAR) / ((FAR - NEAR) * depth)

/**
 * The depth of something on the DS's flat layer (a Pokémon at rest, an ortho particle): its point's clip depth,
 * undivided, through an orthographic projection from 1 to 512 (`pml_multi_cell_sprite.c:385-390, 505`). This puts it in
 * front of everything drawn in perspective (decision 510).
 */
export function flatClipZ(depth: number): number {
  const undivided = (depth * (FAR + NEAR)) / (FAR - NEAR) - (2 * FAR * NEAR) / (FAR - NEAR)
  return (2 * (undivided - NEAR)) / (FAR - NEAR) - 1
}

/** A DS pixel of the 256 × 192 screen in clip space. */
const clipX = (x: number): number => x / 128 - 1
const clipY = (y: number): number => 1 - y / 96

/** A Pokémon's picture: its texture's key, its size, and the point it is held by (decision 487). */
export interface Picture {
  key: string
  width: number
  height: number
  origin: { x: number; y: number }
}

/** view_multi_cell_sprite.c:196: the depth-mode scale of each single position. */
const DEPTH_SCALE: readonly [number, number] = [0x1030 / FX, 0x11bf / FX]
/** view_multi_cell_sprite.c:2286-2292: a flat sprite's pixel is 2 DS pixels near and 1 far (decision 501). */
const FLAT_PIXEL: readonly [number, number] = [2, 1]

/**
 * A picture moved on the screen, as the Battler moved it: by so many DS pixels, grown, turned (degrees counter-clockwise)
 * and mirrored about its middle, or about its feet as Black and White turn theirs (decision 483).
 */
export interface ScreenMove {
  dx: number
  dy: number
  scaleX: number
  scaleY: number
  angle: number
  mirror: boolean
  aboutFeet: boolean
}
export const UNMOVED: ScreenMove = { dx: 0, dy: 0, scaleX: 1, scaleY: 1, angle: 0, mirror: false, aboutFeet: false }

/** Black and White's turn of a sprite (clockwise, in 4096ths of a 65536th of a turn) in degrees counter-clockwise. */
export const bwAngle = (rotation: number): number => -((rotation / 4096) * 360) / 65536

/**
 * A Pokémon's quad: flat (its pixel a fixed number of DS pixels) or in depth (its size following the camera), turned by
 * Black and White's script when one plays, then moved as `move` says. `grow`: how many times larger a giant is drawn.
 */
export function pokemonQuad(side: 0 | 1, picture: Picture, camera: BwCamera, sprite: BwSprite | undefined, move: ScreenMove = UNMOVED, grow = 1): Quad {
  const point: Vec = sprite
    ? [sprite.position[0] + sprite.offset[0], sprite.position[1] + sprite.offset[1], sprite.position[2] + sprite.offset[2]]
    : SINGLE_POSITIONS[side]
  const { x, y, depth } = onScreen(point, camera)
  let kx: number
  let ky: number
  if (sprite?.depth) {
    const ppu = pixelsPerUnit(depth)
    kx = (DEPTH_SCALE[side] / 16) * ppu.x
    ky = (DEPTH_SCALE[side] / 16) * ppu.y
  } else {
    kx = FLAT_PIXEL[side]
    ky = FLAT_PIXEL[side]
  }
  if (sprite) {
    kx *= sprite.scale[0] / FX
    ky *= sprite.scale[1] / FX
  }
  // A giant is drawn larger from the point it stands by (decision 276).
  kx *= grow
  ky *= grow
  const flat = !sprite?.depth
  const z = flat ? flatClipZ(depth) : clipZ(depth)
  // Where each corner lands on the screen, in DS pixels, before it is moved.
  const at = (px: number, py: number): [number, number] => [x + (px - picture.origin.x) * kx, y + (py - picture.origin.y) * ky]
  const corners = [at(0, 0), at(picture.width, 0), at(picture.width, picture.height), at(0, picture.height)]
  const angle = move.angle + (sprite ? bwAngle(sprite.rotation) : 0)
  const aboutFeet = move.aboutFeet || (sprite !== undefined && sprite.rotation !== 0)
  // Its middle, or its feet: the point it is held by, at the middle of its picture's bottom for a turn about its feet.
  const pivot: [number, number] = aboutFeet ? [((corners[2]?.[0] ?? x) + (corners[3]?.[0] ?? x)) / 2, corners[2]?.[1] ?? y] : [((corners[0]?.[0] ?? x) + (corners[2]?.[0] ?? x)) / 2, ((corners[0]?.[1] ?? y) + (corners[2]?.[1] ?? y)) / 2]
  const turn = (-angle * Math.PI) / 180
  const moved = corners.map(([cx, cy]): [number, number, number] => {
    const lx = (cx - pivot[0]) * move.scaleX * (move.mirror ? -1 : 1)
    const ly = (cy - pivot[1]) * move.scaleY
    const sx = pivot[0] + lx * Math.cos(turn) - ly * Math.sin(turn) + move.dx
    const sy = pivot[1] + lx * Math.sin(turn) + ly * Math.cos(turn) + move.dy
    return [clipX(sx), clipY(sy), z]
  })
  return {
    texture: picture.key,
    corners: moved,
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
    color: [1, 1, 1],
    alpha: sprite ? sprite.alpha / 31 : 1,
    world: !flat,
  }
}

/**
 * The shadow laid on the ground in perspective (`view_multi_cell_sprite.c:467-474`, `pml_multi_cell_sprite.c:411-426`):
 * the picture of this frame, black, at half the Pokémon's opacity, tilted onto the floor (decision 508).
 */
export function shadowQuad(side: 0 | 1, picture: Picture, camera: BwCamera, sprite: BwSprite | undefined, grow = 1): Quad {
  const base: Vec = sprite ? sprite.position : SINGLE_POSITIONS[side]
  const at: Vec = [(base[0] + (sprite?.offset[0] ?? 0)) / FX - 0.25, base[1] / FX, (base[2] + (sprite?.offset[2] ?? 0)) / FX - 0.375]
  const tilt = (0xc400 / 65536) * 2 * Math.PI
  const turn = (0xf800 / 65536) * 2 * Math.PI
  const s = (DEPTH_SCALE[side] / 16) * grow
  const corner = (px: number, py: number): [number, number, number] => {
    // The picture's pixel in the sprite's own plane, turned about its depth, then tilted about x.
    const lx = (px - picture.origin.x) * s
    const ly = -(py - picture.origin.y) * s
    const tx = lx * Math.cos(turn) - ly * Math.sin(turn)
    const ty = lx * Math.sin(turn) + ly * Math.cos(turn)
    const world: Vec = [(at[0] + tx) * FX, (at[1] + ty * Math.cos(tilt)) * FX, (at[2] + ty * Math.sin(tilt)) * FX]
    const seen = inView(world, camera)
    const depth = -seen[2]
    return [seen[0] / depth / (TANGENT * ASPECT), seen[1] / depth / TANGENT, clipZ(depth)]
  }
  return {
    texture: picture.key,
    corners: [corner(0, 0), corner(picture.width, 0), corner(picture.width, picture.height), corner(0, picture.height)],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
    color: [0, 0, 0],
    alpha: (sprite ? sprite.alpha / 31 : 1) / 2,
    world: true,
  }
}

/**
 * A quad on the screen as a camera `wide` times wider sees it: that much smaller about the screen's middle, as the world
 * drawn through `projection(wide)` is. What covers the whole screen (a background, a plane) is not given to it.
 */
export function widened(quad: Quad, wide: number): Quad {
  if (wide === 1) return quad
  return { ...quad, corners: quad.corners.map(([x, y, z]): [number, number, number] => [x / wide, y / wide, z]) }
}

/**
 * A picture laid flat on the world's ground, a square `radius` world units from its middle each way, `centre` in world
 * units, drawn through the camera in perspective: it lies at the angle the ground does (a giant's glow on its base).
 */
export function groundQuad(texture: string, centre: readonly [number, number, number], radius: number, camera: BwCamera): Quad {
  const seenAt = (dx: number, dz: number): Vec => inView([(centre[0] + dx) * FX, centre[1] * FX, (centre[2] + dz) * FX], camera)
  const seen = [seenAt(-radius, -radius), seenAt(radius, -radius), seenAt(radius, radius), seenAt(-radius, radius)]
  return {
    texture,
    corners: seen.map(([x, y, z]): [number, number, number] => [x / -z / (TANGENT * ASPECT), y / -z / TANGENT, clipZ(-z)]),
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
    color: [1, 1, 1],
    alpha: 1,
    world: true,
    depths: seen.map(([, , z]) => -z),
  }
}

/**
 * How much the depth buffer's depth changes across a pixel of the 256 by 192 screen over a quad laid on the ground, at
 * most, with half again for good measure: the world's depth is one point of a pixel, which on the ground seen nearly
 * edge on can lie nearer than its middle by more than a picture laid on the ground stands over it. What a world test of
 * such a picture lets pass (overlay's `slack`).
 */
export function depthSlack(quad: Quad): number {
  let most = 0
  quad.corners.forEach(([x, y, z], at) => {
    const [nx, ny, nz] = quad.corners[(at + 1) % quad.corners.length] ?? [x, y, z]
    const pixels = Math.hypot((nx - x) * 128, (ny - y) * 96)
    if (pixels > 0) most = Math.max(most, Math.abs(nz - z) / 2 / pixels)
  })
  return most * 1.5
}

/** The particles of a frame of Black and White's own animation, as Denborn's player gives them. */
export function particleQuads(frame: BwFrame | undefined): Quad[] {
  if (!frame) return []
  return frame.quads.map((quad) => ({
    texture: particleKey(quad.set, quad.texture),
    corners: quad.corners.map(([x, y]): [number, number, number] => [clipX(x), clipY(y), quad.ortho ? flatClipZ(quad.depth) : clipZ(quad.depth)]),
    uv: quad.uv,
    color: quad.color,
    alpha: quad.alpha,
    world: !quad.ortho,
  }))
}

/** A particle's texture: the set it is from, its index there. */
export const particleKey = (set: number, texture: number): string => `particle:${String(set)}:${String(texture)}`
