/**
 * Where a piece of music loops (decisions 445 and 460). A soundtrack's track
 * plays its loop twice, then fades out; the games play the loop for ever.
 * Neither the soundtrack nor its sellers publish where a loop starts and
 * ends, so it is found here, once, when the sounds are pinned, and heard by
 * the owner on the board before it ships.
 *
 * The second time round is the same music, not the same samples. Measured on
 * the soundtracks' originals on 2026-12-04: a town's two times round differ
 * by about a hundredth of their loudness, a battle's by a fifth (the DS's
 * noise, which its drums are made of, is never the same twice), and the
 * length that matches best drifts by a few samples along a track. So a loop
 * is looked for as the music coming back alike, below 3 kHz where the drums
 * weigh least:
 *
 * 1. every length is tried on the music made coarse (2,000 samples a
 *    second), in several places of the track's second half, where the loop
 *    is surely playing;
 * 2. of the lengths after which it comes back alike, the longest is tried
 *    first (a phrase played twice inside a loop comes back too, for less
 *    long), measured again at the track's own rate;
 * 3. the loop starts where that likeness starts, and goes on as long; a
 *    length whose likeness does not hold gives way to the next.
 *
 * The player crossfades the jump from the loop's end to its start
 * (src/sound/), which hides what little differs.
 */

export interface FoundLoop {
  /** The first sample of the passage that comes back, and the first after it: from `end` the music goes on as from `start`. */
  start: number
  end: number
  /** For how many samples from `start` the music was found alike `end - start` samples on. */
  checked: number
  /** How much the two times round differ over what was checked, against their loudness, the middle of its measures: 0 for the same samples. */
  residual: number
}

export interface LoopSearch {
  /** Samples a second. */
  rate: number
  /** The shortest loop looked for, in seconds. */
  shortest?: number
  /** A length to look around, in seconds, give or take `within`: where someone else measured the loop (Showdown's figures). */
  near?: { length: number; within: number }
}

/** What is compared: the music below this, in hertz. */
const LOW_PASS_HZ = 800
/** Every length is first tried at this many samples a second. */
const COARSE_RATE = 2000
/** A length must leave at least this share of itself, and this long, for the music to come back in. */
const LEAST_OVERLAP_SHARE = 0.4
const LEAST_OVERLAP_SECONDS = 10
/** How long a stretch of samples is compared, in seconds, and where in the second half of the track. */
const PROBE_SECONDS = 0.5
const PROBE_PLACES = [0.45, 0.55, 0.65, 0.75, 0.85]
/** Two stretches whose difference is under this share of their loudness are the same music. Measured on the soundtracks (2026-12-04): a town's loop differs by 0.001 to 0.1, a battle's by up to 0.4; music that does not come back, by about 1. */
const ALIKE = 0.5
/** Where a loop starts, a stretch is alike when it differs by no more than twice what the track's loop does, and never needs to differ less than this. */
const STRICTEST = 0.02
/** A loop is believed when its two times round differ, in the middle of the measures, by less than this: every loop is heard on the board before it ships, and a doubtful one is better proposed than missed. */
const BELIEVED = 0.4
/** Of lengths believed, those within this many times the best are as good, and the longest is taken. */
const AS_GOOD = 1.5
/** The likeness is judged over this long, in seconds; and a loop is believed only checked over this long. */
const JUDGED_SECONDS = 3
const LEAST_CHECKED_SECONDS = 4
/** How many lengths are measured on the track's own samples, at most. */
const TRIED_AT_MOST = 8
/** How finely the loop's start is looked for, in seconds. */
const STEP_SECONDS = 0.05

/** The music below `hz`, filtered forwards then backwards so that nothing is moved in time. */
function lowPassed(samples: Float32Array, rate: number, hz: number): Float32Array {
  const keep = Math.exp((-2 * Math.PI * hz) / rate)
  const out = new Float32Array(samples.length)
  let level = 0
  for (let i = 0; i < samples.length; i++) {
    level = (1 - keep) * (samples[i] ?? 0) + keep * level
    out[i] = level
  }
  level = 0
  for (let i = samples.length - 1; i >= 0; i--) {
    level = (1 - keep) * (out[i] ?? 0) + keep * level
    out[i] = level
  }
  return out
}

/** How unlike `count` samples from `at` are to those `lag` samples on: 0 when the same. */
function sampleDistance(samples: Float32Array, at: number, lag: number, count: number): number {
  let difference = 0
  let energy = 0
  for (let i = at; i < at + count; i++) {
    const a = samples[i] ?? 0
    const b = samples[i + lag] ?? 0
    difference += (a - b) ** 2
    energy += a * a + b * b
  }
  return energy === 0 ? 1 : difference / energy
}

const middleOf = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? Infinity

/**
 * The exact length, in samples, around `rough`: the one after which the
 * samples are most alike, the middle of those found in several places of the
 * track's second half; and how alike they are there.
 */
function measuredLength(samples: Float32Array, rough: number, spread: number, probe: number): { length: number; residual: number } {
  const room = samples.length - rough - spread - probe
  if (room <= 0) return { length: rough, residual: Infinity }
  const lengths: number[] = []
  const residuals: number[] = []
  for (const place of PROBE_PLACES) {
    const at = Math.floor(room * place)
    let best = rough
    let lowest = Infinity
    for (let lag = Math.max(1, rough - spread); lag <= rough + spread; lag++) {
      const distance = sampleDistance(samples, at, lag, probe)
      if (distance < lowest) {
        lowest = distance
        best = lag
      }
    }
    lengths.push(best)
    residuals.push(lowest)
  }
  return { length: middleOf(lengths), residual: middleOf(residuals) }
}

/**
 * Where the music comes back alike `length` samples on, and for how long, at
 * `step` samples' precision: the longest stretch over which it is alike in
 * the middle of its measures (an opening may look like its loop for a few
 * seconds; the loop itself is alike for longest). Within it, the first
 * measure alike by itself says exactly where, and the start is the step
 * after it, so that the stretch measured lies wholly in the loop.
 */
function likenessFrom(samples: Float32Array, length: number, step: number, probe: number, judged: number): { start: number; checked: number; residual: number } | undefined {
  const distances: number[] = []
  for (let at = 0; at + length + probe <= samples.length; at += step) distances.push(sampleDistance(samples, at, length, probe))
  const span = Math.max(1, Math.ceil(judged / step))
  const alikeFrom = (first: number): boolean => middleOf(distances.slice(first, first + span)) < ALIKE
  let longest: { rough: number; last: number } | undefined
  for (let rough = 0; rough + span <= distances.length; rough++) {
    if (!alikeFrom(rough)) continue
    let last = rough
    while (last + span < distances.length && alikeFrom(last + 1)) last++
    if (!longest || last - rough > longest.last - longest.rough) longest = { rough, last }
    rough = last + 1
  }
  if (!longest) return undefined
  const { rough, last } = longest
  // Alike by this track's own measure, taken over the whole of its likeness: a stretch half in the opening is not, however noisy the track.
  const typical = middleOf(distances.slice(rough, last + span))
  const strict = Math.min(ALIKE, Math.max(2 * typical, STRICTEST))
  let first = rough
  while (first < distances.length && (distances[first] ?? Infinity) >= strict) first++
  first++
  const through = Math.max(first, last + span - 1)
  return { start: first * step, checked: (through - first) * step + probe, residual: middleOf(distances.slice(first, through + 1)) }
}

/** Every length from `shortest` to `longest` samples, tried in the places of the second half: how alike the music comes back after each, the middle of the places. */
function triedLengths(samples: Float32Array, shortest: number, longest: number, probe: number): Float32Array {
  const tried = new Float32Array(longest + 1).fill(Infinity)
  for (let lag = shortest; lag <= longest; lag++) {
    const room = samples.length - lag - probe
    if (room <= 0) break
    tried[lag] = middleOf(PROBE_PLACES.map((place) => sampleDistance(samples, Math.floor(room * place), lag, probe)))
  }
  return tried
}

/** The loop of a mono track, or nothing when no passage comes back alike for long enough to be one. */
export function findLoop(samples: Float32Array, search: LoopSearch): FoundLoop | undefined {
  const { rate } = search
  const music = lowPassed(samples, rate, Math.min(LOW_PASS_HZ, rate / 2.5))
  const every = Math.max(1, Math.floor(rate / COARSE_RATE))
  const coarse = music.filter((_, i) => i % every === 0)
  const coarseRate = rate / every
  const seconds = samples.length / rate
  // A loop must leave room after it for the music to come back.
  const roomiest = Math.min(seconds - LEAST_OVERLAP_SECONDS, seconds / (1 + LEAST_OVERLAP_SHARE))
  const [shortest, longest] = search.near ? [search.near.length - search.near.within, search.near.length + search.near.within] : [search.shortest ?? 8, roomiest]
  const tried = triedLengths(coarse, Math.max(1, Math.floor(shortest * coarseRate)), Math.max(1, Math.ceil(longest * coarseRate)), Math.round(PROBE_SECONDS * coarseRate))

  // The lengths after which the music comes back most alike, each the best of its neighbours.
  const believed: number[] = []
  for (let lag = 1; lag < tried.length; lag++) {
    const value = tried[lag] ?? Infinity
    if (value < BELIEVED && value <= (tried[lag - 1] ?? Infinity) && value <= (tried[lag + 1] ?? Infinity)) believed.push(lag)
  }
  const residualOf = (lag: number): number => tried[lag] ?? Infinity
  const best = Math.min(...believed.map(residualOf))
  // The longest of those as good as the best first; then the others, the most alike first. The first whose likeness holds is the loop.
  const asGood = believed.filter((lag) => residualOf(lag) <= best * AS_GOOD).sort((a, b) => b - a)
  const others = believed.filter((lag) => !asGood.includes(lag)).sort((a, b) => residualOf(a) - residualOf(b))
  const probe = Math.min(Math.round(PROBE_SECONDS * rate), Math.floor(samples.length / 8))
  for (const rough of [...asGood, ...others].slice(0, TRIED_AT_MOST)) {
    const loop = measuredLength(music, rough * every, every, probe)
    const likeness = likenessFrom(music, loop.length, Math.max(1, Math.round(rate * STEP_SECONDS)), probe, JUDGED_SECONDS * rate)
    if (likeness && likeness.checked >= LEAST_CHECKED_SECONDS * rate) return { start: likeness.start, end: likeness.start + loop.length, checked: likeness.checked, residual: likeness.residual }
  }
  return undefined
}
