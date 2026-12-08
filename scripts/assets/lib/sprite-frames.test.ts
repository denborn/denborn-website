import { describe, expect, it } from 'vitest'
import { gifBytes } from './gif.ts'
import { readGif } from './gif-read.ts'
import { blank, setPixel } from './png.ts'
import { type PointSource, drawnBox, formNames, gamesForm, layStrip, metricsFor, namePackPicture, opaqueBox, packFrameOf, packGap, pointOf, readMetrics, sameShare, squareLead, unionOf } from './sprite-frames.ts'

const SOLID = [10, 20, 30, 255] as const

describe('opaqueBox and unionOf', () => {
  it('finds the box of what is drawn, and nothing in a clear picture', () => {
    const picture = blank(6, 5)
    setPixel(picture, 1, 2, SOLID)
    setPixel(picture, 4, 3, SOLID)
    expect(opaqueBox(picture.pixels, 6, 5)).toEqual({ x: 1, y: 2, width: 4, height: 2 })
    expect(opaqueBox(blank(3, 3).pixels, 3, 3)).toBeUndefined()
  })

  it('holds every box given, leaving out the empty ones', () => {
    expect(unionOf([{ x: 2, y: 1, width: 2, height: 2 }, undefined, { x: 0, y: 4, width: 1, height: 1 }])).toEqual({ x: 0, y: 1, width: 4, height: 4 })
    expect(unionOf([undefined])).toBeUndefined()
  })
})

describe('gamesForm', () => {
  it("is a form's place among its species' forms, and none for a form outside them", () => {
    const order = ['Mew', 'Mew-Shadow', 'Mew-Bright']
    expect(gamesForm(order, 'Mew')).toBe(0)
    expect(gamesForm(order, 'Mew-Bright')).toBe(2)
    expect(gamesForm(order, 'Mew-Giant')).toBeUndefined()
  })
})

describe('drawnBox', () => {
  it('is where any frame of an animation draws', () => {
    const first = blank(5, 4)
    setPixel(first, 1, 1, SOLID)
    const second = blank(5, 4)
    setPixel(second, 3, 2, SOLID)
    expect(drawnBox(readGif(gifBytes(5, 4, [{ pixels: first.pixels, delay: 1 }, { pixels: second.pixels, delay: 1 }]), 'made up'))).toEqual({ x: 1, y: 1, width: 3, height: 2 })
  })
})

describe('packFrameOf and squareLead', () => {
  it('reads the square frame of a strip and the box its frames draw in', () => {
    // Two frames of 6 by 6: a drawing 2 wide and 4 tall that moves one pixel across.
    const strip = blank(12, 6)
    for (let y = 1; y < 5; y++) {
      setPixel(strip, 2, y, SOLID)
      setPixel(strip, 6 + 3, y, SOLID)
    }
    const frame = packFrameOf(strip, 'made up')
    expect(frame).toEqual({ frames: 2, side: 6, box: { x: 2, y: 1, width: 2, height: 4 } })
    expect(squareLead(frame)).toEqual({ longerSide: false, centredAcross: true, centredDown: true })
  })

  it('tells a box set off the middle of a square as large as its longer side', () => {
    expect(squareLead({ frames: 1, side: 10, box: { x: 0, y: 0, width: 10, height: 6 } })).toEqual({ longerSide: true, centredAcross: true, centredDown: false })
  })
})

describe('sameShare', () => {
  it('is the share of the drawn pixels drawn in both in one colour', () => {
    const a = blank(2, 2)
    const b = blank(2, 2)
    setPixel(a, 0, 0, SOLID)
    setPixel(b, 0, 0, SOLID)
    setPixel(a, 1, 1, SOLID)
    setPixel(b, 1, 1, [9, 9, 9, 255])
    setPixel(b, 1, 0, SOLID)
    expect(sameShare(a, b)).toBeCloseTo(1 / 3)
    expect(sameShare(a, blank(3, 2))).toBeUndefined()
  })
})

describe('readMetrics and metricsFor', () => {
  const files = [
    { name: 'one.txt', text: '[ALPHA]\nBackSprite = 4,2\nFrontSprite = 0,2\nShadowSprite = 1,4,3\n#----\n[ALPHA,1]\nBackSprite = -9,41\nFrontSprite = 5,7,1\nShadowSize = 3\n[BETA]\nFrontSprite = 1,1\n' },
    { name: 'two.txt', text: '[ALPHA,,female]\r\nBackSprite = 1,1\r\nFrontSprite = 2,2\r\n[BETA]\nFrontSprite = 3,3\n' },
  ]

  it("reads each section's numbers, the plugin's own where one is left out", () => {
    const { sections, twice, problems } = readMetrics(files)
    expect(sections.get('ALPHA')).toEqual({ back: { x: 4, y: 2 }, front: { x: 0, y: 2 }, shadow: { x: 1, backY: 4, frontY: 3 }, shadowSize: 1, file: 'one.txt' })
    expect(sections.get('ALPHA,1')).toMatchObject({ front: { x: 5, y: 7, scale: 1 }, shadow: { x: 0, backY: 0, frontY: 0 }, shadowSize: 3 })
    expect(sections.get('BETA')).toMatchObject({ front: { x: 3, y: 3 }, file: 'two.txt' })
    expect(twice).toEqual(['BETA (one.txt and two.txt)'])
    expect(problems).toEqual([])
  })

  it('finds a picture its own section, else its species, never a male form for a female one', () => {
    const { sections } = readMetrics(files)
    expect(metricsFor(sections, 'ALPHA', 1, false).from).toBe('ALPHA,1')
    expect(metricsFor(sections, 'ALPHA', 0, true).from).toBe('ALPHA,,female')
    expect(metricsFor(sections, 'ALPHA', 1, true).from).toBe('ALPHA')
    expect(metricsFor(sections, 'ALPHA', 2, false).from).toBe('ALPHA')
    expect(metricsFor(sections, 'GAMMA', 0, false)).toEqual({ metrics: undefined, from: undefined })
  })
})

describe('layStrip', () => {
  /** A strip of two square frames of 6, a drawing 2 wide and 3 tall moving one pixel across. */
  function strip(): ReturnType<typeof blank> {
    const picture = blank(12, 6)
    for (let y = 2; y < 5; y++) {
      setPixel(picture, 1, y, SOLID)
      setPixel(picture, 2, y, SOLID)
      setPixel(picture, 6 + 2, y, SOLID)
      setPixel(picture, 6 + 3, y, SOLID)
    }
    setPixel(picture, 6 + 2, 1, SOLID)
    return picture
  }

  it('finds the frame whose drawn pixels are those of the other picture, and the square’s bottom middle in it', () => {
    // The second frame's drawing (2 wide, 4 tall with its top pixel), cut to its box as Showdown cuts: the square's corner is 2 left and 1 up of it.
    const other = blank(2, 4)
    for (let y = 1; y < 4; y++) {
      setPixel(other, 0, y, SOLID)
      setPixel(other, 1, y, SOLID)
    }
    setPixel(other, 0, 0, SOLID)
    expect(layStrip(other, strip(), 'made up')).toEqual({ hold: { x: -2 + 3, y: -1 + 6 }, frame: 1 })
  })

  it('finds nothing where no frame is that drawing', () => {
    const other = blank(3, 3)
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) setPixel(other, x, y, SOLID)
    expect(layStrip(other, strip(), 'made up')).toBeUndefined()
  })
})

describe('packGap and pointOf', () => {
  // Two made-up pictures the games and the pack both place, from the front (scale 1): the pack's offset less the gap is 2 across and 4 down for both.
  const both: PointSource[] = [
    { side: 'front', games: { x: 10, y: 20 }, pack: { hold: { x: 12, y: 21 }, offset: { x: 4, y: 5 } } },
    { side: 'front', games: { x: 5, y: 9 }, pack: { hold: { x: 5, y: 9 }, offset: { x: 2, y: 4 } } },
  ]

  it('is the median of the pack’s offsets less the gap to the games’ origin, a side', () => {
    expect(packGap(both)).toEqual({ front: { x: 2, y: 4, count: 2 }, back: { x: 0, y: 0, count: 0 } })
  })

  it('holds a picture by the games’ origin where they have it, else by the pack’s numbers brought onto it', () => {
    const gap = packGap(both)
    expect(pointOf({ side: 'front', games: { x: 7, y: 8 }, pack: { hold: { x: 0, y: 0 }, offset: { x: 0, y: 0 } } }, gap)).toEqual({ x: 7, y: 8, from: 'games' })
    // The pack alone: its hold, moved back by its offset less the gap (5 − 2 across, 6 − 4 down).
    expect(pointOf({ side: 'front', pack: { hold: { x: 30, y: 40 }, offset: { x: 5, y: 6 } } }, gap)).toEqual({ x: 27, y: 38, from: 'pack' })
    // From behind the pack draws at 1.5: a DS pixel of offset is two thirds of a pixel of the picture.
    expect(pointOf({ side: 'back', pack: { hold: { x: 30, y: 40 }, offset: { x: 3, y: 6 } } }, gap)).toEqual({ x: 28, y: 36, from: 'pack' })
    expect(pointOf({ side: 'front' }, gap)).toBeUndefined()
  })
})

describe('namePackPicture', () => {
  const essentials = {
    v21: formNames(
      '[ALPHA]\nFormName = Curly Form\n[BETA]\nName = Beta\n[GAMMA]\nName = Gamma\n',
      '[ALPHA,1]\nFormName = Droopy Form\n[ALPHA,3]\nFormName = Mega Alpha (Curly Form)\n[BETA,1]\nFormName = Female\n[GAMMA,1]\nFormName = Alolan\n[GAMMA,2]\nFormName = Large Size\n',
    ),
    v22: new Map(),
  }
  const pictures = new Set(['ALPHA', 'ALPHA_1', 'ALPHA_3', 'BETA', 'BETA_1', 'GAMMA', 'GAMMA_1'])
  const name = (id: string, forme: string, female = false, row?: { name: string; form: number; picture: string }) =>
    namePackPicture({ stem: 'made-up', sprite: { female, forme }, row, id, essentials, has: (picture) => pictures.has(picture) })

  it('takes a row first, then Essentials’ form of that name, never a Mega one', () => {
    expect(name('ALPHA', 'Curly', false, { name: 'ALPHA', form: 1, picture: 'ALPHA_1' }).pictures.map((one) => one.picture)).toEqual(['ALPHA_1'])
    expect(name('ALPHA', 'Curly').pictures).toEqual([{ picture: 'ALPHA', name: 'ALPHA', form: 0, female: false, essentials: { tag: 'v21.1', formName: 'Curly Form' } }])
    expect(name('ALPHA', 'Droopy').pictures.map((one) => one.picture)).toEqual(['ALPHA_1'])
  })

  it('takes a Mega form by Essentials\' Mega name, and that one only (decision 565)', () => {
    expect(name('ALPHA', 'Curly-Mega').pictures).toEqual([{ picture: 'ALPHA_3', name: 'ALPHA', form: 3, female: false, essentials: { tag: 'v21.1', formName: 'Mega Alpha (Curly Form)' } }])
  })

  it('reads a region as Essentials’ adjective, and draws a form with no picture of its own with its species’', () => {
    expect(name('GAMMA', 'Alola').pictures.map((one) => one.picture)).toEqual(['GAMMA_1'])
    expect(name('GAMMA', 'Large').pictures).toEqual([{ picture: 'GAMMA', name: 'GAMMA', form: 2, female: false, essentials: { tag: 'v21.1', formName: 'Large Size' } }])
  })

  it('finds a female with no picture of her own in the form Essentials names "Female", whatever Showdown calls the male', () => {
    expect(name('BETA', 'M', true).pictures.map((one) => [one.picture, one.form, one.female])).toEqual([['BETA_1', 1, false]])
  })

  it('gives every picture of the species for a form Essentials does not name', () => {
    expect(name('ALPHA', 'Stretchy').pictures.map((one) => one.picture).sort()).toEqual(['ALPHA', 'ALPHA_1', 'ALPHA_3'])
  })
})
