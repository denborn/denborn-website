import { describe, expect, it } from 'vitest'
import { type SoundChoices, gainOf, pickMute, pickVolume, speakerBars } from './volume'

const all = (volume: SoundChoices['volumes']['music'], mute: SoundChoices['mute'] = 'heard'): SoundChoices => ({
  mute,
  volumes: { music: volume, effects: volume, cries: volume, interface: volume },
})

describe('how loud each kind of sound is', () => {
  it('starts heard and at its loudest for someone new, and keeps what was chosen', () => {
    expect(pickMute(null)).toBe('heard')
    expect(pickVolume(null)).toBe('10')
    expect(pickMute('muted')).toBe('muted')
    expect(pickVolume('3')).toBe('3')
    expect(pickVolume('11')).toBe('10')
    expect(pickMute('loud')).toBe('heard')
  })

  it('is silent at 0, whole at 10, and quieter at each step down', () => {
    expect(gainOf('music', all('0'))).toBe(0)
    expect(gainOf('music', all('10'))).toBe(1)
    const steps = (['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] as const).map((volume) => gainOf('effects', all(volume)))
    for (let step = 1; step < steps.length; step++) expect(steps[step]).toBeGreaterThan(steps[step - 1] ?? Infinity)
    expect(steps[0]).toBeGreaterThan(0)
  })

  it('takes every kind at its own volume, and the mute silences them all', () => {
    const choices: SoundChoices = { mute: 'heard', volumes: { music: '10', effects: '0', cries: '5', interface: '10' } }
    expect(gainOf('music', choices)).toBe(1)
    expect(gainOf('effects', choices)).toBe(0)
    expect(gainOf('cries', choices)).toBeLessThan(1)
    for (const kind of ['music', 'effects', 'cries', 'interface'] as const) expect(gainOf(kind, { ...choices, mute: 'muted' })).toBe(0)
  })

  it('shows the music’s volume as a speaker of one, two or three bars, slashed when it is not heard (decision 461)', () => {
    expect((['0', '1', '3', '4', '6', '7', '10'] as const).map((volume) => speakerBars(all(volume)))).toEqual([0, 1, 1, 2, 2, 3, 3])
    expect(speakerBars(all('10', 'muted'))).toBe(0)
    expect(speakerBars({ mute: 'heard', volumes: { music: '8', effects: '0', cries: '0', interface: '0' } })).toBe(3)
  })
})
