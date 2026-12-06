import { useEffect, useState } from 'react'
import { loadSpritePoints } from '../data/sprite-points'

type Points = Awaited<ReturnType<typeof loadSpritePoints>>

/**
 * Where every battle sprite is held, once loaded; nothing until then. A load that fails is thrown where it is used, to
 * the screen's error boundary, as the game data's is: a Pokémon is never stood by a guess.
 */
export function useSpritePoints(): Points | undefined {
  const [state, setState] = useState<{ points: Points } | { failed: unknown }>()
  useEffect(() => {
    let current = true
    loadSpritePoints().then(
      (points) => {
        if (current) setState({ points })
      },
      (failed: unknown) => {
        if (current) setState({ failed })
      },
    )
    return () => {
      current = false
    }
  }, [])
  if (state && 'failed' in state) throw state.failed
  return state?.points
}
