import { describe, expect, it } from 'vitest'
import { answers } from './plain'

describe('a name as a search finds it', () => {
  it('is found without its accents or capitals', () => {
    expect(answers('Mélofée', 'melo')).toBe(true)
    expect(answers('Mélofée', 'mela')).toBe(false)
  })

  it('is found by the apostrophe a keyboard types, for the one printed in its name', () => {
    expect(answers('Sac d’aventurier', "sac d'a")).toBe(true)
    expect(answers("Sac d'aventurier", 'sac d’a')).toBe(true)
  })
})
