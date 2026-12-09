import { useEffect, useMemo, useRef, useState } from 'react'
import type { PlayerFight } from '../../shared/protocol/battle'
import { type RoundScript, type Step, isAnimationOnly, isBand, roundScript } from './round-script'

/** How long each step of a round stays, by the text speed chosen in the Options (decision 155). */
export interface Pace {
  /** A step that says something. */
  saidMs: number
  /** A step that only moves something. */
  quietMs: number
}

export interface Playback {
  script: RoundScript
  /** How many steps have been told; the one being told is the next. */
  told: number
  /** True while steps are left to tell. */
  playing: boolean
  /** The step being told. */
  step: Step | undefined
  /** Goes on to the next step now. */
  advance: () => void
  /** Goes straight to the round's end. */
  skip: () => void
}

/**
 * The round that was just played, told step by step before its result shows
 * (decisions 91 and 155). A fight met in its course is shown as it stands; one
 * that begins tells what happened as the Pokémon entered. Each step stays for
 * as long as the pace says, unless it is advanced or skipped.
 */
/** The steps told: those that only play an animation are left out when animations are off (decisions 473 and 476). */
export function scriptTold(script: RoundScript, animations: boolean): RoundScript {
  return animations ? script : { ...script, steps: script.steps.filter((step) => !isAnimationOnly(step)) }
}

export function usePlayback(last: PlayerFight['last'], say: (key: string) => string | undefined, pace: Pace, lengthOf?: (step: Step, at: number) => number, animations = false): Playback {
  // Whether animations play is taken as the round begins: a choice changed meanwhile changes the next round.
  // What is told is a round, or one part of a round that a question cut (decision 632): each part is told as it comes.
  const moment = `${last.round} ${last.part ?? 0}`
  const [taken, setTaken] = useState({ moment, animations })
  let playsAnimations = taken.animations
  if (taken.moment !== moment) {
    playsAnimations = animations
    setTaken({ moment, animations })
  }
  const script = useMemo(() => scriptTold(roundScript(last, say), playsAnimations), [last, say, playsAnimations])
  // How long a step's animation lasts is asked once, as the step begins (decision 470): it is held, not followed.
  const length = useRef(lengthOf)
  useEffect(() => {
    length.current = lengthOf
  })
  const [heard, setHeard] = useState(() => ({ moment, steps: last.round === 0 ? 0 : Number.MAX_SAFE_INTEGER }))
  const told = heard.moment === moment ? heard.steps : 0
  const playing = told < script.steps.length
  const step = playing ? script.steps[told] : undefined

  useEffect(() => {
    if (!step) return
    // An Ability's band, or a feature's, only has to slide in: the sentence that follows is what is read. A step that only plays an animation lasts as long as it.
    const read = isAnimationOnly(step) ? 0 : step.said && !isBand(step.said) ? pace.saidMs : pace.quietMs
    // A step with an animation lasts the longer of the two (decision 470).
    const next = setTimeout(
      () => {
        setHeard({ moment, steps: told + 1 })
      },
      Math.max(read, length.current?.(step, told) ?? 0),
    )
    return () => {
      clearTimeout(next)
    }
  }, [step, told, moment, pace])

  return {
    script,
    told,
    playing,
    step,
    advance: () => {
      setHeard({ moment, steps: told + 1 })
    },
    skip: () => {
      setHeard({ moment, steps: script.steps.length })
    },
  }
}
