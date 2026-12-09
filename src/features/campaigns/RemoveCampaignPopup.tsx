import { useMessages } from '../../i18n'
import { OptionButton, Popup } from '../../ui'

export interface RemoveCampaignPopupProps {
  /** Whether it is over the screen. */
  open: boolean
  /** The campaign's name; nothing for an entry that cannot be read. */
  name: string | undefined
  onRemove: () => void
  onKeep: () => void
}

/**
 * The question before a campaign leaves this device (decision 601): asked in
 * a popup over the screen it was asked from, as the games ask, YES or NO. The
 * removal cannot be undone, so it says that its file is the one way back, and
 * NO, the safe answer, is the one put forward; Escape answers it too.
 */
export function RemoveCampaignPopup({ open, name, onRemove, onKeep }: RemoveCampaignPopupProps) {
  const text = useMessages().campaigns.removal
  return (
    <Popup
      open={open}
      title={name === undefined ? text.titleUnreadable : text.title(name)}
      onEscape={onKeep}
      keys={
        <>
          <OptionButton onClick={onRemove}>{text.yes}</OptionButton>
          <OptionButton primary onClick={onKeep}>
            {text.no}
          </OptionButton>
        </>
      }
    >
      <p>{text.warning}</p>
      <p>{text.fileHint}</p>
    </Popup>
  )
}
