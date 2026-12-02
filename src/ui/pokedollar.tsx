/** The sign's size, in its own pixels. */
const WIDTH = 5
const HEIGHT = 9

/** The sign's marks, each a run of pixels along a row, from its top: a P, and two bars across its stem. */
const MARKS = [
  { x: 1, y: 0, width: 3 },
  { x: 1, y: 1, width: 1 },
  { x: 4, y: 1, width: 1 },
  { x: 1, y: 2, width: 1 },
  { x: 4, y: 2, width: 1 },
  { x: 1, y: 3, width: 3 },
  { x: 1, y: 4, width: 1 },
  { x: 0, y: 5, width: 3 },
  { x: 1, y: 6, width: 1 },
  { x: 0, y: 7, width: 3 },
  { x: 1, y: 8, width: 1 },
] as const

/**
 * The Pokédollar's sign, as the games write it before an amount: a P with two
 * bars across its stem. No font has it, so it is drawn, on DS pixels, in the
 * colour of the text it stands in. It says nothing by itself: what it stands
 * before is named in words by whatever holds it. Denborn's own drawing, after
 * the games' sign.
 */
export function PokedollarSign() {
  return (
    <svg className="dn-pokedollar" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} shapeRendering="crispEdges" aria-hidden="true">
      {MARKS.map(({ x, y, width }) => (
        <rect key={`${x} ${y}`} x={x} y={y} width={width} height={1} />
      ))}
    </svg>
  )
}
