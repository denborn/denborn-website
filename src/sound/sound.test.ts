import { describe, expect, it } from 'vitest'
import type { AudioState } from './gate'
import type { SoundList } from './list'
import { SILENCE } from './music'
import { type SoundDeps, createSound } from './sound'
import { SOUND_FILES } from './table'
import type { SoundChoices } from './volume'
import type { AudioOut } from './web-audio'

/** A buffer as the fake audio decodes it: the URL it came from. */
type FakeBuffer = AudioBuffer & { url: string }

/** The browser's audio, as a test sees it: what it was asked to play. */
function fakeAudio() {
  const asked: string[] = []
  let state: AudioState = 'suspended'
  let ended: (() => void) | undefined
  const listeners = new Set<() => void>()
  const out: AudioOut = {
    state: () => state,
    resume: () => {
      state = 'running'
      for (const listener of listeners) listener()
      return Promise.resolve()
    },
    onState: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    hide: (hidden) => asked.push(hidden ? 'hidden' : 'shown'),
    gains: (gains) => asked.push(`gains ${gains.music} ${gains.effects} ${gains.cries} ${gains.interface}`),
    decode: (bytes) => Promise.resolve({ url: new TextDecoder().decode(bytes) } as FakeBuffer),
    play: (buffer, kind, options = {}) => {
      asked.push(`play ${(buffer as FakeBuffer).url} ${kind}${options.rate && options.rate !== 1 ? (options.rate < 1 ? ' lowered' : ` rate ${options.rate}`) : ''}${options.gain !== undefined && options.gain !== 1 ? ` gain ${options.gain}` : ''}`)
      ended = options.ended
      return () => undefined
    },
    music: (track) => asked.push(track ? `music ${(track.buffer as FakeBuffer).url} from ${track.from ?? 0}` : 'music none'),
    musicAt: () => 12,
    rain: (falling) => asked.push(falling ? 'rain' : 'no rain'),
    thunder: () => asked.push('thunder'),
  }
  return { out, asked, end: () => ended?.(), stop: (to: AudioState) => (state = to) }
}

const LIST: SoundList = {
  versions: { cries: 'c1', music: 'm1' },
  files: Object.fromEntries(SOUND_FILES.map((file) => [file, `/${file}`])) as SoundList['files'],
  tracks: {
    'menu.dungeon': { name: 'Mysterious Dungeon', url: '/menu', role: 'menu' },
    'bw.center': { name: 'Pokémon Center', url: '/center', role: 'mood' },
    'bw.cave': { name: 'Chargestone Cave', url: '/cave', role: 'mood' },
    'bw.wild': { name: 'Battle! (Wild Pokémon)', url: '/wild', role: 'battle' },
    'bw.victory': { name: 'Victory! (Wild Pokémon)', url: '/victory', role: 'victory' },
    'bw.evolution': { name: 'Evolution', url: '/evolution', role: 'evolution' },
  },
  defaults: { menu: 'menu.dungeon', session: 'bw.center', wild: 'bw.wild', victory: 'bw.victory', evolution: 'bw.evolution' },
  cries: { pikachu: '/cries/pikachu.mp3' },
}

/** A page whose events a test sends; clicks land on a key unless told otherwise. */
function fakePage() {
  const listeners = new Map<string, ((event: Event) => void)[]>()
  let hidden = false
  const send = (type: string, event: Partial<Event> = {}): void => {
    for (const listener of listeners.get(type) ?? []) listener({ isTrusted: true, ...event } as Event)
  }
  const key = (sound?: string) => ({ closest: () => ({ getAttribute: (name: string) => (name === 'data-sound' ? (sound ?? null) : null) }) })
  return {
    page: { hidden: () => hidden, listen: (type: string, listener: (event: Event) => void) => listeners.set(type, [...(listeners.get(type) ?? []), listener]) },
    tap: (sound?: string) => {
      send('pointerup')
      send('click', { target: key(sound) as unknown as EventTarget })
    },
    hide: (now: boolean) => {
      hidden = now
      send('visibilitychange')
    },
    send,
  }
}

function setUp(choices: SoundChoices = { mute: 'heard', volumes: { music: '10', effects: '10', cries: '10', interface: '10' } }) {
  const audio = fakeAudio()
  const page = fakePage()
  const frames: (() => void)[] = []
  let chosen = choices
  const changed = new Set<() => void>()
  const deps: SoundDeps = {
    makeOut: () => audio.out,
    list: () => Promise.resolve(LIST),
    animationSounds: () => Promise.resolve({ 'made-up-hit': '/animations/sounds/made-up-hit.wav', 'made-up-zap': '/animations/sounds/made-up-zap.wav' }),
    store: () => ({ bytes: (url) => Promise.resolve(new TextEncoder().encode(url).buffer) }),
    nextFrame: (run) => frames.push(run),
    choices: { get: () => chosen, subscribe: (listener) => (changed.add(listener), () => changed.delete(listener)) },
    page: page.page,
  }
  const sound = createSound(deps)
  sound.start()
  /** Ends the frame, and lets what it started finish. */
  const frame = async (): Promise<void> => {
    for (const run of frames.splice(0)) run()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  const choose = (next: SoundChoices): void => {
    chosen = next
    for (const listener of changed) listener()
  }
  return { sound, audio, page, frame, choose }
}

describe('the sound of the game', () => {
  it('plays nothing before the first tap, and hears that tap', async () => {
    const { sound, audio, page, frame } = setUp()
    sound.cue({ cue: 'press' })
    await frame()
    expect(audio.asked.filter((line) => line.startsWith('play'))).toEqual([])
    page.tap()
    await frame()
    expect(audio.asked).toContain('play /interface.decision interface')
    // And the menu's music starts with it.
    expect(audio.asked).toContain('music /menu from 0')
  })

  it('hears a key that goes back as going back, and nothing of a key that makes its own sound', async () => {
    const { audio, page, frame } = setUp()
    page.tap()
    await frame()
    page.tap('back')
    await frame()
    page.tap('none')
    await frame()
    expect(audio.asked.filter((line) => line.startsWith('play'))).toEqual(['play /interface.decision interface', 'play /interface.cancel interface'])
  })

  it("hears a press that opens a popup as the popup's opening", async () => {
    const { sound, audio, page, frame } = setUp()
    page.tap()
    await frame()
    page.tap()
    sound.cue({ cue: 'open' })
    await frame()
    expect(audio.asked.filter((line) => line.startsWith('play')).at(-1)).toBe('play /interface.open interface')
  })

  it('ignores a press the page made itself', async () => {
    const { audio, page, frame } = setUp()
    page.tap()
    await frame()
    page.send('click', { isTrusted: false, target: { closest: () => ({ getAttribute: () => null }) } as unknown as EventTarget })
    await frame()
    expect(audio.asked.filter((line) => line.startsWith('play'))).toHaveLength(1)
  })

  it('plays the music of the place claimed last, and the menu’s again once it is let go', async () => {
    const { sound, audio, page, frame } = setUp()
    page.tap()
    await frame()
    const leave = sound.claimMusic({ at: 'session' })
    await frame()
    expect(audio.asked.at(-1)).toBe('music /center from 0')
    expect(sound.playing()).toEqual({ id: 'bw.center', name: 'Pokémon Center' })
    const leaveFight = sound.claimMusic({ at: 'session', fight: {} })
    await frame()
    expect(audio.asked.at(-1)).toBe('music /wild from 0')
    leaveFight()
    leave()
    await frame()
    expect(audio.asked.at(-1)).toBe('music /menu from 0')
  })

  it('changes nothing when the music asked for is the one playing', async () => {
    const { sound, audio, page, frame } = setUp()
    page.tap()
    await frame()
    const before = audio.asked.filter((line) => line.startsWith('music')).length
    const leave = sound.claimMusic({ at: 'outside' })
    await frame()
    leave()
    await frame()
    expect(audio.asked.filter((line) => line.startsWith('music'))).toHaveLength(before)
  })

  it("plays the game master's silence as no music, and shows it as silence", async () => {
    const { sound, audio, page, frame } = setUp()
    page.tap()
    await frame()
    sound.claimMusic({ at: 'session', pick: SILENCE })
    await frame()
    expect(audio.asked.at(-1)).toBe('music none')
    expect(sound.playing()).toEqual({ id: SILENCE })
  })

  it('pauses the music for a jingle, and brings it back where it was', async () => {
    const { sound, audio, page, frame } = setUp()
    page.tap()
    await frame()
    sound.cue({ cue: 'jingle', jingle: 'healed' })
    await frame()
    expect(audio.asked.slice(-2)).toEqual(['music none', 'play /jingle.healed music'])
    audio.end()
    await frame()
    expect(audio.asked.at(-1)).toBe('music /menu from 12')
  })

  it('cries lowered as a Pokémon falls, and stays silent for a cry it has not', async () => {
    const { sound, audio, page, frame } = setUp()
    page.tap()
    await frame()
    sound.cue({ cue: 'cry', species: 'pikachu', lowered: true })
    sound.cue({ cue: 'cry', species: 'missingno', lowered: false })
    await frame()
    expect(audio.asked.filter((line) => line.includes('cries'))).toEqual(['play /cries/pikachu.mp3 cries lowered'])
  })

  it('drops what is asked while the page is hidden or the audio stopped for a call, and keeps the music', async () => {
    const { sound, audio, page, frame } = setUp()
    page.tap()
    await frame()
    page.hide(true)
    sound.cue({ cue: 'hit', effect: 'super' })
    await frame()
    expect(audio.asked).toContain('hidden')
    expect(audio.asked.filter((line) => line.includes('hitSuper'))).toEqual([])
    page.hide(false)
    audio.stop('interrupted')
    sound.cue({ cue: 'statUp' })
    await frame()
    expect(audio.asked.filter((line) => line.includes('statUp'))).toEqual([])
  })

  it('does not play, once the page shows again, what was asked while it was hidden', async () => {
    const { sound, audio, page, frame } = setUp()
    page.tap()
    await frame()
    page.hide(true)
    sound.cue({ cue: 'hit', effect: 'normal' })
    page.hide(false)
    await frame()
    expect(audio.asked.filter((line) => line.includes('hitNormal'))).toEqual([])
  })

  it('sets each kind of sound at its volume, and the mute silences them all', async () => {
    const { audio, page, frame, choose } = setUp({ mute: 'heard', volumes: { music: '10', effects: '0', cries: '10', interface: '10' } })
    page.tap()
    await frame()
    expect(audio.asked).toContain('gains 1 0 1 1')
    choose({ mute: 'muted', volumes: { music: '10', effects: '0', cries: '10', interface: '10' } })
    expect(audio.asked.at(-1)).toBe('gains 0 0 0 0')
  })

  it('lets the rain fall only once heard, and the thunder strike', async () => {
    const { sound, audio, page, frame } = setUp()
    sound.rain(true)
    expect(audio.asked).not.toContain('rain')
    page.tap()
    await frame()
    expect(audio.asked).toContain('rain')
    sound.cue({ cue: 'thunder' })
    await frame()
    expect(audio.asked).toContain('thunder')
  })
})

describe("the sounds of a fight's animations", () => {
  it('is heard only once decoded, at its own volume and pitch, never late', async () => {
    const { sound, audio, page, frame } = setUp()
    page.tap()
    await frame()
    sound.cue({ cue: 'animation', sound: 'made-up-hit', volume: 80, pitch: 120 })
    await frame()
    // Not decoded when asked for: not heard, but decoded for the next time.
    expect(audio.asked.filter((line) => line.includes('made-up-hit'))).toEqual([])
    sound.cue({ cue: 'animation', sound: 'made-up-hit', volume: 80, pitch: 120 })
    await frame()
    expect(audio.asked.filter((line) => line.includes('made-up-hit'))).toEqual(['play /animations/sounds/made-up-hit.wav effects rate 1.2 gain 0.8'])
  })

  it('is heard the first time when it was prepared, even before the first tap', async () => {
    const { sound, audio, page, frame } = setUp()
    sound.prepare(['made-up-zap', 'unknown'])
    page.tap()
    await frame()
    sound.cue({ cue: 'animation', sound: 'made-up-zap', volume: 100, pitch: 100 })
    sound.cue({ cue: 'animation', sound: 'unknown', volume: 100, pitch: 100 })
    await frame()
    expect(audio.asked.filter((line) => line.includes('/animations/'))).toEqual(['play /animations/sounds/made-up-zap.wav effects'])
  })

  it('is heard once when one frame asks for it twice', async () => {
    const { sound, audio, page, frame } = setUp()
    sound.prepare(['made-up-zap'])
    page.tap()
    await frame()
    sound.cue({ cue: 'animation', sound: 'made-up-zap', volume: 100, pitch: 100 })
    sound.cue({ cue: 'animation', sound: 'made-up-zap', volume: 100, pitch: 100 })
    await frame()
    expect(audio.asked.filter((line) => line.includes('/animations/'))).toHaveLength(1)
  })
})
