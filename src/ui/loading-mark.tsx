import { AppEmblem } from './sprites'

export interface LoadingMarkProps {
  /** What it says, read out as the page's status. */
  label: string
}

/**
 * What every loading screen shows on its bottom screen (decisions 192, 220 and 558): the app's emblem, the rocking ball, over
 * the word, both in the middle, as a console shows a game's icon while it starts.
 */
export function LoadingMark({ label }: LoadingMarkProps) {
  return (
    <div className="dn-lineup dn-lineup--loading">
      <AppEmblem scale={2} />
      <p className="dn-note" role="status">
        {label}
      </p>
    </div>
  )
}
