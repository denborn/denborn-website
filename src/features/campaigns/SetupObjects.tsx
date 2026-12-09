import { useState } from 'react'
import { CAMPAIGN_ITEMS_MAX, CAMPAIGN_ITEM_QUANTITY_MAX } from '../../shared/schema/rules'
import { TextField } from '../../ui'
import { DexKey, DexPage, Tray } from '../../ui/dex'
import { StacksWheel } from '../pickers/StacksWheel'
import type { SetupTabProps } from './CampaignSetup'

/**
 * The objects a campaign gives every character (decision 578), with the
 * pack of its role: every item on a wheel, those given with their lamp lit
 * and their count, and beside it how many of the one in the middle. SEARCH
 * narrows the wheel to a name; what they are for is behind the (i). None is
 * given until some are chosen.
 */
export function SetupObjects({ pack, language, messages, words, chrome, draft, onChange, still }: SetupTabProps) {
  const text = messages.campaigns
  const creation = messages.creation
  const [over, setOver] = useState<'search' | 'about'>()
  const [search, setSearch] = useState('')
  return (
    <>
      <DexPage
        title={words.tabs.objects}
        steps={chrome.steps}
        panel={chrome.panel}
        covered={chrome.covered || over !== undefined}
        foot={
          <>
            <DexKey on={search.trim() !== '' || undefined} onClick={() => setOver('search')}>
              {creation.dex.species.searchKey}
            </DexKey>
            <DexKey shape="square" aria-label={creation.dex.about} onClick={() => setOver('about')}>
              {creation.dex.aboutKey}
            </DexKey>
            {chrome.problem ?? (
              <p className="dn-dex-foot__said" role="status">
                {words.objects.given(draft.items.length)}
              </p>
            )}
            {chrome.end}
          </>
        }
      >
        <StacksWheel
          pack={pack}
          language={language}
          stacks={draft.items}
          onChange={(items) => onChange({ items })}
          most={{ kinds: CAMPAIGN_ITEMS_MAX, ofEach: CAMPAIGN_ITEM_QUANTITY_MAX }}
          search={search}
          words={{
            list: text.rules.items,
            none: words.objects.noneFound,
            countShort: words.objects.countShort,
            countName: words.objects.countName,
            raise: text.oneMore,
            lower: text.fewer,
          }}
          still={still}
        />
      </DexPage>

      <Tray open={over === 'search'} title={text.itemSearch} closeLabel={creation.dex.close} onClose={() => setOver(undefined)}>
        <form
          className="dn-tray__form"
          onSubmit={(event) => {
            event.preventDefault()
            setOver(undefined)
          }}
        >
          <TextField label={text.itemSearch} value={search} onChange={setSearch} type="search" autoComplete="off" enterKeyHint="search" data-tray-first />
          <DexKey shape="go" onClick={() => setOver(undefined)}>
            {creation.dex.ok}
          </DexKey>
        </form>
      </Tray>

      <Tray open={over === 'about'} title={words.tabs.objects} closeLabel={creation.dex.close} onClose={() => setOver(undefined)}>
        <p className="dn-tray__text">{text.itemsHint}</p>
      </Tray>
    </>
  )
}
