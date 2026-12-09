import { useState } from 'react'
import type { MoveAccess } from '../../game-rules/eligibility'
import { CLASS_IDS, type ClassId } from '../../game-rules/classes'
import { FORMS_RULES, type FormsRuling, STARTING_MONEY_MAX } from '../../shared/schema/rules'
import type { CampaignRules } from '../../shared/schema/rules'
import { ClassBadge } from '../../ui'
import { BarKey, CycleKey, DexKey, DexPage, PickTray, StepperBox, Tray } from '../../ui/dex'
import { classWords, conditionOf, givenItems, openedMoves } from '../classes/class-text'
import type { SetupTabProps } from './CampaignSetup'
import { classesInOrder } from './campaign-draft'

const LEVEL_MAX = 100
/** How far the second pair of keys moves the Pokédollars: a held key alone would take too long to a few thousand. */
const MONEY_STEP = 100
const NATURES = ['chosen', 'neutral'] as const satisfies readonly CampaignRules['natures'][]
const MOVE_ACCESS = ['level-up', 'level-up-tm-tutor-egg'] as const satisfies readonly MoveAccess[]

const isClass = (id: string): id is ClassId => CLASS_IDS.some((known) => known === id)

/**
 * What a campaign's characters start with and may do (decision 576): their
 * level and their Pokédollars, each a number in a box; three keys that go
 * through their options, for natures, for the moves a Pokémon may know and
 * for forms; and the classes that are on (decision 625), several picked on a
 * wheel. Each has the value most campaigns keep. What each option means is
 * behind the (i).
 */
export function SetupCharacter({ pack, language, messages, words, chrome, draft, onChange, still }: SetupTabProps) {
  const text = messages.campaigns
  const dex = messages.creation.dex
  // The classes' words are not in the dictionaries yet (decision 664).
  const own = classWords(language)
  const [over, setOver] = useState<'classes' | 'about'>()

  return (
    <>
      <DexPage
        title={words.tabs.character}
        steps={chrome.steps}
        panel={chrome.panel}
        covered={chrome.covered || over !== undefined}
        foot={
          <>
            <DexKey shape="square" aria-label={dex.about} onClick={() => setOver('about')}>
              {dex.aboutKey}
            </DexKey>
            {chrome.said}
            {chrome.end}
          </>
        }
      >
        <div className="dn-campaign-character">
          <div className="dn-dex-keys">
            <CycleKey<CampaignRules['natures']>
              name={text.rules.natures}
              options={NATURES.map((id) => ({ id, word: words.character.natures[id] }))}
              value={draft.natures}
              rest="chosen"
              onChange={(natures) => onChange({ natures })}
              said={words.said}
            />
            <CycleKey<MoveAccess>
              name={text.rules.moveAccess}
              options={MOVE_ACCESS.map((id) => ({ id, word: words.character.moves[id] }))}
              value={draft.moveAccess}
              rest="level-up"
              onChange={(moveAccess) => onChange({ moveAccess })}
              said={words.said}
            />
            <CycleKey<FormsRuling> name={text.rules.forms} options={FORMS_RULES.map((id) => ({ id, word: words.character.forms[id] }))} value={draft.forms} rest="free" onChange={(forms) => onChange({ forms })} said={words.said} />
            <BarKey
              name={own.plural}
              value={draft.classes.length === CLASS_IDS.length ? words.all : text.rolesOn(draft.classes.length, CLASS_IDS.length)}
              lit={draft.classes.length !== CLASS_IDS.length}
              onClick={() => setOver('classes')}
            />
          </div>
          <div className="dn-campaign-character__boxes">
            <StepperBox
              short={words.character.levelShort}
              name={text.rules.startingLevel}
              value={draft.startingLevel}
              min={1}
              max={LEVEL_MAX}
              onChange={(startingLevel) => onChange({ startingLevel })}
              raiseLabel={text.raiseLevel}
              lowerLabel={text.lowerLevel}
            />
            <StepperBox
              short={words.character.moneyShort}
              name={text.rules.startingMoney}
              value={draft.startingMoney}
              min={0}
              max={STARTING_MONEY_MAX}
              onChange={(startingMoney) => onChange({ startingMoney })}
              raiseLabel={messages.creation.raise(text.rules.startingMoney)}
              lowerLabel={messages.creation.lower(text.rules.startingMoney)}
              bigStep={{ by: MONEY_STEP, raiseLabel: messages.creation.raiseBy(text.rules.startingMoney, MONEY_STEP), lowerLabel: messages.creation.lowerBy(text.rules.startingMoney, MONEY_STEP) }}
            />
          </div>
        </div>
      </DexPage>

      <PickTray
        open={over === 'classes'}
        title={own.plural}
        options={CLASS_IDS.map((id) => ({ id, name: own.names[id] }))}
        picked={draft.classes}
        // In the classes' own order, whatever the order of the presses.
        onChange={(picked) => onChange({ classes: classesInOrder(picked.filter(isClass)) })}
        onClose={() => setOver(undefined)}
        mark={(option) => isClass(option.id) && <ClassBadge class={option.id} />}
        about={(id) => {
          if (!isClass(id)) return undefined
          const opened = openedMoves(id, pack, language)
          return {
            // What it opens, then what it gives: what turning it on brings a character (decisions 610 and 662).
            lead: (
              <>
                {opened && <p className="dn-dex-move-about__facts">{own.campaign.opens(opened)}</p>}
                <p className="dn-dex-move-about__facts">{givenItems(id, pack, language)}</p>
              </>
            ),
            // Which Pokémon may take it.
            text: conditionOf(id, pack, language) ?? own.step.forAll,
          }
        }}
        all={{ word: words.all, said: own.campaign.everyOn }}
        none={{ word: words.none, said: own.campaign.noneOn }}
        words={{ close: dex.close, ok: dex.ok, keep: words.keep, drop: words.drop, empty: text.none }}
        still={still}
      />

      <Tray open={over === 'about'} title={words.tabs.character} closeLabel={dex.close} onClose={() => setOver(undefined)}>
        {/* Longer than the tray in French on a narrow phone: it scrolls, under a finger or the arrow keys. */}
        <div className="dn-campaign-about" tabIndex={0}>
          <p className="dn-tray__text">
            {text.rules.startingLevel}: {text.levelHint}
          </p>
          <p className="dn-tray__text">
            {text.rules.startingMoney}: {text.moneyHint}
          </p>
          {/* What each key is set to, in whole words, then what that means. */}
          <p className="dn-tray__text">
            {text.rules.natures}: {text.natures[draft.natures].name}. {text.natures[draft.natures].hint}
          </p>
          <p className="dn-tray__text">
            {text.rules.moveAccess}: {text.moveAccess[draft.moveAccess].name}. {text.moveAccess[draft.moveAccess].hint}
          </p>
          <p className="dn-tray__text">
            {text.rules.forms}: {text.forms[draft.forms].name}. {text.forms[draft.forms].hint} {text.forms.hint}
          </p>
          <p className="dn-tray__text">
            {own.plural}: {own.campaign.hint}
          </p>
        </div>
      </Tray>
    </>
  )
}
