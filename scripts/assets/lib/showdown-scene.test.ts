import { describe, expect, it } from 'vitest'
import { pixelAt } from './png.ts'
import { type PictureVariant, ShowdownScene, filteredPixels, gradientPicture, readBackground } from './showdown-scene.ts'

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

  it('draws a copy of the user as large as it stands at rest, at its place', () => {
    const scene = new ShowdownScene()
    scene.showEffect(scene.attacker.sp, { x: 0, y: 0, z: 0, time: 0 }, { y: 50, time: 200 }, 'linear')
    const [first] = scene.sample([], 'sheet', []).frames
    expect(first?.find((cell) => cell.slot === 2)).toMatchObject({ x: 128, y: 224, pattern: -1, zoomX: 100, zoomY: 100 })
  })

  it('draws a picture larger than a square of the sheet smaller in it, and as large on the screen', () => {
    const tall: PictureVariant = { picture: { id: 'made-up-tall', w: 40, h: 384 }, filter: '' }
    const plain: PictureVariant = { picture: { id: 'made-up-plain', w: 40, h: 192 }, filter: '' }
    const zoomOf = (variant: PictureVariant) => {
      const scene = new ShowdownScene()
      scene.showEffect(variant, { x: 0, y: 0, z: 100, time: 0 }, { time: 100 }, 'linear')
      return scene.sample([variant], 'sheet', []).frames[0]?.find((cell) => cell.slot === 2)?.zoomY ?? 0
    }
    // Drawn at half its size in the square, it is zoomed twice as much as one that fits.
    expect(zoomOf(tall)).toBeCloseTo(2 * zoomOf(plain), 6)
  })

  it('lays its backgrounds on the back plane, faded in and out, one taking the plane from another at its opacity', () => {
    const scene = new ShowdownScene()
    scene.backgroundEffect('#000000', 800, 0.7)
    scene.backgroundEffect('#ffffff', 200, 0.5, 700)
    const timings = scene.sample([], 'sheet', []).timings
    expect(timings).toEqual([
      { frame: 0, kind: 'set', plane: 'back', picture: null, x: 0, y: 0, opacity: 0, color: [0, 0, 0, 255] },
      { frame: 0, kind: 'change', plane: 'back', x: null, y: null, opacity: 179, color: [null, null, null, null], over: 5 },
      // The white comes while the black shows: it takes the plane at the black's opacity, and the black's end is left to it.
      { frame: 14, kind: 'set', plane: 'back', picture: null, x: 0, y: 0, opacity: 179, color: [255, 255, 255, 255] },
      { frame: 14, kind: 'change', plane: 'back', x: null, y: null, opacity: 128, color: [null, null, null, null], over: 5 },
      { frame: 18, kind: 'change', plane: 'back', x: null, y: null, opacity: 0, color: [null, null, null, null], over: 5 },
    ])
    expect(scene.length()).toBe(1150)
  })

  it('plays its sounds at their frames', () => {
    const data = new ShowdownScene().sample([], 'sheet', [{ at: 720, sound: 'made-up-hit', volume: 100, pitch: 100 }])
    expect(data.timings).toEqual([{ frame: 14, kind: 'sound', sound: 'made-up-hit', volume: 100, pitch: 100 }])
  })
})

describe("Showdown's backgrounds, read", () => {
  it('reads a colour and a gradient, its closing bracket missing or not', () => {
    expect(readBackground('#FF99FF')).toEqual({ colour: [255, 153, 255] })
    expect(readBackground('linear-gradient(#390000 30%, #B84038)')).toEqual({ from: [0x39, 0, 0], until: 0.3, to: [0xb8, 0x40, 0x38] })
    expect(readBackground('linear-gradient(#440044 30%, #000000')).toEqual({ from: [0x44, 0, 0x44], until: 0.3, to: [0, 0, 0] })
  })

  it('draws a gradient as CSS does: one colour to its stop, then towards the other', () => {
    const picture = gradientPicture({ from: [0, 0, 0], until: 0.5, to: [200, 100, 0] }, 4)
    expect([0, 1, 2, 3].map((y) => pixelAt(picture, 0, y))).toEqual([
      [0, 0, 0, 255],
      [0, 0, 0, 255],
      [50, 25, 0, 255],
      [150, 75, 0, 255],
    ])
  })

  it('stops on a background it does not know', () => {
    expect(() => readBackground('url(fx/bg-made-up.png)')).toThrow(/does not know/)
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
