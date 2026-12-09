import { useEffect, useState } from 'react'
import type { DataPack } from '../../data/types'
import { formChangeOffers } from '../../domain/form-change'
import { sheetNumbers } from '../../domain/sheet'
import { useLanguage, useMessages } from '../../i18n'
import type { Party, SheetChange } from '../../shared/protocol/session'
import type { CampaignRules } from '../../shared/schema/rules'
import { sound } from '../../sound/sound'
import { DualScreen, OptionButton, Screen, StepHeader } from '../../ui'
import { SessionBag } from '../session/SessionBag'
import { SessionMoves } from '../session/SessionMoves'
import { Portrait } from '../sheet/Portrait'
import { FormScreen } from './FormScreen'
import { PointsScreen } from './PointsScreen'
import { RestView } from './RestView'
import { ViewFoot } from './ViewFoot'
import { refusalWords } from './refusal'

export const PROGRESS_VIEWS = ['points', 'moves', 'bag', 'rest', 'form'] as const
/** What a player does for their character between two fights on a screen of its own: place points, use its moves, open the Bag, choose again during a rest. Evolving is asked from the hub (decision 366). */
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
  const answer = asked && changed?.id === asked.id ? changed : undefined
  // A form changed goes back to the hub, where the den plays it (decisions 375 and 436).
  const formChanged = view === 'form' && asked !== undefined && changed?.id === asked.id && changed.refused === undefined
  useEffect(() => {
    if (formChanged) onBack()
  }, [formChanged, onBack])
  // A change the game master's side refused is heard as the games' buzzer (decision 440).
  const refusedNow = answer?.refused !== undefined
  useEffect(() => {
    if (refusedNow) sound.cue({ cue: 'refused' })
  }, [refusedNow])
  const member = party.members.find((entry) => entry.character.id === party.you)
  if (!member) return null
  const mine = member.character
  const numbers = sheetNumbers(mine, pack)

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

  // What the Pokédex's screens say along their keys of the last request: that it cannot be asked yet, that it is asked, or why it was
  // not made; then, once made, what it did.
  const waitingOrRefused =
    unreachable !== undefined
      ? { text: unreachable, problem: false }
      : pending
        ? { text: text.asking, problem: false }
        : answer?.refused !== undefined
          ? { text: refusalWords(text.refused, answer.refused), problem: true }
          : undefined
  const said = waitingOrRefused ?? (asked && answer ? { text: asked.said, problem: false } : undefined)

  // Points are placed in the Pokédex, on the same screen as from the sheet: here each placement is asked of the game master's side.
  if (view === 'points') return <PointsScreen pack={pack} character={mine} notes={notes} busy={busy} onPlace={(placement) => ask({ do: 'points', ...placement }, text.points.done)} onBack={onBack} />
  // The Bag is the sheet's own, in the Pokédex, standing by itself (decision 364): what the last request became is said along its keys.
  if (view === 'bag') return <SessionBag pack={pack} characters={party.members.map((entry) => entry.character)} mine={mine} said={said} busy={busy} onAsk={ask} onBack={onBack} />
  // Its moves, in the Pokédex the same way (decision 680): each use spends a PP.
  if (view === 'moves') return <SessionMoves pack={pack} mine={mine} said={said} busy={busy} onAsk={ask} onBack={onBack} />
  // A form changed in its own Pokédex (decisions 436 and 441): every form while the campaign lets them change freely, else those the
  // game master offered and its own. It needs the rules its moves are known by.
  if (view === 'form' && rules) {
    const forms = member.forms
    const teammates = party.members.filter((entry) => entry !== member).map((entry) => entry.character)
    const every = formChangeOffers(mine, pack, { teammates })
    const offers = Array.isArray(forms) ? every.filter((offer) => forms.includes(offer.form ?? null)) : forms === 'free' ? every : []
    return (
      <FormScreen
        pack={pack}
        character={mine}
        offers={offers}
        offered={Array.isArray(forms)}
        context={{ teammates, rules }}
        busy={busy}
        // A form changed goes back to the hub: what it did is said there.
        said={waitingOrRefused}
        onChoose={(choice) => ask({ do: 'form', to: choice.to ?? null, learn: [...(choice.learn ?? [])] }, text.form.done(mine.nickname))}
        onStay={() => ask({ do: 'form', to: mine.form ?? null, learn: [] }, text.form.done(mine.nickname))}
        onBack={onBack}
      />
    )
  }
  // Without its campaign's rules, the moves it may know as another form cannot be told: the rules are asked for first.
  if (view === 'form') {
    const title = text.form.title(mine.nickname)
    return (
      <DualScreen>
        <Screen kind="scene" label={mine.nickname}>
          {numbers && <Portrait pack={pack} character={mine} numbers={numbers} language={language} messages={messages} />}
        </Screen>
        <Screen kind="menu" label={title} scrolls>
          <StepHeader title={title} />
          <div className="dn-stack">
            <p className="dn-note dn-note--error" role="status">
              {text.rest.noRules}
            </p>
          </div>
          <ViewFoot said={undefined}>
            <OptionButton data-sound="back" onClick={onBack}>{messages.nav.back}</OptionButton>
          </ViewFoot>
        </Screen>
      </DualScreen>
    )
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
