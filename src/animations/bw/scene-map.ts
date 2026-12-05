/**
 * Black and White's screen laid on Denborn's scene (decision 483). The games'
 * two Pokémon stand at their feet where their camera shows them at rest;
 * Denborn stands its two on its own backdrop, each drawn at its own size. A
 * point of the games' screen is laid by the Pokémon whose depth it is at, a
 * point between them by both, in proportion; its size follows. The games'
 * camera then moves Denborn's two layers as it moves the games' scene, and
 * what a script does to a Pokémon (its moves, scale, turn, fade) is said in
 * the Battler's own terms. Pure.
 */
import type { ScenePoint, SceneSide } from '../place'
import { type BwCamera, DEFAULT_CAMERA, SINGLE_POSITIONS, onScreen } from './camera'
import type { BwFrame, BwSprite } from './vm'

/** Where Denborn stands a side's Pokémon at rest, at its feet, in DS pixels, and how many DS pixels a sprite's pixel is drawn there. */
export interface SceneAnchor {
  feet: ScenePoint
  pixel: number
}

/** A layer of Denborn's scene as a camera moves it: a size about the vanishing point, then a shift in DS pixels. */
export interface MappedLayer {
  x: number
  y: number
  scale: number
}

/** What a script does to a Pokémon, as the Battler draws it. */
export interface MappedSprite {
  x: number
  y: number
  scaleX: number
  scaleY: number
  /** Degrees, counter-clockwise. */
  angle: number
  opacity: number
  hidden: boolean
  /** Red, green, blue, and how far towards them, 0 to 255. */
  color: [number, number, number, number] | undefined
}

export interface BwSceneMap {
  /** A point of the games' screen at a depth, on Denborn's scene, and how much larger things are drawn there. */
  point: (x: number, y: number, depth: number) => { x: number; y: number; scale: number }
  layers: Record<SceneSide, MappedLayer>
  sprites: Record<SceneSide, MappedSprite>
  /** How far in front of the camera each side's Pokémon is, in world units: a particle nearer than one is drawn in front of it. */
  depths: Record<SceneSide, number>
}

/** The games' side of each of Denborn's: the near Pokémon stands where the player's does. */
const POSITION: Record<SceneSide, 0 | 1> = { near: 0, far: 1 }
/** A sprite's pixel on the games' screen at rest: twice for the player's back sprite, once for the foe's. */
const GAME_PIXEL: Record<SceneSide, number> = { near: 2, far: 1 }
const AT_REST: Record<SceneSide, { x: number; y: number; depth: number }> = { near: onScreen(SINGLE_POSITIONS[0], DEFAULT_CAMERA), far: onScreen(SINGLE_POSITIONS[1], DEFAULT_CAMERA) }

const SIDES: SceneSide[] = ['near', 'far']
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value))

/** An RGB555 colour as 0 to 255 channels. */
export function rgbOf(color: number): [number, number, number] {
  const channel = (bits: number): number => Math.round((bits * 255) / 31)
  return [channel(color & 31), channel((color >> 5) & 31), channel((color >> 10) & 31)]
}

export function bwSceneMap(anchors: Record<SceneSide, SceneAnchor>, frame: Pick<BwFrame, 'camera' | 'sprites'>, vanishing: ScenePoint): BwSceneMap {
  const camera: BwCamera = frame.camera
  const ratio = (side: SceneSide): number => anchors[side].pixel / GAME_PIXEL[side]
  const lay = (side: SceneSide, x: number, y: number): ScenePoint => ({
    x: anchors[side].feet.x + (x - AT_REST[side].x) * ratio(side),
    y: anchors[side].feet.y + (y - AT_REST[side].y) * ratio(side),
  })
  const now = { near: onScreen(SINGLE_POSITIONS[0], camera), far: onScreen(SINGLE_POSITIONS[1], camera) }
  const point = (x: number, y: number, depth: number): { x: number; y: number; scale: number } => {
    const span = now.far.depth - now.near.depth
    const t = Math.abs(span) < 1e-6 ? 0.5 : clamp((depth - now.near.depth) / span, 0, 1)
    const near = lay('near', x, y)
    const far = lay('far', x, y)
    return { x: near.x + (far.x - near.x) * t, y: near.y + (far.y - near.y) * t, scale: ratio('near') + (ratio('far') - ratio('near')) * t }
  }
  const layers = {} as Record<SceneSide, MappedLayer>
  const sprites = {} as Record<SceneSide, MappedSprite>
  for (const side of SIDES) {
    const sprite: BwSprite = frame.sprites[POSITION[side]]
    const anchor = lay(side, now[side].x, now[side].y)
    // The backdrop is the far layer's, and the games' ground always takes the camera's depth; a near Pokémon only while drawn in depth.
    const grows = side === 'far' || sprite.depth
    const scale = grows ? AT_REST[side].depth / now[side].depth : 1
    layers[side] = { x: anchor.x - vanishing.x - (anchors[side].feet.x - vanishing.x) * scale, y: anchor.y - vanishing.y - (anchors[side].feet.y - vanishing.y) * scale, scale }
    const moved = onScreen([sprite.position[0] + sprite.offset[0], sprite.position[1] + sprite.offset[1], sprite.position[2] + sprite.offset[2]], camera)
    // A far Pokémon drawn at its pixels does not grow with its layer: its own scale undoes the layer's.
    const own = side === 'far' && !sprite.depth ? 1 / scale : 1
    sprites[side] = {
      x: ((moved.x - now[side].x) * ratio(side)) / scale,
      y: ((moved.y - now[side].y) * ratio(side)) / scale,
      scaleX: (sprite.scale[0] / 4096) * own,
      scaleY: (sprite.scale[1] / 4096) * own,
      angle: -((sprite.rotation / 4096) * 360) / 65536,
      opacity: sprite.alpha / 31,
      hidden: sprite.hidden,
      color: sprite.fade.evy > 0 ? [...rgbOf(sprite.fade.color), Math.round((sprite.fade.evy / 16) * 255)] : undefined,
    }
  }
  return { point, layers, sprites, depths: { near: now.near.depth, far: now.far.depth } }
}
