import { describe, expect, it } from 'vitest'
import { animationSpeeds, cropped, delayOf, essentialsFormName, framesOf, roundedAlpha, sameForm, speedsOf, stripGif } from './pack.ts'
import { type Picture, blank, setPixel } from './png.ts'

/** A made-up strip of `count` square frames of `size`, each with one pixel drawn where `at` says. */
function strip(size: number, count: number, at: (frame: number) => [number, number]): Picture {
  const picture = blank(size * count, size)
  for (let frame = 0; frame < count; frame++) {
    const [x, y] = at(frame)
    setPixel(picture, frame * size + x, y, [200, 10, 10, 255])
  }
  return picture
}

describe('how fast the pack\'s pictures play', () => {
  const metrics = [
    { name: 'main', text: '[PUP]\nBackSprite = 1,2\nAnimationSpeed = 3,1\n#---\n[PUP,1]\nAnimationSpeed = 0\n[PUP,,female]\nAnimationSpeed = 2\n' },
    { name: 'more', text: '[HOUND]\nFrontSprite = 0,0\n' },
  ]

  it('reads the back\'s speed first, one number for both, and each picture\'s own key before its Pokémon\'s', () => {
    const { speeds, problems } = animationSpeeds(metrics)
    expect(problems).toEqual([])
    expect(speedsOf(speeds, 'PUP', 0, false)).toEqual({ back: 3, front: 1 })
    expect(speedsOf(speeds, 'PUP', 1, false)).toEqual({ back: 0, front: 0 })
    expect(speedsOf(speeds, 'PUP', 0, true)).toEqual({ back: 2, front: 2 })
    // A form or a female picture the metrics say nothing of plays as its Pokémon; a Pokémon they say nothing of, at 2.
    expect(speedsOf(speeds, 'PUP', 2, false)).toEqual({ back: 3, front: 1 })
    expect(speedsOf(speeds, 'HOUND', 0, false)).toEqual({ back: 2, front: 2 })
  })

  it('stops on a Pokémon two metrics files give two speeds', () => {
    expect(animationSpeeds([...metrics, { name: 'other', text: '[PUP]\nAnimationSpeed = 2\n' }]).problems).toHaveLength(1)
  })

  it('shows a frame as the plugin does, at the first of its 60 draws a second past its delay', () => {
    // 45, 90 and 135 milliseconds by the plugin's rule.
    expect([1, 2, 3].map(delayOf)).toEqual([5, 10, 15])
    expect(delayOf(0)).toBeUndefined()
  })
})

describe('a strip of the pack as a battle sprite', () => {
  it('is cut into its square frames, and stops on a strip that is not a row of them', () => {
    expect(framesOf(strip(4, 3, () => [0, 0]), 'pup')).toHaveLength(3)
    expect(() => framesOf(blank(10, 4), 'pup')).toThrow()
  })

  it('is cropped to the box all its frames share: no empty row under its feet', () => {
    const frames = framesOf(strip(10, 2, (frame) => (frame === 0 ? [2, 3] : [5, 6])), 'pup')
    const [first] = cropped(frames, 'pup')
    expect(first).toMatchObject({ width: 4, height: 4 })
    expect(() => cropped([blank(3, 3)], 'pup')).toThrow()
  })

  it('becomes the same GIF from the same strip, and a still picture\'s first frame only', () => {
    const moving = strip(6, 3, (frame) => [frame, frame])
    expect(stripGif(moving, 2, 'pup')).toEqual(stripGif(moving, 2, 'pup'))
    expect(stripGif(moving, 0, 'pup').length).toBeLessThan(stripGif(moving, 2, 'pup').length)
  })
})

describe('which form a picture of the pack is', () => {
  const pokemon = '[PUP]\nName = Pup\nFormName = Small Size\n#---\n[HOUND]\nName = Hound\n'
  const forms = '[PUP,1]\nFormName = Average Size\n#---\n[PUP,2]\nFormName = Large Size\n'

  it('is named by Essentials\' own data, form 0 in its list of Pokémon and the others in its list of forms', () => {
    expect(essentialsFormName(pokemon, forms, 'PUP', 0)).toBe('Small Size')
    expect(essentialsFormName(pokemon, forms, 'PUP', 1)).toBe('Average Size')
    expect(essentialsFormName(pokemon, forms, 'HOUND', 0)).toBeUndefined()
    expect(essentialsFormName(pokemon, forms, 'PUP', 7)).toBeUndefined()
  })

  it('is the form the engine plays when every word of Showdown\'s name of it is in Essentials\'', () => {
    expect(sameForm('Single-Strike', 'Single Strike Style')).toBe(true)
    expect(sameForm('M', 'Male')).toBe(true)
    expect(sameForm('', undefined)).toBe(true)
    expect(sameForm('Average', 'Small Size')).toBe(false)
    expect(sameForm('Three', 'Family of Four')).toBe(false)
  })
})

describe('a half transparent pixel of the pack', () => {
  it('is made clear under half and solid from half, and counted', () => {
    const picture = { width: 3, height: 1, pixels: new Uint8Array([1, 2, 3, 0, 4, 5, 6, 9, 7, 8, 9, 250]) }
    const { picture: shown, rounded } = roundedAlpha(picture)
    expect([...shown.pixels].filter((_, at) => at % 4 === 3)).toEqual([0, 0, 255])
    expect(rounded).toBe(2)
    expect(picture.pixels[7]).toBe(9)
  })
})
