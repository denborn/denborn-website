import { describe, expect, it } from 'vitest'
import { CUT_IN, awayBy, barFrom, comesFrom, lettersOf, linesOf, panelDelay, titleAt, titleDelay, titleOf } from './cut-in'

describe('a cutscene’s panel (decision 585)', () => {
  it('slides in from its own side of the screen, one in a corner from the left or the right', () => {
    expect(comesFrom('left')).toBe('left')
    expect(comesFrom('bottom')).toBe('bottom')
    expect(comesFrom('top-right')).toBe('right')
    expect(comesFrom('bottom-left')).toBe('left')
  })

  it('is its own width or height away while out of the screen, on that side', () => {
    expect(awayBy('top-right')).toEqual({ x: 1, y: 0 })
    expect(awayBy('left')).toEqual({ x: -1, y: 0 })
    expect(awayBy('bottom')).toEqual({ x: 0, y: 1 })
    expect(awayBy('top')).toEqual({ x: 0, y: -1 })
  })

  it('leaves the bottom of the screen to the title, which goes to the top under a panel that sits there', () => {
    expect(titleAt(['top-right'])).toBe('bottom')
    expect(titleAt(['left'])).toBe('bottom')
    expect(titleAt(['bottom'])).toBe('top')
    expect(titleAt(['bottom-left'])).toBe('top')
  })

  it('with several panels (decision 594), leaves the title the bottom while none sits there, else the top while none sits there, else the bottom', () => {
    expect(titleAt([])).toBe('bottom')
    expect(titleAt(['top-right', 'left'])).toBe('bottom')
    expect(titleAt(['top-right', 'bottom-left'])).toBe('bottom')
    expect(titleAt(['left', 'bottom'])).toBe('top')
    expect(titleAt(['bottom-right', 'bottom-left'])).toBe('top')
  })

  it('come in one after the other, in their order, the title after the last', () => {
    expect(panelDelay(0)).toBe(0)
    expect(panelDelay(2)).toBeCloseTo(2 * CUT_IN.panelAfter)
    expect(titleDelay(1)).toBeCloseTo(CUT_IN.titleAfter)
    expect(titleDelay(3)).toBeCloseTo(CUT_IN.titleAfter + 2 * CUT_IN.panelAfter)
    // With none, the empty panel is the one it comes after.
    expect(titleDelay(0)).toBeCloseTo(CUT_IN.titleAfter)
  })
})

describe('a campaign’s title (decision 592)', () => {
  it('lays a name’s words on lines of so many letters, never breaking a word', () => {
    expect(linesOf('Les Égarés de Denborn', 14)).toEqual(['Les Égarés de', 'Denborn'])
    expect(linesOf('  Night   Shift ', 5)).toEqual(['Night', 'Shift'])
    // A word longer than a line has a line to itself.
    expect(linesOf('An extraordinarily long word', 6)).toEqual(['An', 'extraordinarily', 'long', 'word'])
    expect(linesOf('   ', 10)).toEqual([])
  })

  it('counts an accented letter once, however it is written', () => {
    expect(lettersOf('Égarés')).toHaveLength(6)
    expect(lettersOf('E\u0301gare\u0301s')).toHaveLength(6)
    expect(linesOf('E\u0301gare\u0301s de', 9)).toHaveLength(1)
  })

  it('has one bar for a short name, and more bars of smaller letters for a long one, every word kept', () => {
    expect(titleOf('Kanto').lines).toEqual(['Kanto'])
    const longest = 'La très longue campagne des héros oubliés du val perdu'
    const long = titleOf(longest)
    expect(long.lines.length).toBeGreaterThan(1)
    expect(long.lines.length).toBeLessThanOrEqual(4)
    expect(long.lines.join(' ')).toBe(longest)
    expect(long.size).toBeLessThan(titleOf('Les Égarés de Denborn').size)
    expect(titleOf('Les Égarés de Denborn').size).toBeLessThan(titleOf('Kanto').size)
  })

  it('shoots its bars in from the left and from the right by turns', () => {
    expect([0, 1, 2, 3].map(barFrom)).toEqual(['left', 'right', 'left', 'right'])
  })
})
