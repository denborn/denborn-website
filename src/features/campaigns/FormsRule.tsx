import type { Messages } from '../../i18n/en'
import { Slot } from '../../ui'

/** Whether forms change freely in a session, or on the game master's offer (decision 389). */
export const FORMS_RULES = ['free', 'offered'] as const
export type FormsRuling = (typeof FORMS_RULES)[number]

export interface FormsRuleProps {
  chosen: FormsRuling
  onChange: (chosen: FormsRuling) => void
  messages: Messages
}

/**
 * The campaign's rule on forms (decision 389): a form that can be changed
 * changes freely, the campaign's default, or only on the game master's offer.
 * On the board until the owner rules on it; then a rule of the campaign.
 */
export function FormsRule({ chosen, onChange, messages }: FormsRuleProps) {
  const text = messages.campaigns.forms
  return (
    <div className="dn-stack">
      <p className="dn-note">{text.hint}</p>
      {FORMS_RULES.map((ruling) => (
        <Slot key={ruling} selected={chosen === ruling} state={chosen === ruling ? 'ok' : 'normal'} onClick={() => onChange(ruling)}>
          <span className="dn-slot__text">
            <span className="dn-text-shadow">{text[ruling].name}</span>
            <span className="dn-note">{text[ruling].hint}</span>
          </span>
        </Slot>
      ))}
    </div>
  )
}
