import type { MajorStatus } from '../../game-rules/bag-effects'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { RIP_PROPOSALS } from './feature-proposals'

/**
 * A status condition's badge letters and its name. The six of the games are in the app's dictionaries; RIP's are
 * proposals until the owner rules them on the board (decision 664).
 */
export function statusWords(status: MajorStatus, messages: Messages, language: Language): { badge: string; name: string } {
  return status === 'rip' ? RIP_PROPOSALS[language].status : messages.battle.status[status]
}
