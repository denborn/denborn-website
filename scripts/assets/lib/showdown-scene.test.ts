import { describe, expect, it } from 'vitest'
import { type PictureVariant, ShowdownScene, filteredPixels } from './showdown-scene.ts'

const ball: PictureVariant = { picture: { id: 'made-up', w: 100, h: 100 }, filter: '' }

describe("Showdown's scene, recorded and sampled", () => {
  it('stands its two Pokémon where Essentials stands the user and the target', () => {
    const [frame] = new ShowdownScene().sample([], 'sheet', []).frames
    expect(frame?.find((cell) => cell.slot === 0)).toMatchObject({ x: 128, y: 224, pattern: -1, focus: 3 })
    expect(frame?.find((cell) => cell.slot === 1)).toMatchObject({ x: 384, y: 96, pattern: -2, focus: 3 })
  })

  it('hides a picture until its start, moves it to its end, then fades it', () => {
    const scene = new ShowdownScene()
    const effect = scene.showEffect(ball, { x: 0, y: 0, z: 0, time: 100 }, { x: 0, y: 0, z: 200, time: 300 }, 'linear', 'fade')
    const opacity = (time: number) => scene.at(time).find((each) => each.element === effect)?.box.opacity
    expect(opacity(50)).toBe(0)
    expect(opacity(150)).toBe(1)
    // Shown by a step of 1 ms queued before its move, as Showdown does: everything after it comes 1 ms later.
    expect(opacity(351)).toBeCloseTo(0.5)
    expect(opacity(401)).toBe(0)
    expect(scene.length()).toBe(401)
  })

  it('queues a chain of moves on one picture, one after the other, and bursts it at the end', () => {
    const scene = new ShowdownScene()
    const first = scene.showEffect(ball, { x: 0, scale: 1, time: 0 }, { x: 100, time: 100 }, 'linear')
    scene.animateEffect(first, { x: 100, time: 0 }, { x: 200, time: 100 }, 'linear', 'explode')
    expect(scene.length()).toBe(400)
    const left = (time: number) => scene.at(time).find((each) => each.element === first)?.box
    expect(left(100)?.left).toBeLessThan(left(150)?.left ?? 0)
    expect(left(400)?.opacity).toBe(0)
  })

  it("moves a Pokémon after its delay, but sets at once a move of no time, as jQuery's css does", () => {
    const scene = new ShowdownScene()
    scene.defender.delay(400)
    scene.defender.anim({ y: scene.defender.y - 30, time: 0 })
    scene.defender.anim({ time: 200 })
    const defender = (time: number) => scene.at(time)[1]?.box
    // Set at once, from the start: lower on the screen than it rests.
    expect(defender(0)?.top).toBeGreaterThan(defender(600)?.top ?? 0)
    expect(defender(600)?.top).toBe(scene.at(10_000)[1]?.box.top)
  })

  it('plays its sounds at their frames', () => {
    const data = new ShowdownScene().sample([], 'sheet', [{ at: 720, sound: 'made-up-hit', volume: 100, pitch: 100 }])
    expect(data.timings).toEqual([{ frame: 14, kind: 'sound', sound: 'made-up-hit', volume: 100, pitch: 100 }])
  })
})

describe("CSS's filters, laid on a picture once", () => {
  const pixel = (r: number, g: number, b: number) => Uint8Array.from([r, g, b, 200])
  it('brightens, greys and turns colours as CSS does, keeping alpha', () => {
    expect([...filteredPixels(pixel(100, 50, 200), 'brightness(1.5)')]).toEqual([150, 75, 255, 200])
    const grey = [...filteredPixels(pixel(255, 0, 0), 'saturate(0)')]
    expect(grey[0]).toBe(grey[1])
    expect(grey[1]).toBe(grey[2])
    expect([...filteredPixels(pixel(10, 120, 240), 'hue-rotate(0deg)')]).toEqual([10, 120, 240, 200])
  })

  it('stops on a filter it does not know', () => {
    expect(() => filteredPixels(pixel(0, 0, 0), 'blur(2px)')).toThrow(/does not know/)
  })
})
