import { useLanguage, useMessages } from '../../i18n'
import { SILENCE } from '../../sound/music'
import { useNowPlaying } from '../../sound/sound'
import { speakerBars, useSoundChoices } from '../../sound/volume'
import { type TopStripProps, pingLevel, useBattery, useClock } from '../../ui'

/**
 * What the strip across a touch screen tells of the device (decision 249),
 * in the app's words: the time, the ping to the relay with what is said of
 * it, the battery where the browser tells it, and what plays with the
 * music's volume (decision 444). A fight's touch screen and a session's hub
 * (decision 360) have the same strip.
 */
export function useDeviceStrip(latency: number | undefined): TopStripProps {
  const text = useMessages().battle.strip
  const clock = useClock(useLanguage())
  const battery = useBattery()
  const level = pingLevel(latency)
  const playing = useNowPlaying()
  const choices = useSoundChoices()
  const music = (): TopStripProps['music'] => {
    if (!playing) return undefined
    const bars = speakerBars(choices)
    if (playing.id === SILENCE) return { name: text.silence, bars, label: text.silenceLabel }
    const { name } = playing
    return choices.mute === 'muted' ? { name, bars, label: text.mutedLabel(name) } : { name, bars, label: text.musicLabel(name, Number(choices.volumes.music)) }
  }
  return {
    clock,
    ping: { level, text: latency === undefined ? text.noPing : text.ping(latency), label: latency === undefined || level === 'none' ? text.pingLabel.none : text.pingLabel[level](latency) },
    battery: battery && { ...battery, text: text.battery(battery.percent), label: text.batteryLabel(battery.percent, battery.charging) },
    music: music(),
  }
}
