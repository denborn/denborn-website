import type { DataPack } from '../../data/types'
import type { FormChangeOffer } from '../../domain/form-change'
import { sheetNumbers } from '../../domain/sheet'
import { useLanguage, useMessages } from '../../i18n'
import type { CharacterDocument } from '../../shared/schema/character'
import { DualScreen, Screen, StepHeader } from '../../ui'
import { Portrait } from '../sheet/Portrait'
import { FormOfferView } from './FormOfferView'

export interface FormOfferScreenProps {
  pack: DataPack
  character: CharacterDocument
  /** Every form it may be changed into now. */
  offers: readonly FormChangeOffer[]
  /** The forms ticked are offered, once (`undefined`: back into its species' own). */
  onOffer: (forms: readonly (string | undefined)[]) => void
  onBack: () => void
}

/**
 * The game master's page for offering forms to one character of the party
 * (decision 389), opened from FORMS on its row as GIVE OR TAKE is: its
 * portrait on the top screen, the forms to tick on the bottom one.
 */
export function FormOfferScreen({ pack, character, offers, onOffer, onBack }: FormOfferScreenProps) {
  const language = useLanguage()
  const messages = useMessages()
  const numbers = sheetNumbers(character, pack)
  const title = messages.progress.formOffer.title(character.nickname)
  return (
    <DualScreen>
      <Screen kind="scene" label={character.nickname}>
        {numbers && <Portrait pack={pack} character={character} numbers={numbers} language={language} messages={messages} />}
      </Screen>
      <Screen kind="menu" label={title} scrolls>
        <StepHeader title={title} />
        <FormOfferView pack={pack} character={character} offers={offers} onOffer={onOffer} onBack={onBack} />
      </Screen>
    </DualScreen>
  )
}
