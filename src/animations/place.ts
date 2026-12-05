/**
 * Where a cell of an animation is drawn on Denborn's scene, and in front of
 * what (decisions 438 and 469). The rules are those of Pokémon Essentials'
 * animation player (v21.1, read at commit ea7b5d56; written anew here, none
 * of its code taken): a cell is placed from the target's centre, the user's,
 * the line from one to the other (each axis mapped on its own, a picture
 * turned round when the line runs the other way) or the screen. Essentials'
 * screen is twice the scene's 256 by 192 pixels, so every length is halved.
 */
import { type AnimationCell, FOCUS_TARGET, FOCUS_USER } from './animation'

/** A point of the scene, in DS pixels. */
export interface ScenePoint {
  x: number
  y: number
}

export type SceneSide = 'near' | 'far'

/** The two Pokémon an animation is drawn for, as the scene shows them now. */
export interface AnimationStage {
  /** The middle of the user's sprite; none when the user is not on the scene (a move on an ally, decision 469). */
  user?: { centre: ScenePoint; side: SceneSide }
  target: { centre: ScenePoint; side: SceneSide }
}

/** The three layers an animation draws in: behind both Pokémon, between them, in front of both. */
export type AnimationLayer = 'back' | 'middle' | 'front'

export interface PlacedCell {
  slot: number
  /** The middle of what is drawn, in DS pixels. */
  x: number
  y: number
  scaleX: number
  scaleY: number
  /** Degrees, counter-clockwise on the screen. */
  angle: number
  mirror: boolean
  /** 0 to 1. */
  opacity: number
  blend: 'normal' | 'add' | 'subtract'
  pattern: number
  color: readonly [number, number, number, number] | undefined
  tone: readonly [number, number, number, number] | undefined
  layer: AnimationLayer
  /** Essentials' depth: what is higher is drawn over, and the slot after it among equals. */
  depth: number
}

/** Essentials' screen is twice the scene. */
const TO_SCENE = 0.5
/** How deep Essentials draws each side's Pokémon: the near one over the far one. */
const SPRITE_DEPTH: Record<SceneSide, number> = { near: 50, far: 45 }

/**
 * A cell, placed. A cell that cannot be drawn is `undefined`: one measured from the user or from the line when the
 * user is not on the scene, and the user's own sprite then too.
 */
export function placeCell(cell: AnimationCell, stage: AnimationStage): PlacedCell | undefined {
  const { user, target } = stage
  if (!user && (cell.focus === 2 || cell.focus === 3 || cell.slot === 0 || cell.pattern === -1)) return undefined
  let mirror = cell.mirror === true
  let x: number
  let y: number
  if (cell.focus === 1) {
    x = target.centre.x + (cell.x - FOCUS_TARGET.x) * TO_SCENE
    y = target.centre.y + (cell.y - FOCUS_TARGET.y) * TO_SCENE
  } else if (cell.focus === 2 && user) {
    x = user.centre.x + (cell.x - FOCUS_USER.x) * TO_SCENE
    y = user.centre.y + (cell.y - FOCUS_USER.y) * TO_SCENE
  } else if (cell.focus === 3 && user) {
    // Each axis on its own: how far along the editor's line from the user to the target the cell is, then as far along the scene's.
    const along = { x: (cell.x - FOCUS_USER.x) / (FOCUS_TARGET.x - FOCUS_USER.x), y: (cell.y - FOCUS_USER.y) / (FOCUS_TARGET.y - FOCUS_USER.y) }
    x = user.centre.x + along.x * (target.centre.x - user.centre.x)
    y = user.centre.y + along.y * (target.centre.y - user.centre.y)
    // The editor's user is left of its target; a picture is turned round when the scene's is right of it.
    if (cell.pattern >= 0 && user.centre.x > target.centre.x) mirror = !mirror
  } else {
    x = cell.x * TO_SCENE
    y = cell.y * TO_SCENE
  }
  const depth = depthOf(cell, stage)
  return {
    slot: cell.slot,
    x,
    y,
    scaleX: (cell.zoomX ?? 100) / 100,
    scaleY: (cell.zoomY ?? 100) / 100,
    angle: cell.angle ?? 0,
    mirror,
    opacity: (cell.opacity ?? 255) / 255,
    blend: cell.blend === 1 ? 'add' : cell.blend === 2 ? 'subtract' : 'normal',
    pattern: cell.pattern,
    color: cell.color,
    tone: cell.tone,
    layer: layerOf(depth),
    depth,
  }
}

/** Essentials' depth of a picture: behind or in front of everything, or just behind or in front of what it is measured from. */
function depthOf(cell: AnimationCell, { user, target }: AnimationStage): number {
  const focus = cell.focus === 1 ? target : cell.focus === 2 ? user : undefined
  if (cell.slot === 0 && user) return SPRITE_DEPTH[user.side]
  if (cell.slot === 1) return SPRITE_DEPTH[target.side]
  switch (cell.priority) {
    case 0:
      return 10
    case 1:
      return 80
    case 2:
      return focus ? SPRITE_DEPTH[focus.side] - 1 : 20
    case 3:
      return focus ? SPRITE_DEPTH[focus.side] + 1 : 80
  }
}

function layerOf(depth: number): AnimationLayer {
  if (depth < SPRITE_DEPTH.far) return 'back'
  if (depth < SPRITE_DEPTH.near) return 'middle'
  return 'front'
}
