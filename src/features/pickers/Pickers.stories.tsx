import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import type { ItemStack } from '../../shared/schema/common'
import { ItemIconImage, Screen } from '../../ui'
import { DexKey, DexPage, StepBar } from '../../ui/dex'
import { STEP_ICONS, itemSheetIcon } from '../../data/sprites'
import { Note, Phone, useLocale, usePack } from '../../ui/stories/board'
import { en } from '../../i18n/en'
import { fr } from '../../i18n/fr'
import { StacksWheel } from './StacksWheel'

function Stacks() {
  const pack = usePack()
  const locale = useLocale()
  const words = (locale === 'fr' ? fr : en).campaigns.setup
  const [stacks, setStacks] = useState<ItemStack[]>([
    { item: 'potion', quantity: 3 },
    { item: 'oranberry', quantity: 2 },
  ])
  const [search, setSearch] = useState('')
  return (
    <Phone>
      <Note>
        Decisions 578 and 582: several items chosen, each with how many, as a campaign’s objects and an encounter’s Bag are. Every item on the wheel, those
        chosen when it opened first, with their lamp lit and their count; the box counts the one in the middle, from none; a press on the middle row takes one, or
        puts back all there were. Here three kinds at most, 99 of each: with three chosen, a fourth cannot be counted up. The key narrows the wheel to the names
        with “ball” in them, as a search does.
      </Note>
      <Screen kind="dex" label="Items with their counts">
        <DexPage
          title="Items"
          steps={<StepBar label="Steps" steps={[{ id: 'items', name: 'Items', icon: <ItemIconImage icon={itemSheetIcon(STEP_ICONS.items)} scale={0.75} />, done: false, open: true }]} current="items" onStep={() => undefined} back={{ label: 'Back', onBack: () => undefined }} />}
          foot={
            <>
              <DexKey on={search !== ''} onClick={() => setSearch(search === '' ? 'ball' : '')}>
                BALL
              </DexKey>
              <p className="dn-dex-foot__said">{words.objects.given(stacks.length)}</p>
            </>
          }
        >
          <StacksWheel
            pack={pack}
            language={locale}
            stacks={stacks}
            onChange={setStacks}
            most={{ kinds: 3, ofEach: 99 }}
            search={search}
            words={{ list: 'Items', none: words.objects.noneFound, countShort: words.objects.countShort, countName: words.objects.countName, raise: (name) => `One ${name} more`, lower: (name) => `One ${name} fewer` }}
            still={false}
          />
        </DexPage>
      </Screen>
    </Phone>
  )
}

const meta = { title: 'Components/Pickers', parameters: { layout: 'fullscreen' } } satisfies Meta

export default meta

export const ItemsWithCounts: StoryObj<typeof meta> = { name: 'Items, each with how many', render: () => <Stacks /> }
