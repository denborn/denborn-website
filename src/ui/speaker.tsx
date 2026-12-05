/**
 * A speaker, as the status bar shows the music's volume (decision 461): one,
 * two or three bars beside it, or a slash across it when the music is not
 * heard, in the red the strip says what is wrong in.
 * Denborn's own: the games show no volume. Drawn on the DS's pixels, eleven
 * wide and seven high, in the colour of the text around it. Its meaning is
 * said by whoever shows it.
 */
const BOX = [
  [0, 2, 2, 3],
  [2, 1, 1, 5],
  [3, 0, 1, 7],
] as const
const BARS = [
  [5, 2, 1, 3],
  [7, 1, 1, 5],
  [9, 0, 1, 7],
] as const
/** Across the speaker itself, from above its cone down to below its box (decision 461, as the owner corrected it). */
const SLASH = [
  [6, 0],
  [5, 1],
  [4, 2],
  [3, 3],
  [2, 4],
  [1, 5],
  [0, 6],
] as const

export function SpeakerMark({ bars }: { bars: 0 | 1 | 2 | 3 }) {
  return (
    <svg className="dn-speaker" viewBox="0 0 11 7" aria-hidden="true" shapeRendering="crispEdges">
      {BOX.map(([x, y, width, height]) => (
        <rect key={`${x} ${y}`} x={x} y={y} width={width} height={height} />
      ))}
      {bars === 0
        ? SLASH.map(([x, y]) => <rect key={`${x} ${y}`} className="dn-speaker__slash" x={x} y={y} width={1} height={1} />)
        : BARS.slice(0, bars).map(([x, y, width, height]) => <rect key={`${x} ${y}`} x={x} y={y} width={width} height={height} />)}
    </svg>
  )
}
