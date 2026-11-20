import { type ReactNode, useId, useState } from 'react'
import { STEP_ICONS, itemSheetIcon } from '../../data/sprites'
import type { DataPack } from '../../data/types'
import { type Placement, pointsLeft } from '../../domain/level-up'
import { sheetNumbers } from '../../domain/sheet'
import { ATTRIBUTE_CAP, CREATION_MIN, placeScores } from '../../game-rules/attributes'
import { TV_MAX, tvOf } from '../../game-rules/training'
import { useLanguage, useMessages } from '../../i18n'
import type { CharacterDocument } from '../../shared/schema/character'
import { DualScreen, ItemIconImage, Screen } from '../../ui'
import { DexKey, DexPage, StepBar, StepperBox, Tray } from '../../ui/dex'
import { DEX } from '../creation/Creation'
import { ATTRIBUTE_ORDER, RecapScreen } from '../creation/RecapScreen'
import { STAT_ORDER } from '../creation/TrainingStep'
import { recapOfCharacter } from '../creation/recap'
import { type PointsDraft, draftOfPoints, leftAfter, newPoints, placementOf, rangeOf, withPoint } from './points-draft'
import './points.css'

/** The kinds of points, each a tab while it has some left (decision 178): roleplay attributes, then TV, as in creation. */
type PointsKind = 'scores' | 'tv'

export interface PointsScreenProps {
  pack: DataPack
  character: CharacterDocument
  /** Where the last placement stands, said in the intro's place: in a session, what the game master's side answered. */
  notes?: ReactNode
  /** True while nothing can be placed: a placement is being answered, or the game master's side cannot be reached. */
  busy: boolean
  /** Places the points, once the player has confirmed: the totals where every stat and attribute then stands. */
  onPlace: (placement: Placement) => void
  onBack: () => void
}

/**
 * The points a character's levels brought, for its player to place (decisions
 * 8 and 178), in the Pokédex of its creation: the top screen shows the
 * character as the points would make it; below, one tab for each kind of
 * point left, in creation's six boxes, none going under what is placed for
 * good. PLACE asks to confirm, the safe answer lit. The sheet and a session
 * open this same screen; what placing does is theirs.
 */
export function PointsScreen({ pack, character, notes, busy, onPlace, onBack }: PointsScreenProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.progress.points
  const words = messages.creation
  const own = useId()
  /** The points being placed, for the sheet they were started on: a sheet that changed starts them over. */
  const [kept, setKept] = useState<{ revision: number; draft: PointsDraft }>()
  const draft = kept?.revision === character.revision ? kept.draft : draftOfPoints(character)
  const toPlace = pointsLeft(character)
  const kinds: PointsKind[] = [...(toPlace.attributes > 0 ? (['scores'] as const) : []), ...(toPlace.tv > 0 ? (['tv'] as const) : [])]
  const [chosen, setChosen] = useState<PointsKind>()
  const kind = chosen !== undefined && kinds.includes(chosen) ? chosen : kinds[0]
  const [confirming, setConfirming] = useState(false)
  const dead = character.condition.state === 'dead'
  const left = leftAfter(character, draft)
  const placing = newPoints(character, draft)

  // The top screen: the character as the points being placed would make it.
  const drafted: CharacterDocument = { ...character, ivs: draft.ivs, evs: draft.evs, attributes: placeScores(character.attributes, draft.scores) }
  const numbers = sheetNumbers(drafted, pack)
  const tabId = (id: PointsKind): string => `${own}-tab-${id}`
  const panel = `${own}-panel`
  const kindName = (id: PointsKind): string => (id === 'scores' ? words.attributes.title : words.training.title)
  const set = (next: PointsDraft): void => {
    setKept({ revision: character.revision, draft: next })
    setConfirming(false)
  }

  const steps = (
    <StepBar
      label={text.title(character.nickname)}
      steps={kinds.map((id) => ({ id, name: kindName(id), icon: <ItemIconImage icon={itemSheetIcon(id === 'scores' ? STEP_ICONS.identity : STEP_ICONS.training)} scale={0.75} />, done: false, open: true }))}
      current={kind ?? 'scores'}
      onStep={setChosen}
      back={{ label: text.leave, onBack }}
      tabs={{ ids: tabId, panel }}
    />
  )
  const available = kind === 'tv' ? toPlace.tv : toPlace.attributes
  const remaining = kind === 'tv' ? left.tv : left.scores
  const foot = (
    <>
      {kind !== undefined && !dead && (
        <p className={`dn-dex-count${remaining <= 0 ? ' dn-dex-count--spent' : ''}`} role="status" aria-label={kind === 'tv' ? text.tv(remaining) : text.attributes(remaining)}>
          {words.dex.count(available - remaining, available)}
        </p>
      )}
      <span className="dn-dex-foot__end">
        <DexKey shape="go" disabled={dead || busy || placing === 0} onClick={() => setConfirming(true)}>
          {text.place}
        </DexKey>
      </span>
    </>
  )

  return (
    <DualScreen depth={kind === undefined ? 0 : kinds.indexOf(kind)}>
      <Screen key={DEX} kind="dex" label={character.nickname}>
        {numbers && <RecapScreen pack={pack} recap={recapOfCharacter(drafted, numbers, pack)} language={language} messages={messages} arrive />}
      </Screen>
      <Screen key={`${own} ${kind ?? 'none'}`} kind="dex" label={text.title(character.nickname)}>
        <DexPage title={kind === undefined ? text.title(character.nickname) : `${text.title(character.nickname)} · ${kindName(kind)}`} steps={steps} foot={foot} covered={confirming} panel={kind === undefined ? undefined : { id: panel, tab: tabId(kind) }}>
          <div className="dn-dex-split">
            <div className="dn-points-head">
              {dead ? (
                <p className="dn-points-head__problem" role="status">
                  {text.dead(character.nickname)}
                </p>
              ) : kind === undefined ? (
                <p>{text.none}</p>
              ) : (
                (notes ?? <p>{text.intro}</p>)
              )}
            </div>
            {!dead && kind === 'scores' && (
              <div className="dn-dex-box-row" role="group" aria-label={text.attributes(left.scores)}>
                {ATTRIBUTE_ORDER.map((attribute) => {
                  const name = words.attributes.names[attribute]
                  const range = rangeOf(character, draft, { kind: 'scores', attribute })
                  return (
                    <StepperBox
                      key={attribute}
                      short={words.dex.attributes.short[attribute]}
                      name={name}
                      tone={{ fill: `var(--dn-attr-${attribute})`, shade: `var(--dn-attr-${attribute}-shade)` }}
                      value={draft.scores[attribute]}
                      min={CREATION_MIN}
                      max={ATTRIBUTE_CAP}
                      floor={range.floor}
                      ceiling={range.ceiling}
                      onChange={(value) => set(withPoint(character, draft, { kind: 'scores', attribute }, value))}
                      raiseLabel={words.raise(name)}
                      lowerLabel={words.lower(name)}
                      ends={{ most: words.dex.most, least: words.dex.least }}
                    />
                  )
                })}
              </div>
            )}
            {!dead && kind === 'tv' && (
              <div className="dn-dex-box-row" role="group" aria-label={text.tv(left.tv)}>
                {STAT_ORDER.map((stat) => {
                  const name = pack.statNames[stat][language]
                  const range = rangeOf(character, draft, { kind: 'tv', stat })
                  return (
                    <StepperBox
                      key={stat}
                      short={words.dex.training.short[stat]}
                      name={name}
                      value={tvOf(draft)[stat]}
                      min={0}
                      max={TV_MAX}
                      floor={range.floor}
                      ceiling={range.ceiling}
                      onChange={(value) => set(withPoint(character, draft, { kind: 'tv', stat }, value))}
                      raiseLabel={words.raise(name)}
                      lowerLabel={words.lower(name)}
                      ends={{ most: words.dex.most, least: words.dex.least }}
                    />
                  )
                })}
              </div>
            )}
          </div>
        </DexPage>
        {/* For good: the question comes over the screen, the safe answer lit (decision 178). */}
        <Tray
          open={confirming}
          title={text.place}
          closeLabel={words.dex.close}
          onClose={() => setConfirming(false)}
          foot={
            <>
              <DexKey
                disabled={busy}
                onClick={() => {
                  onPlace(placementOf(character, draft))
                  setConfirming(false)
                }}
              >
                {text.yes}
              </DexKey>
              <span className="dn-dex-foot__end">
                <DexKey shape="go" tone="blue" onClick={() => setConfirming(false)}>
                  {text.no}
                </DexKey>
              </span>
            </>
          }
        >
          <p className="dn-tray__text" role="alert">
            {text.question(placing)}
          </p>
        </Tray>
      </Screen>
    </DualScreen>
  )
}
