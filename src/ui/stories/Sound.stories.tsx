import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useRef, useState } from 'react'
import { MusicScreen, wheelTracks } from '../../features/session/MusicScreen'
import { Options } from '../../features/options/Options'
import { type ListedTrack, type SoundList, loadSoundList } from '../../sound/list'
import type { MusicChoice } from '../../sound/music'
import { sound } from '../../sound/sound'
import { type AudioOut, createWebAudio } from '../../sound/web-audio'
import { OptionButton } from '../controls'
import { Screen } from '../Screen'
import { TopStrip } from '../top-strip'
import { pingLevel, useClock } from '../device'
import { Device, Note, Phone, Section, useBattleText, useLocale } from './board'

const meta = { title: 'Screens/Sound' } satisfies Meta
export default meta

/** The list of sounds as the app reads it; run `pnpm data` first. */
function useSoundList(): SoundList | 'missing' | undefined {
  const [list, setList] = useState<SoundList | 'missing'>()
  useEffect(() => {
    loadSoundList().then(setList, () => setList('missing'))
  }, [])
  return list
}

const MISSING = 'The list of sounds is not there: run `pnpm data` (or `node scripts/assets/sync-sounds.ts`) once the sounds are pinned.'

// --- The Options ------------------------------------------------------------

interface OptionsArgs {
  width: 320 | 412
}

export const OptionsSound: StoryObj<OptionsArgs> = {
  name: 'The Options’ sound',
  args: { width: 412 },
  argTypes: { width: { control: 'inline-radio', options: [320, 412] } },
  render: ({ width }) => (
    <>
      <Device width={width} height={width === 320 ? 568 : 839}>
        <Options offline={{ status: 'ready', updateAvailable: false, applyUpdate: () => undefined }} onCredits={() => undefined} onBack={() => undefined} />
      </Device>
      <Note>
        <strong>The Options’ sound (decisions 440 and 442; approved in decision 463).</strong> After the title screen’s animation, the device’s sound: MUTE
        ALL, a key that stays pressed while everything is muted; then MUSIC, EFFECTS, CRIES and INTERFACE, each a volume from 0 to 10 with the
        kit’s number field (− and +, held to go on, or typed). The interface’s sounds are a press, the cursor, a popup, a refusal; the effects
        a fight’s hits, falls and stat changes, and the title’s rain and thunder; the jingles follow the music (decision 447). Every choice is
        this browser’s own, and is heard at once on this board. The names in French: TOUT COUPER, MUSIQUE, EFFETS, CRIS, INTERFACE. A
        session’s own options show the same.
      </Note>
    </>
  ),
}

// --- The status bar -----------------------------------------------------------

/** One line of the status bar's story: what plays, and the music's volume as the speaker shows it. */
interface Playing {
  /** The track's name; nothing for the game master's silence. */
  name?: string
  bars: 0 | 1 | 2 | 3
  volume: number
}

function Strips() {
  const text = useBattleText().strip
  const clock = useClock(useLocale())
  const cases: { title: string; playing: Playing }[] = [
    { title: 'Volume 1 to 3: one bar', playing: { name: 'Pokémon Center', bars: 1, volume: 2 } },
    { title: 'Volume 4 to 6: two bars', playing: { name: 'Route 1', bars: 2, volume: 5 } },
    { title: 'Volume 7 to 10: three bars; a long name going by', playing: { name: 'Battle! (Black Kyurem/White Kyurem)', bars: 3, volume: 10 } },
    { title: 'Volume 0, or everything muted: slashed', playing: { name: 'Chargestone Cave', bars: 0, volume: 0 } },
    { title: 'The game master’s silence', playing: { bars: 3, volume: 8 } },
  ]
  const musicOf = ({ name, bars, volume }: Playing) =>
    name === undefined ? { name: text.silence, bars, label: text.silenceLabel } : { name, bars, label: bars === 0 ? text.mutedLabel(name) : text.musicLabel(name, volume) }
  const strips = (
    <>
      {cases.map(({ title, playing }) => (
        <Section key={title} title={title}>
          <Screen kind="touch" label="Strip">
            <TopStrip clock={clock} money={{ text: '2,450', label: '2,450 Pokédollars' }} ping={{ level: pingLevel(48), text: text.ping(48), label: text.pingLabel.good(48) }} battery={{ percent: 87, charging: true, text: text.battery(87), label: text.batteryLabel(87, true) }} music={musicOf(playing)} />
          </Screen>
        </Section>
      ))}
    </>
  )
  return (
    <>
      <Phone>
        <Note>
          <strong>What plays, in the status bar (decisions 444 and 461; approved in decision 463).</strong> In the middle of the strip, where it is today (a session’s
          hub, a fight’s commands and moves): a speaker with the music’s volume, at the left so that it never moves, then the music’s name, going
          by when it is too long as other long names do (decision 254). One bar from 1 to 3, two from 4 to 6, three from 7 to 10, slashed across
          in red at 0 and when everything is muted. SILENCE when the game master chose it. The speaker is Denborn’s own, eleven DS pixels by
          seven: the games show no volume. A screen reader hears the name and the figure. Nothing in it is pressed. These are drawn with the
          Pokédollars and a charging battery, the most the strip ever holds; below, the same at 320 pixels wide.
        </Note>
        {strips}
      </Phone>
      {/* A small phone's width: the strip's middle has the least room there. */}
      <div style={{ width: 320, padding: '0 0 24px' }}>{strips}</div>
    </>
  )
}

export const StatusBar: StoryObj = { name: 'What plays, in the status bar', render: () => <Strips /> }

// --- The game master's wheel ----------------------------------------------------

function GameMasterMusic({ fight }: { fight: boolean }) {
  const list = useSoundList()
  const [playing, setPlaying] = useState<MusicChoice | undefined>()
  const release = useRef<(() => void) | undefined>(undefined)
  useEffect(() => () => release.current?.(), [])
  if (list === undefined) return null
  if (list === 'missing') return <Note>{MISSING}</Note>
  const tracks = wheelTracks(list)
  const fallback = fight ? list.defaults.wild : list.defaults.session
  const play = (choice: MusicChoice): void => {
    setPlaying(choice)
    release.current?.()
    // Heard on this board's browser, as each device of the session would hear it.
    release.current = sound.claimMusic(fight ? { at: 'session', fight: { pick: choice } } : { at: 'session', pick: choice })
  }
  return (
    <>
      <Device width={412} height={839}>
        <MusicScreen tracks={tracks} playing={playing ?? fallback} fight={fight} onPlay={play} onBack={() => undefined} />
      </Device>
      <Note>
        <strong>The game master’s music (decisions 455 and 456; approved in decision 463).</strong> Opened from a MUSIC key on the game master’s screen, and
        from TOOLS during a fight. SILENCE first, then every track by its name, the battle themes marked so; the one playing lit. PLAY, or a
        press on the middle row, plays it for every player, each at their own volume, and it holds until the game master changes it or the
        session ends; a fight’s pick holds until the fight ends. Here, PLAY plays it on this browser. Until a pick, what plays is the session’s
        own track ({list.tracks[list.defaults.session]?.name}), and a fight’s is {list.tracks[list.defaults.wild]?.name}.
      </Note>
    </>
  )
}

export const GameMastersMusic: StoryObj<{ fight: boolean }> = {
  name: 'The game master’s music',
  args: { fight: false },
  render: ({ fight }) => <GameMasterMusic key={String(fight)} fight={fight} />,
}

// --- Every track and its loop -------------------------------------------------------

/** How long before a loop's end its jump is played from, in seconds: long enough to know where one is. */
const BEFORE_THE_JUMP = 6

function Tracks() {
  const list = useSoundList()
  const out = useRef<AudioOut | undefined>(undefined)
  const [heard, setHeard] = useState<string>()
  useEffect(() => () => out.current?.music(undefined), [])
  if (list === undefined) return null
  if (list === 'missing') return <Note>{MISSING}</Note>
  const play = async (id: string, track: ListedTrack, from: number): Promise<void> => {
    out.current ??= createWebAudio()
    const audio = out.current
    if (!audio) return
    await audio.resume()
    audio.gains({ music: 1, effects: 1, cries: 1, interface: 1 })
    const buffer = await audio.decode(await (await fetch(track.url)).arrayBuffer())
    audio.music({ buffer, loop: track.loop, from })
    setHeard(id)
  }
  const seconds = (value: number | undefined): string => (value === undefined ? '—' : value.toFixed(2))
  const roles: ListedTrack['role'][] = ['menu', 'mood', 'battle', 'victory', 'evolution']
  return (
    <Phone>
      <Note>
        <strong>The tracks and their loops (decisions 445, 446, 453 to 455, 458, 460; approved in decision 463).</strong> Every track the build keeps. FROM
        THE START plays it as it starts; THE JUMP plays it from {BEFORE_THE_JUMP} seconds before its loop’s end, to hear the jump back to its
        start. A loop found by measuring (data-sources/reports/sounds.md) is crossfaded over a tenth of a second; the menu’s is made to repeat
        exactly. Any track can be taken off the list, added, or given a loop by ear. The session’s own track is
        {' '}
        {list.tracks[list.defaults.session]?.name}: it can be another.
      </Note>
      {roles.map((role) => (
        <Section key={role} title={role}>
          {Object.entries(list.tracks)
            .filter(([, track]) => track.role === role)
            .map(([id, track]) => (
              <div key={id} className="dn-row" style={{ alignItems: 'center', marginBottom: 6 }}>
                <span style={{ flex: 1 }}>
                  {heard === id ? '▶ ' : ''}
                  {track.name} <small>(loop {seconds(track.loop?.start)} → {seconds(track.loop?.end)})</small>
                </span>
                <OptionButton onClick={() => void play(id, track, 0)}>FROM THE START</OptionButton>
                <OptionButton disabled={!track.loop} onClick={() => track.loop && void play(id, track, Math.max(0, track.loop.end - BEFORE_THE_JUMP))}>
                  THE JUMP
                </OptionButton>
              </div>
            ))}
        </Section>
      ))}
      <OptionButton
        onClick={() => {
          out.current?.music(undefined)
          setHeard(undefined)
        }}
      >
        STOP
      </OptionButton>
    </Phone>
  )
}

export const TracksAndLoops: StoryObj = { name: 'The tracks and their loops', render: () => <Tracks /> }

// --- The title's rain and thunder -------------------------------------------------------

function Weather() {
  const [raining, setRaining] = useState(false)
  useEffect(() => () => sound.rain(false), [])
  return (
    <Phone>
      <Note>
        <strong>The title screen’s rain and thunder (decision 459; approved in decision 463).</strong> Made by the app itself, in 8-bit style: the rain a steady
        hiss of coarse noise, the thunder a crack that rumbles away. On the title and the home only, at the effects’ volume; silent when the
        rain hangs (the title animation off, reduced motion). In the app each bolt brings its thunder; here, the keys play them. A first tap
        on the board starts its sound.
      </Note>
      <div className="dn-row">
        <OptionButton
          selected={raining}
          onClick={() => {
            sound.rain(!raining)
            setRaining(!raining)
          }}
        >
          RAIN
        </OptionButton>
        <OptionButton onClick={() => sound.cue({ cue: 'thunder' })}>THUNDER</OptionButton>
      </div>
    </Phone>
  )
}

export const RainAndThunder: StoryObj = { name: 'The title’s rain and thunder', render: () => <Weather /> }
