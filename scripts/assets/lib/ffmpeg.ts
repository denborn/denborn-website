/**
 * The few things done to sounds when they are pinned, through ffmpeg, which
 * only this machine needs: the cloud build takes what was made here, from the
 * sound release (decisions 452 and 460), and never runs it. Only a file's
 * first sound is taken: the soundtracks' originals also carry their cover.
 */
import { spawn } from 'node:child_process'

/** Runs ffmpeg with `args` and gives back what it wrote out, or its own words when it failed. */
function ffmpeg(args: readonly string[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
    const out: Buffer[] = []
    const err: Buffer[] = []
    child.stdout.on('data', (chunk: Buffer) => out.push(chunk))
    child.stderr.on('data', (chunk: Buffer) => err.push(chunk))
    child.on('error', reject)
    child.on('close', (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`ffmpeg ${args.join(' ')}\n${Buffer.concat(err).toString()}`))))
  })
}

/** A sound's samples a second, as ffmpeg reads them. */
export async function sampleRateOf(path: string): Promise<number> {
  const probe = await new Promise<string>((resolve, reject) => {
    const child = spawn('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', path], { stdio: ['ignore', 'pipe', 'pipe'] })
    let text = ''
    child.stdout.on('data', (chunk: Buffer) => (text += chunk.toString()))
    child.on('error', reject)
    child.on('close', (code) => (code === 0 ? resolve(text) : reject(new Error(`ffprobe could not read ${path}`))))
  })
  // ffprobe may end its line with a separator ("44100,"): the first number is the rate.
  const rate = Number(/\d+/.exec(probe)?.[0])
  if (!Number.isInteger(rate) || rate <= 0) throw new Error(`ffprobe gave no sample rate for ${path}`)
  return rate
}

/** A sound as one channel of samples at its own rate, the channels mixed: what a loop is looked for in. */
export async function decodeMono(path: string): Promise<{ samples: Float32Array; rate: number }> {
  const rate = await sampleRateOf(path)
  const bytes = await ffmpeg(['-i', path, '-map', '0:a:0', '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'])
  const samples = new Float32Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 4))
  return { samples: new Float32Array(samples), rate }
}

/** Makes an MP3 of a sound, up to its sample `end` when given, at its own rate and channels. */
export async function encodeMp3(input: string, output: string, end?: number): Promise<void> {
  await ffmpeg(['-y', '-i', input, '-map', '0:a:0', ...(end === undefined ? [] : ['-af', `atrim=end_sample=${end}`]), '-c:a', 'libmp3lame', '-q:a', '2', '-map_metadata', '-1', output])
}

/** The DS's own rate: Pokémon Essentials keeps its sounds at twice it, which holds nothing more. */
const DS_RATE = 32_728

/** Whether a two-channel sound has the same in both: it is then one channel, twice. */
async function sameInBoth(path: string): Promise<boolean> {
  const bytes = await ffmpeg(['-i', path, '-map', '0:a:0', '-ac', '2', '-f', 's16le', '-'])
  for (let at = 0; at + 4 <= bytes.length; at += 4) if (bytes.readInt16LE(at) !== bytes.readInt16LE(at + 2)) return false
  return true
}

/**
 * Makes a WAV of a sound, what every browser reads, losing nothing heard: a
 * sound at twice the DS's rate is brought back to it, and one whose two
 * channels are the same is kept as one.
 */
export async function encodeWav(input: string, output: string): Promise<void> {
  const rate = await sampleRateOf(input)
  const mono = await sameInBoth(input)
  await ffmpeg(['-y', '-i', input, '-map', '0:a:0', ...(rate === 2 * DS_RATE ? ['-ar', String(DS_RATE)] : []), ...(mono ? ['-ac', '1'] : []), '-c:a', 'pcm_s16le', '-map_metadata', '-1', output])
}

/**
 * A loop made to repeat exactly, with `around` samples of its end before it and
 * of its start after it, as one WAV: a browser that plays an MP3 a little late
 * still finds the loop's own music on either side of its two points.
 */
export async function wrapAround(input: string, output: string, length: number, around: number): Promise<void> {
  const graph = `[0:a]asplit=3[end][loop][start];[end]atrim=start_sample=${length - around},asetpts=PTS-STARTPTS[a];[loop]asetpts=PTS-STARTPTS[b];[start]atrim=end_sample=${around},asetpts=PTS-STARTPTS[c];[a][b][c]concat=n=3:v=0:a=1[out]`
  await ffmpeg(['-y', '-i', input, '-filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_s16le', '-map_metadata', '-1', output])
}
