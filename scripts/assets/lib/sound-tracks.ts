/**
 * The list of tracks Denborn plays, as data-sources/sound-tracks.json writes
 * it: the owner's, chosen on the board (decision 446).
 */
import type { Jingle } from '../../../src/sound/cues.ts'
import type { TrackId } from '../../../src/sound/music.ts'

export type Soundtrack = 'bw' | 'b2w2'

export interface TrackEntry {
  /** Where it comes from, then its name: "bw.pokemon-center". */
  id: TrackId
  /** The soundtrack's own English title. */
  name: string
  from: Soundtrack
  /** The original's file name in the soundtrack's item on archive.org. */
  file: string
  role: 'mood' | 'battle' | 'victory' | 'evolution' | 'jingle'
  jingle?: Jingle
  /** Where it loops, in seconds, when set by ear: it wins over the loop found when pinning. */
  loop?: { start: number; end: number }
}

export interface ShowdownTheme {
  id: TrackId
  file: string
  name: string
  game: string
  role: 'battle'
  /** Showdown's own loop, in milliseconds (battle-animations.ts, MIT): measured again when pinning, around it. */
  loopMs: { start: number; end: number }
}

export interface TrackList {
  soundtracks: Record<Soundtrack, { item: string; title: string }>
  defaults: { session: TrackId; wild: TrackId; victory: TrackId; evolution: TrackId; menu: TrackId }
  /** The menu's music's own title (decision 458). */
  menuName: string
  tracks: TrackEntry[]
  showdown: ShowdownTheme[]
}
