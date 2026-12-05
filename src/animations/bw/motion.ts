/**
 * The motion Black and White's battle moves a value by, a Pokémon's place, its
 * scale, a background or the camera (decision 483): jump, step, swing or
 * shake, by steps of the same size each working tick, a working tick every
 * `wait + 1` ticks. Read in the B2W2 decompilation (fuddlesworth/pokebw2 at
 * commit 0d9be105: `BattleViewEffectTool_Move`, `…_CalculationStepVec`) and
 * written anew; none of its code taken. Values are in the games' own units.
 */

export type MotionType = 'jump' | 'step' | 'swing' | 'shake'

/** A motion's type from the games' number: 0 jump, 1 step, 2 swing, 3 shake, 4 scroll (a step to an absolute end). */
export function motionType(code: number): MotionType {
  return code === 0 ? 'jump' : code === 2 ? 'swing' : code === 3 ? 'shake' : 'step'
}

/** A step from `start` to `end` over `frames`: rounded, and never 0 when the two differ (FX_Div). */
function stepOf(start: number, end: number, frames: number): number {
  if (end === start) return 0
  const step = Math.floor(((end - start) * 4096) / (Math.max(1, frames) * 4096) + 0.5)
  return step === 0 ? Math.sign(end - start) : step
}

export class Motion {
  readonly value: number[]
  private readonly start: number[]
  private readonly end: number[]
  private readonly step: number[]
  private waitCounter = 0
  private worked = 0
  private count: number
  private direction = 1
  done = false

  private readonly type: MotionType
  private readonly frames: number
  private readonly wait: number

  /**
   * `end` is where a jump or a step goes; for a swing or a shake, how far it goes each way (the amplitude). `times`
   * is how many swings or shakes.
   */
  constructor(type: MotionType, start: readonly number[], end: readonly number[], frames: number, wait: number, times: number) {
    this.type = type
    this.frames = frames
    this.wait = wait
    this.value = [...start]
    this.start = [...start]
    this.end = type === 'swing' || type === 'shake' ? start.map((value, at) => value + (end[at] ?? 0)) : [...end]
    this.step = type === 'swing' || type === 'shake' ? end.map((amplitude) => stepOf(0, amplitude, frames)) : start.map((value, at) => stepOf(value, end[at] ?? value, frames))
    this.count = type === 'swing' ? 2 * times : type === 'shake' ? 4 * times : 0
    if ((type === 'swing' || type === 'shake') && times === 0) this.count = 0
  }

  /** One tick; the value after it. */
  tick(): readonly number[] {
    if (this.done) return this.value
    if (this.waitCounter > 0) {
      this.waitCounter -= 1
      return this.value
    }
    this.waitCounter = this.wait
    switch (this.type) {
      case 'jump':
        this.value.splice(0, this.value.length, ...this.end)
        this.done = true
        break
      case 'step': {
        let arrived = true
        this.value.forEach((value, at) => {
          const end = this.end[at] ?? value
          const step = this.step[at] ?? 0
          const next = value + step
          const passed = step === 0 || (step > 0 ? next >= end : next <= end)
          this.value[at] = passed ? end : next
          if (!passed) arrived = false
        })
        this.done = arrived
        break
      }
      case 'swing':
      case 'shake': {
        if (this.count <= 0) {
          this.value.splice(0, this.value.length, ...this.start)
          this.done = true
          break
        }
        this.value.forEach((value, at) => {
          this.value[at] = value + (this.step[at] ?? 0) * this.direction
        })
        this.worked += 1
        if (this.worked % Math.max(1, this.frames) === 0) {
          this.count -= 1
          if (this.type === 'swing' || this.count % 2 === 1) this.direction = -this.direction
          if (this.count === 0) {
            this.value.splice(0, this.value.length, ...this.start)
            this.done = true
          }
        }
        break
      }
    }
    return this.value
  }
}
