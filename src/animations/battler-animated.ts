/**
 * What a move's animation does to the scene at the frame shown, as the 2.5D scene draws it (decisions 438, 471 and 519):
 * a Pokémon moved, grown, turned, seen through, hidden, toned and drawn towards a colour, as Essentials draws its battlers;
 * the fan project's pictures of the frame, placed; the doll's moves. Pure: nothing here draws.
 */
import type { AnimationCell, AnimationData } from './animation'
import type { DollFrame } from './doll'
import type { AnimationList } from './list'
import { type AnimationStage, type PlacedCell, type ScenePoint, placeCell } from './place'

/** `standing`: in the fight. `downed`: agonizing, still on the field. `gone`: out of the fight. */
export type BattlerPose = 'standing' | 'downed' | 'gone'

/** What a step of a round has a Pokémon do: `attack`, the short lunge of a move; `hit`, the blink of a hit. */
export interface BattlerCue {
  move: 'attack' | 'hit'
  /** Which step of which round this is: the same move at another beat plays again. */
  beat: string
}

/** A Pokémon at the frame shown: moved by so many DS pixels, grown, turned (degrees counter-clockwise), and so on. */
export interface BattlerAnimated {
  x: number
  y: number
  scaleX: number
  scaleY: number
  angle: number
  mirror: boolean
  opacity: number
  hidden: boolean
  /** RGSS's tone: red, green and blue added, grey; none when it has none. */
  tone?: readonly [number, number, number, number] | undefined
  /** Red, green, blue and alpha (0 to 255): drawn towards that colour. */
  color?: readonly [number, number, number, number] | undefined
  /** Turned and grown about its feet, as Black and White do (decision 483), not about its middle. */
  aboutFeet?: boolean
}

/** A copy of a Pokémon's picture for a cell that draws one: the picture drawn (its texture's key) and its size, in DS pixels. */
export interface SpriteCopy {
  url: string
  width: number
  height: number
}

/** An animation at the frame shown, on the scene's two Pokémon. */
export interface AnimationView {
  data: AnimationData
  frame: number
  stage: AnimationStage
  sheets: AnimationList['sheets']
  copies: { user?: SpriteCopy | undefined; target?: SpriteCopy | undefined }
}

/** The pictures of the frame shown, placed, in drawing order: deeper first, and among equals the slot before. */
export function placedCells(view: AnimationView): PlacedCell[] {
  const frame = view.data.frames[view.frame] ?? []
  return frame
    .filter((cell) => cell.slot > 1 && cell.hidden !== true)
    .flatMap((cell) => placeCell(cell, view.stage) ?? [])
    .sort((a, b) => a.depth - b.depth || a.slot - b.slot)
}

/**
 * What the animation does to one of its two Pokémon at the frame shown, from its slot (0 the user, 1 the target):
 * moved from its middle to where the cell is, grown, turned. A Pokémon whose slot the frame lacks is hidden, as
 * Essentials hides it.
 */
export function battlerAnimated(view: AnimationView | undefined, slot: 0 | 1, centre: ScenePoint | undefined): BattlerAnimated | undefined {
  if (!view || !centre) return undefined
  const cell: AnimationCell | undefined = (view.data.frames[view.frame] ?? []).find((each) => each.slot === slot)
  if (!cell) return { x: 0, y: 0, scaleX: 1, scaleY: 1, angle: 0, mirror: false, opacity: 0, hidden: true }
  const placed = placeCell(cell, view.stage)
  if (!placed) return undefined
  return {
    x: placed.x - centre.x,
    y: placed.y - centre.y,
    scaleX: placed.scaleX,
    scaleY: placed.scaleY,
    angle: placed.angle,
    mirror: placed.mirror,
    opacity: placed.opacity,
    hidden: cell.hidden === true,
    tone: placed.tone,
    color: placed.color,
  }
}

/** The doll's moves on the picture that stands (decision 471): moved, squeezed across, seen through, darkened. */
export function dollAnimated(frame: DollFrame): BattlerAnimated {
  return {
    x: frame.x,
    y: frame.y,
    scaleX: frame.scaleX,
    scaleY: 1,
    angle: 0,
    mirror: false,
    opacity: frame.opacity,
    hidden: false,
    color: frame.darken > 0 ? [0, 0, 0, Math.round(frame.darken * 255)] : undefined,
  }
}
