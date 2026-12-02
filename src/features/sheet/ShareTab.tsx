import type { Messages } from '../../i18n/en'
import { DexKey } from '../../ui/dex'

export interface ShareTabProps {
  text: Messages['sheet']
  onSaveFile: () => void
  onPrint: () => void
  /** Left out where the character cannot be removed from here: in a session, where it is being played. */
  onRemove?: (() => void) | undefined
}

/**
 * The ways to take the character elsewhere (the sheet's last tab), while its
 * QR code is on the top screen: its file, its sheet on paper, and last the way
 * to remove it from here. Three keys down the screen, each whole (decision
 * 297), each with what it does: the two that copy it blue, the one that
 * removes it red, as a danger.
 */
export function ShareTab({ text, onSaveFile, onPrint, onRemove }: ShareTabProps) {
  return (
    <div className="dn-sheet-share">
      <div className="dn-sheet-share__row">
        <DexKey large tone="blue" onClick={onSaveFile}>
          {text.saveFile}
        </DexKey>
        <p>{text.file}</p>
      </div>
      <div className="dn-sheet-share__row">
        <DexKey large tone="blue" onClick={onPrint}>
          {text.print}
        </DexKey>
        <p>{text.printHint}</p>
      </div>
      {onRemove && (
        <div className="dn-sheet-share__row">
          {/* Red, the colour of what cannot be undone. */}
          <DexKey large tone="red" onClick={onRemove}>
            {text.remove}
          </DexKey>
          <p>{text.removeHint}</p>
        </div>
      )}
    </div>
  )
}
