import { useLocation, useNavigate } from 'react-router'

/**
 * Back to the screen before, when this visit has one: the way out of a screen
 * opened from several places goes where the player came from. A visit that
 * opened on this very address has nothing before it, and `instead` is done.
 */
export function useGoBack(): (instead: () => void) => void {
  const navigate = useNavigate()
  const location = useLocation()
  return (instead) => {
    // The first address of a visit has the key "default": there is nothing before it in this visit's history.
    if (location.key !== 'default') void navigate(-1)
    else instead()
  }
}
