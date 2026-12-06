import { describe, expect, it } from 'vitest'
import { shownWeather } from './weather'

describe('the weather shown (decisions 514, 521)', () => {
  it('shows the engine’s weather while one holds, over the encounter’s', () => {
    expect(shownWeather('raindance', 'fog')).toBe('rain')
    expect(shownWeather('snowscape', undefined)).toBe('snow')
  })

  it('falls back on the encounter’s weather, then a clear sky', () => {
    expect(shownWeather(undefined, 'fog')).toBe('fog')
    expect(shownWeather(undefined, undefined)).toBe('clear')
  })

  it('shows the encounter’s weather under a weather the scene has no picture for', () => {
    expect(shownWeather('unknown-weather', 'hail')).toBe('hail')
  })
})
