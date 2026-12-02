import { useLanguage, useMessages } from '../../i18n'
import { type TopStripProps, pingLevel, useBattery, useClock } from '../../ui'

/**
 * What the strip across a touch screen tells of the device (decision 249),
 * in the app's words: the time, the ping to the relay with what is said of
 * it, the battery where the browser tells it. A fight's touch screen and a
 * session's hub (decision 360) have the same strip.
 */
export function useDeviceStrip(latency: number | undefined): TopStripProps {
  const text = useMessages().battle.strip
  const clock = useClock(useLanguage())
  const battery = useBattery()
  const level = pingLevel(latency)
  return {
    clock,
    ping: { level, text: latency === undefined ? text.noPing : text.ping(latency), label: latency === undefined || level === 'none' ? text.pingLabel.none : text.pingLabel[level](latency) },
    battery: battery && { ...battery, text: text.battery(battery.percent), label: text.batteryLabel(battery.percent, battery.charging) },
  }
}
