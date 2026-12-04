import { describe, expect, it } from 'vitest'
import { boxScale, fitScale, snapScale } from './pixel'

describe('sprite scale', () => {
  it('keeps the size asked for when it already falls on whole device pixels', () => {
    expect(snapScale(1, 2, 1)).toBe(2)
    expect(snapScale(2, 1.5, 2)).toBe(3)
  })

  it('moves to the nearest whole number of device pixels otherwise', () => {
    // A phone 393 px wide with 3 device pixels per CSS pixel: 4.6 device pixels wanted, 5 given.
    expect(snapScale(1, 393 / 256, 3) * 3).toBe(5)
    // The same screen at 2.625 device pixels per CSS pixel (many Android phones).
    expect(snapScale(1, 412 / 256, 2.625) * 2.625).toBe(4)
  })

  it('never goes below one device pixel', () => {
    expect(snapScale(0.1, 1, 2)).toBe(0.5)
  })

  it('treats an unknown pixel ratio as 1', () => {
    expect(snapScale(1, 2.4, 0)).toBe(2)
    expect(snapScale(1, 2.4, Number.NaN)).toBe(2)
  })
})

describe('a drawing that may not be wider than a width', () => {
  it('is drawn at the size asked for when it is narrow enough, and when it is just as wide as it may be', () => {
    expect(fitScale(0.8, 20, 27)).toBe(0.8)
    expect(fitScale(0.5, 54, 27)).toBe(0.5)
  })

  it('is drawn smaller when it would be wider: as wide as it may be', () => {
    expect(fitScale(0.8, 54, 27) * 54).toBe(27)
  })
})

describe('a drawing kept inside its box', () => {
  it('keeps its scale when it fits, and is drawn smaller by its larger side when it does not, its proportions kept', () => {
    expect(boxScale(1, { width: 80, height: 60 }, { width: 96, height: 96 })).toBe(1)
    expect(boxScale(1, { width: 192, height: 120 }, { width: 96, height: 96 })).toBe(0.5)
    expect(boxScale(2, { width: 40, height: 120 }, { width: 120, height: 120 })).toBe(1)
  })
})
