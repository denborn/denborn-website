import { useState } from 'react'
import { STEP_ICONS, itemSheetIcon } from '../../data/sprites'
import type { DataPack } from '../../data/types'
import { moveUseCost, moveUseProblem } from '../../domain/move-use'
import { sheetNumbers } from '../../domain/sheet'
import { useLanguage, useMessages } from '../../i18n'
import type { SheetChange } from '../../shared/protocol/session'
import type { CharacterDocument } from '../../shared/schema/character'
import { DualScreen, ItemIconImage, OptionButton, Popup, Screen } from '../../ui'
import { DexKey, DexPage, StepBar } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { DEX } from '../creation/Creation'
import { classWords } from '../classes/class-text'
import { RecapScreen } from '../creation/RecapScreen'
import { recapOfCharacter } from '../creation/recap'
import { MovesBody, knownMoves } from '../sheet/MovesTab'
import '../sheet/sheet.css'
import './session.css'

export interface SessionMovesProps {
  pack: DataPack
  /** The player's own character, as the game master's side last told it. */
  mine: CharacterDocument
  /** Where the last request stands, said along the keys: asked, made, or why not. */
  said?: { text: string; problem: boolean } | undefined
  /** True while nothing can be asked. */
  busy: boolean
  /** Asks a change; `said` is what to say once it is made. */
  onAsk: (change: SheetChange, said: string) => void
  onBack: () => void
}

/**
 * Its moves during a session, outside a fight (decision 680): the sheet's own
 * moves, in the Pokédex, standing by themselves, each with its PP. USE asks
 * first, YES or NO, then spends a PP of the move in the middle of the wheel;
 * what the move does is the game master's to say. It asks; the game master's
 * side decides. A level-100 Fighter's Limitless struggle uses a move with no PP
 * left for some of its HP (decision 682): the line along the keys says so.
 */
export function SessionMoves({ pack, mine, said, busy, onAsk, onBack }: SessionMovesProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.progress.moves
  const still = usePrefersReducedMotion()
  const [looked, setLooked] = useState<string>()
  const [asking, setAsking] = useState(false)

  const numbers = sheetNumbers(mine, pack)
  const known = knownMoves({ pack, character: mine, language })
  const at = known.find((one) => one.id === looked) ?? known[0]
  const problem = at ? moveUseProblem(mine, at.id, pack) : undefined
  const cost = at ? moveUseCost(mine, at.id, pack) : undefined
  // Limitless struggle's words are not in the dictionaries yet (decision 664).
  const struggle = classWords(language).struggle
  const title = text.title(mine.nickname)

  const use = (): void => {
    setAsking(false)
    if (at) onAsk({ do: 'move', move: at.id }, text.used(mine.nickname, at.name))
  }
  // Along the keys: what the last request became; or why the move in the middle cannot be used; or what a use costs.
  const refused = (): string | undefined => {
    if (!at || problem === undefined) return undefined
    if (problem === 'cannot-act') return text.cannot(mine.nickname)
    if (problem === 'would-fall') return struggle.wouldFall(mine.nickname, at.name)
    return problem === 'no-pp' ? text.noPp(at.name) : undefined
  }
  const why = refused()
  const line = said ?? (why === undefined ? undefined : { text: why, problem: true })
  const costs = at && cost && 'hp' in cost ? struggle.costs(at.name, cost.hp) : text.spends
  const foot = (
    <>
      <p className={`dn-dex-foot__said${line?.problem ? ' dn-dex-foot__said--problem' : ''}`} role="status">
        {line?.text ?? costs}
      </p>
      {at && (
        <DexKey shape="go" disabled={busy || problem !== undefined} onClick={() => setAsking(true)}>
          {text.use}
        </DexKey>
      )}
    </>
  )

  return (
    <DualScreen>
      <Screen key={DEX} kind="dex" label={mine.nickname}>
        {numbers && <RecapScreen pack={pack} recap={recapOfCharacter(mine, numbers, pack)} language={language} messages={messages} who={mine.id} arrive />}
      </Screen>
      <Screen key="moves" kind="dex" label={title}>
        <DexPage
          title={title}
          steps={
            <StepBar
              label={title}
              steps={[{ id: 'moves', name: messages.sheet.tabs.moves, icon: <ItemIconImage icon={itemSheetIcon(STEP_ICONS.moves)} scale={0.75} />, done: false, open: true }]}
              current="moves"
              onStep={() => undefined}
              back={{ label: messages.session.hub.back, onBack }}
            />
          }
          covered={asking}
          foot={foot}
        >
          {numbers && <MovesBody pack={pack} character={mine} numbers={numbers} language={language} messages={messages} looked={at?.id} onLook={setLooked} still={still} />}
        </DexPage>
        {/* The safe answer, NO, is the one put forward, as everywhere in the app. */}
        <Popup
          open={asking && at !== undefined}
          title={at ? text.question(at.name) : ''}
          onEscape={() => setAsking(false)}
          keys={
            <>
              <OptionButton disabled={busy} onClick={use}>
                {text.yes}
              </OptionButton>
              <OptionButton primary onClick={() => setAsking(false)}>
                {text.no}
              </OptionButton>
            </>
          }
        />
      </Screen>
    </DualScreen>
  )
}
