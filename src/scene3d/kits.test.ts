import { describe, expect, it } from 'vitest'
import { kitUrl, modelOf } from './kits'

describe('a model as a place names it (decision 549)', () => {
  it('is the nature kit’s when its name is bare, as every place first named its models', () => {
    expect(modelOf('Rock_Medium_1')).toEqual({ kit: 'megakit', name: 'Rock_Medium_1' })
  })

  it('is another kit’s when named kit/model, served from that kit’s own folder', () => {
    expect(modelOf('city/Brick_Column_Small')).toEqual({ kit: 'city', name: 'Brick_Column_Small' })
    expect(kitUrl(modelOf('scifi-essentials/Crate').kit)).toBe('/scenes/scifi-essentials/')
  })

  it('is refused when its kit is none the scene knows', () => {
    expect(() => modelOf('spaceship/Hull')).toThrow('of no kit the scene knows')
  })
})
