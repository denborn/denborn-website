import type { ReactNode } from 'react'
import { DenInside } from '../../ui'

export interface ScanViewProps {
  /** The screen's title: read out, and given the focus when the screen comes. */
  title: string
  /** The camera's picture, which reads the QR codes in it; nothing where there is no way to scan. */
  camera: ReactNode
  /** What is said under the picture: where to aim, or what was just read. */
  said: string
  /** Said for a screen reader alone, while nothing was read yet: that the camera is looking. */
  looking?: string | undefined
  /** The foot's buttons: the way to stop, first. */
  foot: ReactNode
}

/**
 * The camera on a bottom screen, inside the den (decision 336): its picture
 * with a frame to aim into, a line under it, and the foot. A character's
 * import and a session's join screen (decision 357) both scan this way.
 */
export function ScanView({ title, camera, said, looking, foot }: ScanViewProps) {
  return (
    <>
      <DenInside />
      <div className="dn-import dn-import--scan">
        <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
          {title}
        </h2>
        <div className="dn-import__camera">
          {camera && (
            <div className="dn-camera">
              {camera}
              <span className="dn-camera__frame dn-camera__frame--import" />
            </div>
          )}
        </div>
        <p className="dn-note" role="status">
          {said}
        </p>
        {looking !== undefined && <p className="dn-visually-hidden">{looking}</p>}
        <div className="dn-foot dn-foot--even">{foot}</div>
      </div>
    </>
  )
}
