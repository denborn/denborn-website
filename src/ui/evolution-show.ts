import { useEffect, useRef, useState } from 'react'
import type { SpeciesData } from '../data/types'
import { EVOLUTION, SCENE_AT_REST, SHOW_CHANGED_AT, SHOW_LENGTH, type ShowScene, sceneAt } from './evolution-fx'

/** One of those on the plain evolving (decision 366): who, the species it had, and a number that is new for each evolution. */
export interface Evolution {
  id: string
  from: Pick<SpeciesData, 'id' | 'sprite' | 'femaleSprite'>
  serial: number
}

/** An evolution as the den plays it. */
export interface EvolutionShow {
  /** It is being played: everyone on the plain is in it, from its first moment to its last. */
  playing: boolean
  /** What it does to the scene at this moment: nothing while none is played. */
  scene: ShowScene
}

const sameScene = (one: ShowScene, other: ShowScene): boolean => one.lightOut === other.lightOut && one.eclipsed === other.eclipsed && one.marked === other.marked

/**
 * The den's side of an evolution (decision 375): whether one is being played,
 * and what it does to the scene as it goes (`evolution-fx.ts`). A new
 * `evolution` is played once, when `playable` (something moves, and the one
 * evolving walks on the plain); `onEvolved` is called when it has changed
 * form, or at once when it cannot be played. The one that was there when the
 * scene came happened before, and is neither played nor said.
 */
export function useEvolutionShow(evolution: Evolution | undefined, playable: boolean, onEvolved: (() => void) | undefined): EvolutionShow {
  const serial = evolution?.serial
  // What became of the latest evolution: over once played to its end, or at once when it cannot be played.
  const [latest, setLatest] = useState({ serial, over: true })
  if (latest.serial !== serial) setLatest({ serial, over: !playable })
  // One that can no longer be played under way (nothing moves any more, the one evolving left the plain) is over.
  else if (!latest.over && !playable) setLatest({ serial, over: true })
  const playing = serial !== undefined && latest.serial === serial && !latest.over

  const [scene, setScene] = useState(SCENE_AT_REST)
  const evolved = useRef(onEvolved)
  useEffect(() => {
    evolved.current = onEvolved
  })
  /** The evolution already said. */
  const said = useRef(serial)
  useEffect(() => {
    if (serial === undefined || said.current === serial) return
    const say = (): void => {
      said.current = serial
      evolved.current?.()
    }
    if (!playing) {
      say()
      return
    }
    const began = performance.now()
    const frames = window.setInterval(() => {
      const elapsed = performance.now() - began
      if (elapsed >= SHOW_CHANGED_AT && said.current !== serial) say()
      const now = sceneAt(elapsed)
      setScene((before) => (sameScene(before, now) ? before : now))
      if (elapsed < SHOW_LENGTH) return
      window.clearInterval(frames)
      setLatest({ serial, over: true })
    }, EVOLUTION.frame)
    return () => {
      window.clearInterval(frames)
      setScene(SCENE_AT_REST)
    }
  }, [serial, playing])

  return { playing, scene: playing ? scene : SCENE_AT_REST }
}
