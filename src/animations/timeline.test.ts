import { describe, expect, it } from 'vitest'
import type { AnimationTiming } from './animation'
import { frameAt, planesAt, soundsDue } from './timeline'

const sound = (frame: number, id: string | null = `sound ${frame}`): AnimationTiming => ({ frame, kind: 'sound', sound: id, volume: 80, pitch: 100 })

describe('an animation in time', () => {
  it('shows a frame every twentieth of a second', () => {
    expect(frameAt(0)).toBe(0)
    expect(frameAt(49)).toBe(0)
    expect(frameAt(50)).toBe(1)
    expect(frameAt(1000)).toBe(20)
    expect(frameAt(-30)).toBe(0)
  })

  it('plays each sound once, as its frame is reached', () => {
    const animation = { timings: [sound(0), sound(3), sound(3, null), sound(5)] }
    expect(soundsDue(animation, -1, 0).map((due) => due.sound)).toEqual(['sound 0'])
    expect(soundsDue(animation, 0, 2)).toEqual([])
    expect(soundsDue(animation, 2, 4).map((due) => due.sound)).toEqual(['sound 3', null])
    expect(soundsDue(animation, 4, 4)).toEqual([])
  })

  it('leaves a sound more than a moment late, as after a page that was hidden', () => {
    const animation = { timings: [sound(1), sound(8), sound(9)] }
    expect(soundsDue(animation, 0, 10).map((due) => due.sound)).toEqual(['sound 8', 'sound 9'])
  })
})

describe("an animation's planes", () => {
  const black: AnimationTiming = { frame: 0, kind: 'set', plane: 'back', picture: null, x: 0, y: 0, opacity: 0, color: [10, 20, 30, 255] }
  const fadeIn: AnimationTiming = { frame: 2, kind: 'change', plane: 'back', x: null, y: null, opacity: 200, color: [null, null, null, null], over: 4 }

  it('is empty until something is set on it', () => {
    expect(planesAt({ timings: [] }, 10).back).toMatchObject({ picture: null, colorOpacity: 0, pictureOpacity: 0 })
  })

  it('changes from where it stood when the change began, over its frames', () => {
    const timings = [black, fadeIn]
    expect(planesAt({ timings }, 2).back.colorOpacity).toBe(0)
    expect(planesAt({ timings }, 3).back.colorOpacity).toBe(50)
    expect(planesAt({ timings }, 6).back.colorOpacity).toBe(200)
    expect(planesAt({ timings }, 20).back.colorOpacity).toBe(200)
    expect(planesAt({ timings }, 20).back.color).toEqual([10, 20, 30, 255])
    expect(planesAt({ timings }, 20).front.colorOpacity).toBe(0)
  })

  it('brings each step of a change within range, not its target', () => {
    const beyond: AnimationTiming = { ...fadeIn, opacity: 400 }
    expect(planesAt({ timings: [black, beyond] }, 3).back.colorOpacity).toBe(100)
    expect(planesAt({ timings: [black, beyond] }, 5).back.colorOpacity).toBe(255)
  })

  it('starts a later change from where the earlier one left the plane', () => {
    const timings = [black, fadeIn, { ...fadeIn, frame: 8, opacity: 0, over: 2 }]
    expect(planesAt({ timings }, 9).back.colorOpacity).toBe(100)
    expect(planesAt({ timings }, 10).back.colorOpacity).toBe(0)
  })

  it('tiles a picture shifted by where it is set, and moves it the way Essentials does', () => {
    const picture: AnimationTiming = { frame: 0, kind: 'set', plane: 'front', picture: 'made-up bg', x: 10, y: 0, opacity: 255, color: [0, 0, 0, 0] }
    const move: AnimationTiming = { frame: 1, kind: 'change', plane: 'front', x: 30, y: null, opacity: null, color: [null, null, null, null], over: 2 }
    expect(planesAt({ timings: [picture] }, 0).front).toMatchObject({ picture: 'made-up bg', x: -10, pictureOpacity: 255, colorOpacity: 0 })
    // From x −10 (Essentials' ox) towards 30: −10 − (30 − (−10)) × fraction.
    expect(planesAt({ timings: [picture, move] }, 2).front.x).toBe(-30)
    expect(planesAt({ timings: [picture, move] }, 3).front.x).toBe(-50)
  })

  it('setting a picture puts out the colour, and setting a colour takes the picture away', () => {
    const picture: AnimationTiming = { frame: 0, kind: 'set', plane: 'back', picture: 'made-up bg', x: 0, y: 0, opacity: 255, color: [0, 0, 0, 0] }
    expect(planesAt({ timings: [{ ...black, opacity: 100 }, { ...picture, frame: 1 }] }, 1).back).toMatchObject({ picture: 'made-up bg', colorOpacity: 0 })
    expect(planesAt({ timings: [picture, { ...black, frame: 1, opacity: 100 }] }, 1).back).toMatchObject({ picture: null, pictureOpacity: 0, colorOpacity: 100 })
  })
})
