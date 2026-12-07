import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Account } from '../../features/account/Account'
import { Credits } from '../../features/credits/Credits'
import { DEN, DenScreen } from '../../features/home/DenScreen'
import { Home } from '../../features/home/Home'
import { LoadingScreen } from '../../features/home/LoadingScreen'
import { DualScreen, DualScreenFrame } from '../DualScreen'
import { Screen } from '../Screen'
import { DenInside } from '../den-inside'
import { skyAt } from '../sky'
import { Device, Note, Phone, Section } from './board'

/** The windows the DS is judged in: their name on the board, their size in CSS pixels. */
const WINDOWS = [
  { name: 'A small phone', width: 320, height: 568 },
  { name: 'A phone, the app installed', width: 412, height: 839 },
  { name: 'A phone, in a browser with its bars', width: 393, height: 660 },
  { name: 'A laptop’s window', width: 960, height: 650 },
  { name: 'A phone on its side', width: 844, height: 390 },
] as const

function Windows() {
  return (
    <div className="sb-stack" style={{ justifyItems: 'center' }}>
      <Note>
        The app is a DS (decisions 214 to 216): two screens, one over the other, each exactly 4:3, each showing its own thing. Together they
        are as large as fits in the window, never wider than 480 px, with black around them; the window itself never scrolls. What is longer
        than the bottom screen scrolls inside it: here the credits, under the den in the rain that a page with nothing of its own shows on
        top (decision 217). The one exception is the last window. The DS is never drawn narrower than 320 px, the narrowest phone the kit
        is made for, so a window under 480 px high scrolls down to the bottom screen: a phone on its side, or a page enlarged four times in
        a browser.
      </Note>
      {WINDOWS.map(({ name, width, height }) => (
        <Section key={name} title={`${name}: ${width} × ${height}`}>
          <Device width={width} height={height}>
            <Credits onBack={() => undefined} />
          </Device>
        </Section>
      ))}
    </div>
  )
}

/** Three of the app's screens in the app's own frame, to go between as the app does. */
function Changes() {
  const [at, setAt] = useState<'loading' | 'home' | 'account'>('home')
  return (
    <Phone>
      <Note>
        How a screen changes (decisions 218 and 219). The two screens stay; nothing fades. Press ACCOUNT, then BACK: the den is the same
        screen on both, so it carries on and its rain never stops, while the bottom screen’s pieces fly out and the next ones fly in. The
        title goes up over the top edge; rows go out by the left when going further in and by the right when coming back; a button goes
        by the side it is nearest to. “Loading” has another backdrop on top: black stripes sweep in from both sides, close, and sweep on
        off the next screen. With reduced motion a screen is replaced at once. All of it is Denborn’s own, after the games’ battle menu
        and the stripes before a fight, and is to be judged here.
      </Note>
      <div className="sb-tools">
        <button type="button" onClick={() => setAt('loading')}>
          Loading
        </button>
        <button type="button" onClick={() => setAt('home')}>
          Home
        </button>
      </div>
      <Device width={412} height={839}>
        <DualScreenFrame route={at} depth={at === 'account' ? 1 : 0}>
          {at === 'loading' && <LoadingScreen />}
          {at === 'home' && (
            <Home titled={false} animated onStart={() => undefined} onOpen={(entry) => entry === 'account' && setAt('account')} onUpdate={undefined} />
          )}
          {at === 'account' && <Account onBack={() => setAt('home')} />}
        </DualScreenFrame>
      </Device>
    </Phone>
  )
}

/** Where the board's player is: choosing who comes in, on a session's hub, on a sheet opened from it, in a fight on its commands, or on a list inside that fight. */
type Place = 'room' | 'hub' | 'sheet' | 'fight' | 'list'

/** The screens of a session as far as the frame can tell them apart: their backdrops, with nothing on them. */
function Taken() {
  const [at, setAt] = useState<Place>('room')
  return (
    <Phone>
      <Note>
        The changes of screen a session brings. A player let in (decision 377): from the choice to the hub the backdrop stays, the
        den’s inside, and the den’s light pours down the bottom screen in squares of 8 pixels, a ragged front in the light’s own
        four pinks, 0.32 s; over the hub it holds 0.08 s, then breaks up from the bottom up, each square lifting half a square before
        it goes, 0.4 s. From the hub to a sheet the Pokédex opens on both screens together, and shuts on both coming back: the hub is
        no screen of the Pokédex. A fight takes both screens at once (decision 362), as the games do on two screens.
        The top one plays “Trapped”, one of the transitions of Guilherme Simões’ “Shaders Case Study: Pokémon Battle Transitions”,
        which the owner picked: eleven black slabs close on it one after the other, each cut by a line that turns round the middle
        and passes nearer it, the four large ones first and then faster and faster, in 1.5 s as in the article. The bottom one plays
        nothing of it: it goes to black in 0.2 s as the slabs start, and stays black. Then both come back from black onto the fight,
        in 0.2 s. The rhythm is the article’s (its gradient’s eleven levels); the shapes are Denborn’s own, cut for a 4:3 screen. It
        is played once, as the fight starts (decision 376): inside the fight, from its commands to a list and back, the bottom screen
        changes by the stripes as it always did, with no fade. With reduced motion a screen is replaced at once.
      </Note>
      <div className="sb-tools">
        <button type="button" onClick={() => setAt('room')}>
          The choice
        </button>
        <button type="button" onClick={() => setAt('hub')}>
          {at === 'room' ? 'Let in: the hub' : 'The hub'}
        </button>
        <button type="button" onClick={() => setAt('sheet')}>
          A sheet
        </button>
        <button type="button" onClick={() => setAt('fight')}>
          A fight starts
        </button>
        <button type="button" disabled={at !== 'fight' && at !== 'list'} onClick={() => setAt(at === 'list' ? 'fight' : 'list')}>
          {at === 'list' ? 'Inside the fight: back to the commands' : 'Inside the fight: a list'}
        </button>
      </div>
      <Device width={412} height={839}>
        <DualScreenFrame route={at === 'list' ? 'fight' : at === 'room' ? 'hub' : at} depth={at === 'hub' || at === 'room' ? 0 : 1}>
          {(at === 'room' || at === 'hub') && (
            <DualScreen depth={at === 'hub' ? 1 : 0} fight="none">
              <DenScreen key={DEN} label="The den" animated weather="clear" sky={skyAt(12)} />
              {at === 'room' ? (
                <Screen key="room" kind="den" label="The choice">
                  <DenInside />
                </Screen>
              ) : (
                <Screen key="hub" kind="den" arrival="light" label="The hub">
                  <DenInside />
                </Screen>
              )}
            </DualScreen>
          )}
          {at === 'sheet' && (
            <DualScreen>
              <Screen key="pokedex" kind="dex" label="A sheet" />
              <Screen key="sheet" kind="dex" label="A sheet" />
            </DualScreen>
          )}
          {(at === 'fight' || at === 'list') && (
            <DualScreen depth={at === 'list' ? 1 : 0} fight="started">
              <Screen key="scene" kind="scene" label="A fight" />
              {at === 'list' ? <Screen key="list" kind="menu" label="A list of the fight" /> : <Screen key="touch" kind="touch" label="A fight" />}
            </DualScreen>
          )}
        </DualScreenFrame>
      </Device>
    </Phone>
  )
}

const meta = { title: 'Screens/The DS' } satisfies Meta
export default meta

export const InEveryWindow: StoryObj = { render: () => <Windows /> }
export const Changing: StoryObj = { render: () => <Changes /> }
export const TakenByAFight: StoryObj = { name: 'A session’s screens: let in, the Pokédex, a fight', render: () => <Taken /> }
