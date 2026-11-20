import type { DataPack } from '../../data/types'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { MovesEditor } from './MovesEditor'

export interface MovesRuleProps {
  pack: DataPack
  /** The common moves, in the order they were chosen. */
  chosen: readonly string[]
  onChange: (chosen: string[]) => void
  language: Language
  messages: Messages
}

/** The common moves: those every Pokémon of the campaign may choose. */
export function MovesRule({ pack, chosen, onChange, language, messages }: MovesRuleProps) {
  const text = messages.campaigns
  return (
    <div className="dn-stack">
      <p className="dn-note">{text.commonHint}</p>
      <MovesEditor pack={pack} chosen={chosen} onChange={onChange} count={text.commonChosen} language={language} messages={messages} />
    </div>
  )
}
