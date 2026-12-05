import { describe, expect, it } from 'vitest'
import { pickBattleAnimations } from './battle-animations'

describe('a fight’s animations, the Battle scene choice', () => {
  it('is as the device kept it, and on when it kept nothing or something else', () => {
    expect(pickBattleAnimations('off')).toBe('off')
    expect(pickBattleAnimations('on')).toBe('on')
    expect(pickBattleAnimations(null)).toBe('on')
    expect(pickBattleAnimations('sometimes')).toBe('on')
  })
})
