import { describe, expect, it } from 'vitest'
import { animationData } from '../../../src/animations/animation.ts'
import { type FileNames, convertAnimation } from './animation-convert.ts'
import type { EssentialsAnimation, EssentialsCell, EssentialsTiming } from './essentials-animations.ts'

const cell = (fields: Partial<EssentialsCell> = {}): EssentialsCell => ({
  x: 128, y: 224, zoomX: 100, zoomY: 100, angle: 0, mirror: false, blend: 0, visible: true, pattern: 0, opacity: 255,
  color: [0, 0, 0, 0], tone: [0, 0, 0, 0], priority: 1, focus: 4, ...fields,
})
const timing = (fields: Partial<EssentialsTiming>): EssentialsTiming => ({
  frame: 0, type: 0, name: '', volume: 80, pitch: 100, bgX: null, bgY: null, opacity: null, color: [null, null, null, null], duration: 5, ...fields,
})
const animation = (fields: Partial<EssentialsAnimation>): EssentialsAnimation => ({ index: 0, id: -1, name: 'Move:MADEUP', graphic: 'Made-up sheet', hue: 0, frames: [], timings: [], ...fields })
/** Made-up names: every file has an id but those called "gone". */
const names: FileNames = {
  sheet: (name, hue) => (name === 'gone' ? undefined : `${name.toLowerCase()}${hue === 0 ? '' : `~${hue}`}`),
  sound: (name) => (name === 'gone' ? undefined : name.toLowerCase()),
}

describe('an Essentials animation converted', () => {
  it("keeps the two Pokémon's cells always and a picture only while it shows, leaving out Essentials' defaults", () => {
    const converted = convertAnimation(animation({ frames: [[cell({ focus: 2, pattern: -1 }), cell({ visible: false, focus: 1, pattern: -2 }), cell({ visible: false }), null, cell({ zoomX: 50, blend: 1, color: [255, 0, 0, 128], tone: [0, 0, 0, 0], mirror: true })]] }), names)
    expect(converted.frames).toEqual([
      [
        { slot: 0, x: 128, y: 224, pattern: -1, focus: 2, priority: 1 },
        { slot: 1, x: 128, y: 224, pattern: -2, focus: 1, priority: 1, hidden: true },
        { slot: 4, x: 128, y: 224, pattern: 0, focus: 4, priority: 1, zoomX: 50, mirror: true, blend: 1, color: [255, 0, 0, 128] },
      ],
    ])
    expect(animationData.safeParse(converted).success).toBe(true)
  })

  it('names its sheet with its hue, and draws none when the sheet is not there', () => {
    expect(convertAnimation(animation({ hue: 20 }), names).sheet).toBe('made-up sheet~20')
    expect(convertAnimation(animation({ graphic: '' }), names).sheet).toBeNull()
    expect(convertAnimation(animation({ graphic: 'gone' }), names).sheet).toBeNull()
  })

  it("plays the user's cry for a sound with no name, and drops a sound that is not there", () => {
    const converted = convertAnimation(animation({ timings: [timing({ frame: 1 }), timing({ frame: 2, name: 'Made-up' }), timing({ frame: 3, name: 'gone' })] }), names)
    expect(converted.timings).toEqual([
      { frame: 1, kind: 'sound', sound: null, volume: 80, pitch: 100 },
      { frame: 2, kind: 'sound', sound: 'made-up', volume: 80, pitch: 100 },
    ])
  })

  it('sets and changes the back and front planes, a picture that is not there leaving one colour', () => {
    const converted = convertAnimation(
      animation({
        timings: [
          timing({ type: 1, name: 'Made-up bg', bgX: 4, opacity: 200, color: [1, 2, null, 3] }),
          timing({ type: 3, name: 'gone' }),
          timing({ type: 4, frame: 2, opacity: 0, duration: 3 }),
        ],
      }),
      names,
    )
    expect(converted.timings).toEqual([
      { frame: 0, kind: 'set', plane: 'back', picture: 'made-up bg', x: 4, y: 0, opacity: 200, color: [1, 2, 0, 3] },
      { frame: 0, kind: 'set', plane: 'front', picture: null, x: 0, y: 0, opacity: 0, color: [0, 0, 0, 0] },
      { frame: 2, kind: 'change', plane: 'front', x: null, y: null, opacity: 0, color: [null, null, null, null], over: 3 },
    ])
    expect(animationData.safeParse(converted).success).toBe(true)
  })
})

describe('values beyond their range', () => {
  it('are brought within it, as RGSS does', () => {
    const converted = convertAnimation(animation({ frames: [[cell({ opacity: -40, color: [300, -2, 10, 999], tone: [-300, 300, 0, -5] })]], timings: [timing({ type: 2, opacity: 400, color: [-1, null, 260, 0] })] }), names)
    expect(converted.frames[0]?.[0]).toMatchObject({ opacity: 0, color: [255, 0, 10, 255], tone: [-255, 255, 0, 0] })
    // A change's target stays: each step of it is brought within range as it is played.
    expect(converted.timings[0]).toMatchObject({ opacity: 400, color: [-1, null, 260, 0] })
  })
})
