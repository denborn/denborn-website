import { useState } from 'react'
import { useMessages } from '../../i18n'
import { type MusicChoice, SILENCE } from '../../sound/music'
import type { ListedTrack, SoundList } from '../../sound/list'
import { DualScreen, Screen, ScrollingText } from '../../ui'
import { DexKey, DexLamp, DexPage, StepBar, Wheel } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { DEX } from '../creation/Creation'
import { DEN, DenScreen } from '../home/DenScreen'
import { SHEET_WHEEL } from '../sheet/BagTab'
import '../sheet/sheet.css'

/** A track the wheel offers: its id, its name, and whether it is a fight's. */
export interface OfferedTrack {
  id: MusicChoice
  name: string
  role: ListedTrack['role']
}

/** The tracks of the game master's wheel (decision 456): the moods, then the battle themes, each by name. */
export function wheelTracks(list: SoundList): OfferedTrack[] {
  return Object.entries(list.tracks)
    .filter(([, track]) => track.role === 'mood' || track.role === 'battle')
    .sort(([, a], [, b]) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'mood' ? -1 : 1))
    .map(([id, track]) => ({ id: id as MusicChoice, name: track.name, role: track.role }))
}

export interface MusicScreenProps {
  /** The tracks on the wheel, in the order they come after SILENCE. */
  tracks: readonly OfferedTrack[]
  /** What plays: the game master's pick, or the track that plays when there is none. */
  playing: MusicChoice
  /** The music of a fight rather than of the session (decision 455). */
  fight?: boolean
  onPlay: (choice: MusicChoice) => void
  onBack: () => void
}

/**
 * The game master's music for the players (decision 456), in the Pokédex: a
 * wheel of SILENCE then every track by its name, the battle themes marked so,
 * the one playing with its lamp lit. PLAY, or a press on the middle row,
 * plays the one in the middle for everyone; it holds until the game master
 * changes it or the session ends, and in a fight until the fight ends.
 */
export function MusicScreen({ tracks, playing, fight = false, onPlay, onBack }: MusicScreenProps) {
  const text = useMessages().session.host.music
  const back = useMessages().session.hub.back
  const still = usePrefersReducedMotion()
  const rows = [{ id: SILENCE as MusicChoice, name: text.silence, role: undefined }, ...tracks]
  const [looked, setLooked] = useState<string>(playing)
  const title = fight ? text.fightTitle : text.title
  const playingName = rows.find((row) => row.id === playing)?.name
  return (
    <DualScreen>
      <DenScreen key={DEN} label={title} />
      <Screen key={DEX} kind="dex" label={title}>
        <DexPage
          title={title}
          steps={<StepBar label={title} steps={[]} current="" onStep={() => undefined} back={{ label: back, onBack }} />}
          foot={
            <>
              <p className="dn-dex-foot__said" role="status">
                {playing === SILENCE ? text.playingSilence : playingName && text.playing(playingName)}
              </p>
              <DexKey shape="go" onClick={() => onPlay(looked as MusicChoice)}>
                {text.play}
              </DexKey>
            </>
          }
        >
          <div className="dn-team-wheel">
            <Wheel
              label={text.list}
              items={rows}
              centred={looked}
              onCentre={setLooked}
              onPick={(id) => onPlay(id as MusicChoice)}
              size={SHEET_WHEEL}
              empty=""
              row={(one, lit) => (
                <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                  {/* Lit for the one playing: said in words too, for whoever does not see it. */}
                  <DexLamp on={one.id === playing} />
                  <span className="dn-dex-bar__name">{lit ? <ScrollingText text={one.name} still={still} /> : one.name}</span>
                  {one.id === playing && <span className="dn-visually-hidden">({text.lit})</span>}
                  {one.role === 'battle' && <span className="dn-dex-bar__end">{text.battle}</span>}
                </span>
              )}
            />
          </div>
        </DexPage>
      </Screen>
    </DualScreen>
  )
}
