import type { Meta, StoryObj } from '@storybook/react-vite'
import type { OfflineState } from '../../pwa/use-offline-status'
import { Note, Phone } from '../../ui/stories/board'
import { BattleAnimationsChoice, Options } from './Options'
import { Screen as DsScreen } from '../../ui/Screen'

interface Args {
  /** How far the device is from working offline. */
  offline: 'ready' | 'fetching' | 'stalled'
}

const meta = {
  title: 'Screens/Options',
  argTypes: { offline: { control: 'inline-radio', options: ['ready', 'fetching', 'stalled'] } },
  args: { offline: 'ready' },
} satisfies Meta<Args>
export default meta

const STATES: Record<Args['offline'], Pick<OfflineState, 'status' | 'sprites'>> = {
  ready: { status: 'ready' },
  fetching: { status: 'sprites', sprites: { done: 120, of: 173, stalled: false } },
  stalled: { status: 'sprites', sprites: { done: 0, of: 173, stalled: true } },
}

export const Screen: StoryObj<Args> = {
  render: ({ offline }) => (
    <Phone>
      <Options offline={{ ...STATES[offline], updateAvailable: false, applyUpdate: () => undefined }} onCredits={() => undefined} onBack={() => undefined} />
      <Note>
        The Options: the device’s choices, then the system check. Under the check’s facts, which sprites the device keeps for offline use
        (decision 385): those of what it plays, fetched ahead, or every one, with how many files and megabytes that is once the artwork’s lock
        says so. The count beside “Offline use” is of the sprites the device is to keep: of what it plays, or of all once it chose so. The
        choice here is the board’s own browser’s: pressing it changes what this browser keeps.
      </Note>
    </Phone>
  ),
}

/** The Battle scene choice on its own (decisions 443, 476 and 481). */
export const BattleScene: StoryObj<Args> = {
  render: () => (
    <Phone>
      <DsScreen kind="touch" label="Battle scene">
        <div className="dn-stack">
          <BattleAnimationsChoice />
        </div>
      </DsScreen>
      <Note>
        Black and White&rsquo;s Battle Scene (decision 443), named &ldquo;Battle scene&rdquo; ON/OFF as the other choices are written, and
        &ldquo;Animation combat&rdquo; OUI/NON in French (my reading of the French games&rsquo; word, to confirm). Off (decision 476): no animation of a move,
        a status, a stat or a weather, nor a move&rsquo;s sound; cries, hits and falls are heard; a doll, a weather, a terrain still show, standing
        still. On by default. Approved with the animations (decision 481): it is among the device&rsquo;s choices, in the Options and in a session.
      </Note>
    </Phone>
  ),
}
