import { describe, expect, it } from 'vitest'
import { lightAt } from './light'

describe('the light of the hour (decision 522)', () => {
  it('steps at the periods, never blending between them', () => {
    // Spring's periods change at 5, 10, 17 and 20: 9:00 to 11:30 is one period, 11:30 to 12:00 the next.
    expect(lightAt('forest', 9, 0)).toEqual(lightAt('forest', 11, 29))
    expect(lightAt('forest', 11, 29)).not.toEqual(lightAt('forest', 11, 30))
  })

  it('is dimmer at night than at noon, and the same either side of midnight', () => {
    expect(lightAt('forest', 2).strength).toBeLessThan(lightAt('forest', 13).strength)
    expect(lightAt('forest', 23, 30)).toEqual(lightAt('forest', 0, 30))
  })

  it('keeps each place’s season: autumn’s mornings come an hour later than spring’s', () => {
    expect(lightAt('forest', 5, 45)).not.toEqual(lightAt('forest', 4, 59))
    expect(lightAt('autumn', 5, 45)).toEqual(lightAt('autumn', 4, 59))
  })

  it('gives a colour whose largest part is 1', () => {
    for (let hour = 0; hour < 24; hour++) expect(Math.max(...lightAt('desert', hour).colour)).toBe(1)
  })
})
