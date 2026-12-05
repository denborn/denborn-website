import { describe, expect, it } from 'vitest'
import type { AnimationCell } from './animation'
import { type AnimationStage, placeCell } from './place'

/** A made-up scene: the user near, bottom left, the target far, top right. */
const stage: AnimationStage = { user: { centre: { x: 50, y: 120 }, side: 'near' }, target: { centre: { x: 190, y: 60 }, side: 'far' } }
const cell = (fields: Partial<AnimationCell>): AnimationCell => ({ slot: 2, x: 0, y: 0, pattern: 0, focus: 4, priority: 1, ...fields })

describe('a cell placed on the scene', () => {
  it('is measured from the target, the user or the screen, at half the editor\'s lengths', () => {
    expect(placeCell(cell({ focus: 1, x: 384 + 20, y: 96 - 10 }), stage)).toMatchObject({ x: 200, y: 55 })
    expect(placeCell(cell({ focus: 2, x: 128 - 40, y: 224 }), stage)).toMatchObject({ x: 30, y: 120 })
    expect(placeCell(cell({ focus: 4, x: 256, y: 192 }), stage)).toMatchObject({ x: 128, y: 96 })
  })

  it('follows the line from the user to the target, each axis on its own', () => {
    // Halfway along the editor's line is halfway along the scene's.
    expect(placeCell(cell({ focus: 3, x: 256, y: 160 }), stage)).toMatchObject({ x: 120, y: 90, mirror: false })
    // Beyond the target on the editor's line is beyond it on the scene's.
    expect(placeCell(cell({ focus: 3, x: 384 + 256, y: 96 }), stage)).toMatchObject({ x: 330, y: 60 })
  })

  it('turns a picture round when the scene\'s user stands right of its target, as for the foe acting', () => {
    const turned: AnimationStage = { user: { centre: { x: 190, y: 60 }, side: 'far' }, target: { centre: { x: 50, y: 120 }, side: 'near' } }
    expect(placeCell(cell({ focus: 3, x: 128, y: 224 }), turned)).toMatchObject({ x: 190, y: 60, mirror: true })
    expect(placeCell(cell({ focus: 3, x: 128, y: 224, mirror: true }), turned)).toMatchObject({ mirror: false })
    // A copy of a sprite is not turned round.
    expect(placeCell(cell({ focus: 3, pattern: -2 }), turned)).toMatchObject({ mirror: false })
  })

  it('reads what is left out as Essentials\' defaults', () => {
    expect(placeCell(cell({}), stage)).toMatchObject({ scaleX: 1, scaleY: 1, angle: 0, opacity: 1, blend: 'normal', color: undefined, tone: undefined })
    expect(placeCell(cell({ zoomX: 50, zoomY: 200, opacity: 51, blend: 2, angle: 90 }), stage)).toMatchObject({ scaleX: 0.5, scaleY: 2, opacity: 0.2, blend: 'subtract', angle: 90 })
  })

  it('draws a picture behind, between or in front of the two Pokémon by its priority and what it is measured from', () => {
    expect(placeCell(cell({ priority: 0 }), stage)?.layer).toBe('back')
    expect(placeCell(cell({ priority: 1 }), stage)?.layer).toBe('front')
    // Just behind the far target is behind both; just in front of it is between them.
    expect(placeCell(cell({ priority: 2, focus: 1 }), stage)?.layer).toBe('back')
    expect(placeCell(cell({ priority: 3, focus: 1 }), stage)?.layer).toBe('middle')
    // Just behind the near user is between them; just in front of it is in front of both.
    expect(placeCell(cell({ priority: 2, focus: 2 }), stage)?.layer).toBe('middle')
    expect(placeCell(cell({ priority: 3, focus: 2 }), stage)?.layer).toBe('front')
    // Measured from the line or the screen: behind everything but the ground, or in front of everything.
    expect(placeCell(cell({ priority: 2, focus: 3 }), stage)?.layer).toBe('back')
    expect(placeCell(cell({ priority: 3, focus: 4 }), stage)?.layer).toBe('front')
  })

  it('draws only what reaches the ally when the user is not on the scene', () => {
    const allyOnly: AnimationStage = { target: stage.target }
    expect(placeCell(cell({ focus: 1, x: 384, y: 96 }), allyOnly)).toMatchObject({ x: 190, y: 60 })
    expect(placeCell(cell({ focus: 4 }), allyOnly)).toBeDefined()
    expect(placeCell(cell({ focus: 2 }), allyOnly)).toBeUndefined()
    expect(placeCell(cell({ focus: 3 }), allyOnly)).toBeUndefined()
    expect(placeCell(cell({ slot: 0, focus: 2, pattern: -1 }), allyOnly)).toBeUndefined()
    expect(placeCell(cell({ focus: 1, pattern: -1 }), allyOnly)).toBeUndefined()
  })
})
