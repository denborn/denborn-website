import { POUR, POUR_OPENING, clearingAt, pouringAt, toneOf } from './pour'

/** The den light's pinks, from its middle to its sides: the tokens. */
const TONES = ['--dn-den-light-0', '--dn-den-light-1', '--dn-den-light-2', '--dn-den-light-3'] as const

/** A square is this many of the sheet's pixels a side: half a square, and the lift of half a square, are whole pixels of it. */
const DOT = 4
const HALF = DOT / 2
/** A half square stands in the middle of its place. */
const INSET = (DOT - HALF) / 2

/** The sheet the light is drawn on: the frame gives a bottom screen one this size, stretched over the screen with hard pixels. */
export const POUR_SHEET = { width: POUR.columns * DOT, height: POUR.rows * DOT } as const

/** Whether the light pours over a screen that goes, or breaks up over the one that came. */
export type PourWay = 'closing' | 'opening'

/**
 * Plays the den's light on a screen's sheet (decision 377), as `pour.ts` has
 * it at each moment. `closing`: it pours down and is left whole over the
 * screen, which is then taken away. `opening`: it is whole at once, before
 * the screen is first painted, then breaks up, and the sheet is left clear.
 * It resolves when it is over. With no way to draw, it is over at once.
 */
export function pourOver(sheet: HTMLCanvasElement, way: PourWay): Promise<void> {
  const context = sheet.getContext('2d')
  if (!context) return Promise.resolve()
  const style = getComputedStyle(sheet)
  const pinks = TONES.map((token) => style.getPropertyValue(token).trim())
  const pinkOf = (column: number): string => pinks[toneOf(column)] ?? ''
  const paint = (elapsed: number): void => {
    context.clearRect(0, 0, sheet.width, sheet.height)
    for (let row = 0; row < POUR.rows; row++) {
      for (let column = 0; column < POUR.columns; column++) {
        const x = column * DOT
        const y = row * DOT
        if (way === 'closing') {
          const square = pouringAt(column, row, elapsed)
          if (square === undefined) continue
          // The foremost of a column is half a square of the palest pink: the light's bright edge.
          context.fillStyle = square === 'front' ? (pinks[0] ?? '') : pinkOf(column)
          if (square === 'front') context.fillRect(x + INSET, y, HALF, HALF)
          else context.fillRect(x, y, DOT, DOT)
        } else {
          const square = clearingAt(column, row, elapsed)
          if (square === undefined) continue
          context.fillStyle = pinkOf(column)
          // One that has let go is half a square, half a square higher: on its way back up.
          if (square === 'lifted') context.fillRect(x + INSET, y + INSET - HALF, HALF, HALF)
          else context.fillRect(x, y, DOT, DOT)
        }
      }
    }
  }
  const length = way === 'closing' ? POUR.fall : POUR_OPENING
  const began = performance.now()
  paint(0)
  return new Promise((resolve) => {
    const frames = window.setInterval(() => {
      const elapsed = performance.now() - began
      // A screen taken away meanwhile has nothing left to draw on.
      if (elapsed < length && sheet.isConnected) {
        paint(elapsed)
        return
      }
      window.clearInterval(frames)
      // Poured, it stays whole until its screen is taken away. Broken up, the sheet is clear again.
      paint(length)
      resolve()
    }, POUR.frame)
  })
}
