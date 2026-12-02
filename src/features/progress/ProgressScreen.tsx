import { useState } from 'react'
import type { DataPack } from '../../data/types'
import { sheetNumbers } from '../../domain/sheet'
import { useLanguage, useMessages } from '../../i18n'
import type { Party, SheetChange } from '../../shared/protocol/session'
import type { CampaignRules } from '../../shared/schema/rules'
import { DualScreen, Screen, StepHeader } from '../../ui'
import { SessionBag } from '../session/SessionBag'
import { Portrait } from '../sheet/Portrait'
import { PointsScreen } from './PointsScreen'
import { RestView } from './RestView'
import { refusalWords } from './refusal'

export const PROGRESS_VIEWS = ['points', 'bag', 'rest'] as const
/** What a player does for their character between two fights on a screen of its own: place points, open the Bag, choose again during a rest. Evolving is asked from the hub (decision 366). */
export type ProgressView = (typeof PROGRESS_VIEWS)[number]

export interface ProgressScreenProps {
  pack: DataPack
  /** The party as the game master's side last told it; the player's character is the one it names as theirs. */
  party: Party
  view: ProgressView
  /** The rules the player's character was made under, when this device has them. */
  rules: CampaignRules | undefined
  /** What became of the last change that was answered. */
  changed?: { id: string; refused?: string } | undefined
  /** What to say while the game master's side cannot be asked: nothing changes until it can. */
  unreachable?: string | undefined
  /** Asks a change of a sheet, and gives the id its answer will carry. */
  onChange: (change: SheetChange) => string | undefined
  onBack: () => void
}

/**
 * A character's progress, for its player, during a session and outside a
 * fight (milestone 7). The screen decides nothing: each change is asked of
 * the game master's side, and the sheet shown is the one it tells back.
 */
export function ProgressScreen({ pack, party, view, rules, changed, unreachable, onChange, onBack }: ProgressScreenProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.progress
  /** The last change asked from this screen, and what to say once it is made. */
  const [asked, setAsked] = useState<{ id: string; said: string }>()
  const member = party.members.find((entry) => entry.character.id === party.you)
  if (!member) return null
  const mine = member.character
  const numbers = sheetNumbers(mine, pack)

  const answer = asked && changed?.id === asked.id ? changed : undefined
  // A request the game master's side cannot hear is not waited for: it is asked again once it can.
  if (asked && !answer && unreachable !== undefined) setAsked(undefined)
  const pending = asked !== undefined && !answer
  const busy = pending || unreachable !== undefined
  const ask = (change: SheetChange, said: string): void => {
    const id = onChange(change)
    if (id !== undefined) setAsked({ id, said })
  }
  const notes = unreachable === undefined && !pending && !answer ? undefined : (
    <>
      {unreachable !== undefined && (
        <p className="dn-note" role="status">
          {unreachable}
        </p>
      )}
      {pending && (
        <p className="dn-note" role="status">
          {text.asking}
        </p>
      )}
      {answer?.refused !== undefined && (
        <p className="dn-note dn-note--error" role="alert">
          {refusalWords(text.refused, answer.refused)}
        </p>
      )}
      {asked && answer && answer.refused === undefined && (
        <p className="dn-note" role="status">
          {asked.said}
        </p>
      )}
    </>
  )

  // Points are placed in the Pokédex, on the same screen as from the sheet: here each placement is asked of the game master's side.
  if (view === 'points') return <PointsScreen pack={pack} character={mine} notes={notes} busy={busy} onPlace={(placement) => ask({ do: 'points', ...placement }, text.points.done)} onBack={onBack} />
  // The Bag is the sheet's own, in the Pokédex, standing by itself (decision 364): what the last request became is said along its keys.
  if (view === 'bag') {
    const said =
      unreachable !== undefined
        ? { text: unreachable, problem: false }
        : pending
          ? { text: text.asking, problem: false }
          : answer?.refused !== undefined
            ? { text: refusalWords(text.refused, answer.refused), problem: true }
            : asked && answer
              ? { text: asked.said, problem: false }
              : undefined
    return <SessionBag pack={pack} characters={party.members.map((entry) => entry.character)} mine={mine} said={said} busy={busy} onAsk={ask} onBack={onBack} />
  }
  // What is left is the rest at a Pokémon Center.
  const title = text.rest.title(mine.nickname)
  return (
    <DualScreen>
      <Screen kind="scene" label={mine.nickname}>
        {numbers && <Portrait pack={pack} character={mine} numbers={numbers} language={language} messages={messages} />}
      </Screen>
      <Screen kind="menu" label={title} scrolls>
        <StepHeader title={title} />
        <RestView
          pack={pack}
          character={mine}
          resting={member.resting}
          rules={rules}
          notes={notes}
          busy={busy}
          done={answer !== undefined && answer.refused === undefined}
          onChoose={(choice) => ask({ do: 'reselect', ability: choice.ability, moves: [...choice.moves] }, text.rest.done)}
          onBack={onBack}
        />
      </Screen>
    </DualScreen>
  )
}
