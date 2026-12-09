import { useId, useState } from 'react'
import { CAMPAIGN_CUTSCENES, cutsceneAt, cutsceneNumber } from '../../data/cutscenes'
import { iconShown, lookOf } from '../../domain/campaign-look'
import { placeOf } from '../../scene3d/layout'
import { CAMPAIGN_NAME_MAX } from '../../shared/schema/campaign'
import { CUTSCENES_MAX } from '../../shared/schema/look'
import { BarKey, DexKey, DexPage, PickTray, Tray } from '../../ui/dex'
import { CampaignIconPicture } from './CampaignIconPicture'
import type { SetupTabProps } from './CampaignSetup'

/** What of a campaign's look is chosen on a wheel that has the screen to itself. */
export type LookPick = 'scene' | 'icon'

export interface SetupInfosProps extends SetupTabProps {
  /** Opens the wheel one part of the look is chosen on. */
  onPick: (pick: LookPick) => void
}

/**
 * What a campaign is called and what it looks like (decisions 573, 576 and
 * 594): its name, the one thing it must be given, with its icon beside it;
 * then a key each for the place its pages show, its cutscenes and its icon,
 * saying what each is set to. A key opens the wheel it is chosen on; the
 * cutscenes, several at once, are picked on a wheel in a tray, and each comes
 * onto the top screen as it is picked. The top screen shows the place, the
 * cutscenes and the name as they are set. Who sees its name is behind the (i).
 */
export function SetupInfos({ pack, language, messages, words, chrome, draft, onChange, onPick, still }: SetupInfosProps) {
  const text = messages.campaigns
  const dex = messages.creation.dex
  const nameId = useId()
  const [over, setOver] = useState<'cutscenes' | 'about'>()
  const { look } = draft
  const icon = iconShown(look.icon, pack)
  // Those the app has: one it does not have is not drawn, and is not counted.
  const cutscenes = look.cutscenes.filter((id) => cutsceneAt(id) !== undefined)
  const first = cutscenes[0] === undefined ? undefined : cutsceneNumber(cutscenes[0])
  const panels = CAMPAIGN_CUTSCENES.panels.map((panel) => ({ id: panel.id, name: words.infos.cutsceneOf(cutsceneNumber(panel.id) ?? 0) }))
  return (
    <>
      <DexPage
        title={words.tabs.infos}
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
        <div className="dn-campaign-infos">
          <div className="dn-campaign-infos__top">
            <div className="dn-dex-field">
              <label className="dn-dex-field__label" htmlFor={nameId}>
                {text.rules.name}
              </label>
              <input
                id={nameId}
                className="dn-dex-field__input"
                type="text"
                value={draft.name}
                maxLength={CAMPAIGN_NAME_MAX}
                placeholder={text.newTitle}
                autoComplete="off"
                enterKeyHint="done"
                onChange={(event) => onChange({ name: event.target.value })}
              />
            </div>
            {/* Decoration: the ICON key names it. */}
            <span className="dn-dex-slab dn-campaign-infos__icon" aria-hidden="true">
              <CampaignIconPicture pack={pack} icon={look.icon} />
            </span>
          </div>
          <div className="dn-dex-keys">
            <BarKey name={words.infos.scene} value={messages.encounters.scene.places[placeOf(look.scene)]} onClick={() => onPick('scene')} />
            {/* None; one, by its number; several, how many. */}
            <BarKey
              name={words.infos.cutscenes}
              value={cutscenes.length === 0 || first === undefined ? words.infos.noCutscene : cutscenes.length === 1 ? words.infos.cutsceneOf(first) : String(cutscenes.length)}
              lit={cutscenes.length > 0}
              onClick={() => setOver('cutscenes')}
            />
            <BarKey
              name={words.infos.icon}
              value={icon === undefined ? words.infos.noIcon : (icon.kind === 'item' ? icon.item : icon.pokemon).name[language]}
              lit={icon !== undefined}
              onClick={() => onPick('icon')}
            />
          </div>
        </div>
      </DexPage>

      <PickTray
        open={over === 'cutscenes'}
        title={words.infos.cutscenes}
        options={panels}
        picked={cutscenes}
        // In the order of their numbers, which is the order they are drawn and come in.
        onChange={(picked) => onChange({ look: lookOf(look.scene, look.icon, picked) })}
        onClose={() => setOver(undefined)}
        about={() => ({ text: words.infos.cutscenesKept(cutscenes.length, CUTSCENES_MAX) })}
        none={{ word: words.none, said: words.infos.noCutscene }}
        most={CUTSCENES_MAX}
        words={{ close: dex.close, ok: dex.ok, keep: words.keep, drop: words.drop, empty: words.infos.noCutscene }}
        still={still}
      />
      <Tray open={over === 'about'} title={words.tabs.infos} closeLabel={dex.close} onClose={() => setOver(undefined)}>
        <p className="dn-tray__text">
          {text.rules.name}: {text.nameHint}
        </p>
      </Tray>
    </>
  )
}
