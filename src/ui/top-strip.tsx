import { BATTLE_HUD } from '../data/sprites'
import { usePixelScale } from './Screen'
import { type ClockTime, type PingLevel, batteryMark } from './device'
import { PokedollarSign } from './pokedollar'
import { usePrefersReducedMotion } from './reduced-motion'
import { ScrollingText } from './scrolling-text'
import { SpeakerMark } from './speaker'

export interface TopStripProps {
  /** The device's time. */
  clock: ClockTime
  /** The Pokédollars of whoever reads it, beside the time: on a session's hub (decision 371), not in a fight. The text is the figure; the label says it whole. */
  money?: { text: string; label: string } | undefined
  /** How far the relay is: the level sets the colour and how full the square is; the text is the figure, such as "48 ms". */
  ping: { level: PingLevel; text: string; label: string }
  /** The battery, where the browser tells it. */
  battery?: { percent: number; charging: boolean; text: string; label: string } | undefined
  /** What plays, in its middle (decision 444): a speaker with the music's volume in bars, slashed when it is not heard (decision 461), then the music's name, going by when it is too long. The label says it all. */
  music?: { name: string; bars: 0 | 1 | 2 | 3; label: string } | undefined
}

/**
 * The strip across the top of a fight's bottom screen (decision 249), after
 * the games' touch screen: the time on the left, and beside it, on a
 * session's hub, the reader's Pokédollars after their sign (decision 371); in
 * its middle what plays and how loud (decision 444); on the right the ping, a
 * square and a figure in one colour, then the battery, as one of the games'
 * own three marks (decision 255). Nothing in it can be pressed, and nothing
 * in it is announced when it changes: a screen reader finds it where it is.
 */
export function TopStrip({ clock, money, ping, battery, music }: TopStripProps) {
  const pixel = usePixelScale(1)
  const reduced = usePrefersReducedMotion()
  const mark = battery && BATTLE_HUD.battery[batteryMark(battery.percent)]
  return (
    <div className="dn-topstrip">
      <time className="dn-topstrip__clock" dateTime={clock.iso}>
        {clock.text}
      </time>
      {money && (
        <span className="dn-topstrip__money" role="img" aria-label={money.label}>
          <PokedollarSign />
          {money.text}
        </span>
      )}
      {music && (
        <span className="dn-topstrip__music" role="img" aria-label={music.label}>
          {/* The speaker first: it stays where it is, whatever the name's length. */}
          <SpeakerMark bars={music.bars} />
          <span className="dn-topstrip__track">
            <ScrollingText text={music.name} still={reduced} />
          </span>
        </span>
      )}
      <span className="dn-topstrip__ping" data-level={ping.level} role="img" aria-label={ping.label}>
        <span className="dn-topstrip__square" />
        {ping.text}
      </span>
      {battery && (
        <span className={`dn-topstrip__battery${battery.charging ? ' dn-topstrip__battery--charging' : ''}`} role="img" aria-label={battery.label}>
          {mark && (
            <span
              className="dn-topstrip__cell"
              style={{
                width: mark.width * pixel,
                height: mark.height * pixel,
                backgroundImage: `url(${BATTLE_HUD.url})`,
                backgroundSize: `${BATTLE_HUD.width * pixel}px ${BATTLE_HUD.height * pixel}px`,
                backgroundPosition: `${-mark.x * pixel}px ${-mark.y * pixel}px`,
              }}
            />
          )}
          {battery.text}
        </span>
      )}
    </div>
  )
}
