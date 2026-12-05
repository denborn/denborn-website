import { type SyntheticEvent, useId } from 'react'
import { useMessages } from '../../i18n'
import { ROOM_CODE_LENGTH } from '../../shared/protocol/room-code'
import { DenInside, OptionButton } from '../../ui'
import { QrKey } from '../../ui/dex'
import { cellsOf, isFull, typedCode } from './code-entry'
import './session.css'

/** The cells' places in the code, the first on the left. */
const PLACES = Array.from({ length: ROOM_CODE_LENGTH }, (_, place) => place)

export interface JoinCodeProps {
  /** What stands in the cells. */
  typed: string
  onTyped: (code: string) => void
  /** The session this code names is being reached: nothing can be typed or asked meanwhile. */
  held: boolean
  /** What went wrong with the last code tried, in words; nothing when nothing did. */
  problem?: string | undefined
  /** Whether this device can scan a QR code. */
  canScan: boolean
  /** Asks to join with what the cells hold. */
  onJoin: () => void
  /** Brings the camera onto the screen. */
  onScan: () => void
  onBack: () => void
}

/**
 * The code of a session to join (decision 357), inside the den: six cells
 * across the screen, one symbol each, as the code is read out or shown; under
 * them a line that says what a code is, or what was wrong with the last one;
 * then BACK, JOIN in the middle, and the QR key, which brings the camera. One field
 * takes what is typed or pasted, a join link included; the cells show it.
 */
export function JoinCode({ typed, onTyped, held, problem, canScan, onJoin, onScan, onBack }: JoinCodeProps) {
  const messages = useMessages()
  const text = messages.session.join
  const hint = useId()
  const cells = cellsOf(typed)
  const join = (event: SyntheticEvent): void => {
    event.preventDefault()
    if (!held && isFull(typed)) onJoin()
  }
  // What is said under the cells: the session being reached, what was wrong, or what a code is.
  const said = held ? text.reaching : (problem ?? text.codeHint)
  return (
    <>
      <DenInside />
      <form className="dn-joincode" onSubmit={join}>
        <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
          {text.title}
        </h2>
        <label className="dn-joincode__field">
          <span className="dn-joincode__label dn-text-outline">{text.code}</span>
          <span className="dn-joincode__cells" aria-hidden="true">
            {PLACES.map((place) => (
              <span key={place} className={`dn-joincode__cell${place === typed.length ? ' dn-joincode__cell--next' : ''}`}>
                {cells[place]}
              </span>
            ))}
          </span>
          <input
            className="dn-joincode__input"
            value={typed}
            onChange={(event) => onTyped(typedCode(event.currentTarget.value))}
            readOnly={held}
            aria-invalid={problem !== undefined && !held}
            aria-describedby={hint}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
          />
        </label>
        <p id={hint} className={`dn-note dn-joincode__said${problem !== undefined && !held ? ' dn-note--error' : ''}`} role={held ? 'status' : problem !== undefined ? 'alert' : undefined}>
          {said}
        </p>
        <div className="dn-foot dn-foot--even">
          <OptionButton onClick={onBack} data-sound="back">{messages.nav.back}</OptionButton>
          <OptionButton primary submit disabled={held || !isFull(typed)}>
            {text.join}
          </OptionButton>
          {/* The kit's QR key, as wherever a QR code is read (decision 373). */}
          {canScan && (
            <QrKey label={text.scan} disabled={held} onClick={onScan}>
              {text.qrKey}
            </QrKey>
          )}
        </div>
      </form>
    </>
  )
}
