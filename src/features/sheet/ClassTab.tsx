import { useState } from 'react'
import { featuresOf } from '../../game-rules/classes'
import { ClassBadge, ScrollingBlock, ScrollingText } from '../../ui'
import { DexLamp, Wheel } from '../../ui/dex'
import { classWords, featureLines } from '../classes/class-text'
import { SHEET_WHEEL } from './BagTab'
import type { SheetView } from './shown'

/**
 * Its class (decision 627): the five features of its class on a wheel where
 * every wheel of the Pokédex stands, each with the level it comes at, its
 * lamp lit once the character has it; beside the wheel, its class with its
 * mark, and what the feature in the middle does. A feature a "+" took the
 * place of is no longer lit. Only for a character that has a class.
 */
export function ClassTab({ character, language, messages, still }: SheetView & { still: boolean }) {
  const [looked, setLooked] = useState<string>()
  const id = character.class
  if (id === undefined) return null
  const words = classWords(language)
  const has = new Set<string>(featuresOf(character))
  const lines = featureLines(id, language)
  const at = lines.find((line) => line.id === looked) ?? lines[0]
  const level = (of: number): string => `${messages.battle.level} ${of}`
  return (
    <>
      <div className="dn-sheet-wheel">
        <Wheel
          label={words.step.features}
          items={lines}
          centred={at?.id}
          onCentre={setLooked}
          size={SHEET_WHEEL}
          empty={messages.sheet.noFigure}
          row={(line, lit) => (
            <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
              <DexLamp on={has.has(line.id)} />
              <span className="dn-dex-bar__name">{lit ? <ScrollingText text={line.name} still={still} /> : line.name}</span>
              <span className="dn-dex-bar__end">{level(line.level)}</span>
            </span>
          )}
        />
      </div>
      {at && (
        <div className="dn-sheet-panel dn-sheet-panel--class" aria-live="polite">
          <p className="dn-sheet-move-head">
            <ClassBadge class={id} />
            <span>{words.names[id]}</span>
          </p>
          <p className="dn-sheet-move-line">
            <ScrollingText text={words.step.feature(at.level, at.name)} still={still} />
          </p>
          <ScrollingBlock className="dn-sheet-panel__text" text={at.about} still={still} />
        </div>
      )}
    </>
  )
}
