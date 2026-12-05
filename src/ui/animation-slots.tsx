import { type CSSProperties, Fragment } from 'react'
import { type AnimationCell, type AnimationData, SHEET_CELL, SHEET_COLUMNS } from '../animations/animation'
import type { DollFrame } from '../animations/doll'
import type { AnimationList } from '../animations/list'
import { type AnimationLayer, type AnimationStage, type PlacedCell, type ScenePoint, placeCell } from '../animations/place'
import { type PlaneState, planesAt } from '../animations/timeline'
import type { BattlerAnimated } from './battler'
import { useDsUnit } from './Screen'

/** A copy of a Pokémon's sprite, for a cell that draws one: its picture and its size on the scene, in DS pixels. */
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

/** Essentials' screen is twice the scene: a square of a sheet is 96 DS pixels. */
const TO_SCENE = 0.5

/** The cells of the frame shown, placed, in drawing order: deeper first, and among equals the slot before. */
function placedCells(view: AnimationView): PlacedCell[] {
  const frame = view.data.frames[view.frame] ?? []
  return frame
    .filter((cell) => cell.slot > 1 && cell.hidden !== true)
    .flatMap((cell) => placeCell(cell, view.stage) ?? [])
    .sort((a, b) => a.depth - b.depth || a.slot - b.slot)
}

/** A tone as an SVG filter's matrix, in RGSS's order: grey first, then red, green and blue added. */
function toneMatrix([red, green, blue, grey]: readonly [number, number, number, number]): string {
  const g = grey / 255
  const keep = 1 - g
  const row = (own: number, add: number): string => [0.299 * g + (own === 0 ? keep : 0), 0.587 * g + (own === 1 ? keep : 0), 0.114 * g + (own === 2 ? keep : 0), 0, add / 255].join(' ')
  return `${row(0, red)} ${row(1, green)} ${row(2, blue)} 0 0 0 1 0`
}
const toneKey = (tone: readonly number[]): string => tone.join('_').replace(/-/g, 'm').replace(/\./g, 'p')
/** The filter of a tone, by an id its values give: the same tone is the same filter wherever it is used. */
export const toneFilter = (tone: readonly [number, number, number, number]): string => `url(#dn-tone-${toneKey(tone)})`

/**
 * One of the three layers a move's animation draws in (decisions 438 and 469): behind both Pokémon, between them,
 * in front of both. Put among a `SceneWorld`'s children: `back` after its veil and before the far spot, `middle`
 * between the two spots, `front` after the near spot. Its pictures are the stage's own children, so that one that is
 * added or taken away blends with the scene under it. Nothing in it is pressed or read.
 */
export function AnimationLayerView({ layer, view }: { layer: AnimationLayer; view: AnimationView | undefined }) {
  const unit = useDsUnit()
  if (!view) return null
  const cells = placedCells(view).filter((cell) => cell.layer === layer)
  const planes = layer === 'middle' ? undefined : planesAt(view.data, view.frame)
  // The back layer draws the filters of every tone of the frame, the two Pokémon's own among them.
  const tones = layer === 'back' ? [...new Map((view.data.frames[view.frame] ?? []).flatMap((cell) => (cell.tone ? [[toneKey(cell.tone), cell.tone] as const] : []))).values()] : []
  return (
    <>
      {tones.length > 0 && <ToneFilters tones={tones} />}
      {layer === 'back' && planes && <Plane plane={planes.back} sheets={view.sheets} unit={unit} layer={layer} />}
      {cells.map((cell) => (
        <Fragment key={cell.slot}>
          <CellPicture cell={cell} view={view} unit={unit} filter={cell.tone ? toneFilter(cell.tone) : undefined} />
        </Fragment>
      ))}
      {layer === 'front' && planes && <Plane plane={planes.front} sheets={view.sheets} unit={unit} layer={layer} />}
    </>
  )
}

function ToneFilters({ tones }: { tones: readonly (readonly [number, number, number, number])[] }) {
  return (
    <svg className="dn-animation__filters" aria-hidden="true" focusable="false">
      <defs>
        {tones.map((tone) => (
          <filter key={toneKey(tone)} id={`dn-tone-${toneKey(tone)}`} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={toneMatrix(tone)} />
          </filter>
        ))}
      </defs>
    </svg>
  )
}

const BLENDS: Record<PlacedCell['blend'], CSSProperties> = {
  normal: {},
  add: { mixBlendMode: 'plus-lighter' },
  // CSS cannot take a colour away: the picture's opposite multiplied is the nearest (judged on the board).
  subtract: { mixBlendMode: 'multiply' },
}

/** One picture of the frame: a square of the sheet, or a copy of a Pokémon's sprite. */
function CellPicture({ cell, view, unit, filter }: { cell: PlacedCell; view: AnimationView; unit: number; filter: string | undefined }) {
  const copy = cell.pattern === -1 ? view.copies.user : cell.pattern === -2 ? view.copies.target : undefined
  const sheet = view.data.sheet === null ? undefined : view.sheets[view.data.sheet]
  if (cell.pattern < 0 && !copy) return null
  if (cell.pattern >= 0 && !sheet) return null
  const size = copy ? { width: copy.width, height: copy.height } : { width: SHEET_CELL * TO_SCENE, height: SHEET_CELL * TO_SCENE }
  const picture: CSSProperties = copy
    ? { backgroundImage: `url(${copy.url})`, backgroundSize: '100% 100%' }
    : sheet
      ? {
          backgroundImage: `url(${sheet.url})`,
          backgroundSize: `${sheet.width * TO_SCENE * unit}px ${sheet.height * TO_SCENE * unit}px`,
          backgroundPosition: `${-(cell.pattern % SHEET_COLUMNS) * SHEET_CELL * TO_SCENE * unit}px ${-Math.floor(cell.pattern / SHEET_COLUMNS) * SHEET_CELL * TO_SCENE * unit}px`,
        }
      : {}
  const box: CSSProperties = {
    left: (cell.x - size.width / 2) * unit,
    top: (cell.y - size.height / 2) * unit,
    width: size.width * unit,
    height: size.height * unit,
    transform: `rotate(${-cell.angle}deg) scale(${cell.scaleX * (cell.mirror ? -1 : 1)}, ${cell.scaleY})`,
  }
  const subtract = cell.blend === 'subtract'
  return (
    <>
      <span
        className={`dn-animation__cell dn-animation__cell--${cell.layer}`}
        style={{ ...box, ...picture, ...BLENDS[cell.blend], opacity: cell.opacity, filter: [filter, subtract ? 'invert(1)' : undefined].filter(Boolean).join(' ') || undefined }}
        aria-hidden="true"
      />
      {cell.color && cell.color[3] > 0 && (
        <span
          className={`dn-animation__cell dn-animation__cell--${cell.layer}`}
          style={{
            ...box,
            ...BLENDS[cell.blend],
            backgroundColor: `rgb(${cell.color[0]} ${cell.color[1]} ${cell.color[2]})`,
            opacity: (cell.opacity * cell.color[3]) / 255,
            maskImage: picture.backgroundImage,
            WebkitMaskImage: picture.backgroundImage,
            maskSize: picture.backgroundSize,
            WebkitMaskSize: picture.backgroundSize,
            maskPosition: picture.backgroundPosition,
            WebkitMaskPosition: picture.backgroundPosition,
            maskRepeat: 'no-repeat',
            WebkitMaskRepeat: 'no-repeat',
          }}
          aria-hidden="true"
        />
      )}
    </>
  )
}

/** A plane: a picture tiled across the scene, shifted and seen through, or one colour (Essentials draws it as black drawn towards it). */
function Plane({ plane, sheets, unit, layer }: { plane: PlaneState; sheets: AnimationList['sheets']; unit: number; layer: 'back' | 'front' }) {
  const picture = plane.picture === null ? undefined : sheets[plane.picture]
  const className = `dn-animation__plane dn-animation__plane--${layer}`
  if (picture && plane.pictureOpacity > 0) {
    const tint = plane.pictureColor
    return (
      <span
        className={className}
        style={{
          backgroundImage: `url(${picture.url})`,
          backgroundSize: `${picture.width * TO_SCENE * unit}px ${picture.height * TO_SCENE * unit}px`,
          backgroundPosition: `${-plane.x * TO_SCENE * unit}px ${-plane.y * TO_SCENE * unit}px`,
          opacity: plane.pictureOpacity / 255,
          boxShadow: tint[3] > 0 ? `inset 0 0 0 100vmax rgb(${tint[0]} ${tint[1]} ${tint[2]} / ${tint[3] / 255})` : undefined,
        }}
        aria-hidden="true"
      />
    )
  }
  if (plane.picture === null && plane.colorOpacity > 0) {
    const [red, green, blue] = plane.color.map((value) => (value * plane.color[3]) / 255)
    return <span className={className} style={{ backgroundColor: `rgb(${red} ${green} ${blue})`, opacity: plane.colorOpacity / 255 }} aria-hidden="true" />
  }
  return null
}

/**
 * What the animation does to one of its two Pokémon at the frame shown, from its slot (0 the user, 1 the target):
 * moved from its middle to where the cell is, grown, turned. A Pokémon whose slot the frame lacks is hidden, as
 * Essentials hides it. Its tone's filter is drawn by the back layer.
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
    filter: placed.tone ? toneFilter(placed.tone) : undefined,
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
