/**
 * Puts Quaternius's Stylized Nature MegaKit [Standard] where the 2.5D scene reads it (public/scenes/megakit/, never
 * committed), from the zip the owner downloaded from itch.io: a download there is a click, so nothing fetches it
 * (decision 513). Writes the archive the release `scenes-1` carries (decision 520).
 *
 *   node scripts/assets/pin-scenes.ts ["Stylized Nature MegaKit[Standard].zip"]
 *
 * Checks that the zip's licence is CC0 1.0, takes only the models the three places use and the textures the scene
 * draws them with (src/scene3d/surfaces.ts), shrinks each texture to at most 512 pixels a side in a browser's canvas
 * (alpha kept), takes away any other file there, writes the release's archive into .cache/scene-packs/release/ and
 * data-sources/scenes.lock.json: the zip's checksum, the archive's and every file's. The release keeps being called
 * published while the archive is the same one. Needs Playwright's Chromium (`pnpm exec playwright install chromium`).
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { chromium } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import { ROOT, readJson, sha256, writeJson } from '../data/lib/pinned.ts'
import { SCENE_RELEASE, SCENE_RELEASES, type SceneLock, writeSceneArchive } from './lib/scene-lock.ts'
import { SCENES, sceneLayout } from '../../src/scene3d/layout.ts'
import { textureOf } from '../../src/scene3d/surfaces.ts'

const ZIP = process.argv[2] ?? join(ROOT, 'Stylized Nature MegaKit[Standard].zip')
const OUT = join(ROOT, 'public/scenes/megakit')
const LOCK = join(ROOT, 'data-sources/scenes.lock.json')
/** The longest side a texture keeps: the scene is drawn at 256 × 192 (decision 507). */
const LARGEST_SIDE = 512

interface Gltf {
  buffers: { uri: string }[]
  materials: { name: string }[]
}

const zipBytes = await readFile(ZIP)
const entries = unzipSync(zipBytes)
/** An entry of the kit's glTF folder by its file name, wherever the zip puts that folder. */
const gltfEntry = (name: string): Uint8Array => {
  const found = Object.entries(entries).find(([path]) => path.split('/').at(-2) === 'glTF' && basename(path) === name)
  if (!found) throw new Error(`The kit's zip has no glTF/${name}`)
  return found[1]
}
const licence = Object.entries(entries).find(([path]) => basename(path).startsWith('License'))
if (!licence || !strFromU8(licence[1]).includes('CC0 1.0 Universal')) throw new Error(`The kit's licence is not CC0 1.0: read ${licence?.[0] ?? 'no licence file'} before using it`)

const files = new Map<string, Uint8Array>()
const textures = new Set<string>()
for (const scene of SCENES)
  for (const model of new Set(sceneLayout(scene).props.map((prop) => prop.model))) {
    const gltfBytes = gltfEntry(`${model}.gltf`)
    const gltf = JSON.parse(strFromU8(gltfBytes)) as Gltf
    files.set(`${model}.gltf`, gltfBytes)
    for (const buffer of gltf.buffers) files.set(buffer.uri, gltfEntry(buffer.uri))
    for (const material of gltf.materials) textures.add(textureOf(scene, material.name))
  }

/** Run in the browser (this script is typed without the DOM): a PNG as a data URL, shrunk, as a data URL. */
const SHRINK = `async ([data, largest]) => {
  const image = new Image()
  image.src = data
  await image.decode()
  const k = Math.min(1, largest / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * k))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * k))
  const context = canvas.getContext('2d')
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/png')
}`

const browser = await chromium.launch()
const page = await browser.newPage()
const shrink = await page.evaluateHandle(SHRINK)
for (const texture of textures) {
  const data = `data:image/png;base64,${Buffer.from(gltfEntry(texture)).toString('base64')}`
  const shrunk = await shrink.evaluate((run, args) => (run as (args: unknown) => Promise<string>)(args), [data, LARGEST_SIDE])
  files.set(texture, new Uint8Array(Buffer.from(shrunk.slice(shrunk.indexOf(',') + 1), 'base64')))
}
await browser.close()

await mkdir(OUT, { recursive: true })
for (const old of await readdir(OUT)) if (!files.has(old)) await rm(join(OUT, old))
for (const [name, bytes] of files) await writeFile(join(OUT, name), bytes)
const sorted = [...files].sort(([a], [b]) => a.localeCompare(b))
const bytes = sorted.reduce((sum, [, data]) => sum + data.length, 0)
const archive = await writeSceneArchive(files)
// An older lock may have no release yet.
const before = await readJson<Partial<SceneLock>>(LOCK).catch(() => undefined)
const lock: SceneLock = {
  source: { name: 'Stylized Nature MegaKit [Standard]', by: 'Quaternius', page: 'https://quaternius.itch.io/stylized-nature-megakit', licence: 'CC0 1.0', zip: basename(ZIP), sha256: sha256(zipBytes) },
  largestSide: LARGEST_SIDE,
  bytes,
  release: {
    ...SCENE_RELEASE,
    ...archive,
    published: before?.release?.asset === archive.asset && before.release.published,
    files: Object.fromEntries(sorted.map(([name, data]) => [name, sha256(data)])),
  },
}
await writeJson(LOCK, lock)
console.log(`scenes: ${String(files.size)} files (${String(textures.size)} textures), ${(bytes / 1024 / 1024).toFixed(1)} MiB in public/scenes/megakit`)
if (!lock.release.published) {
  const local = join(SCENE_RELEASES, archive.asset).slice(ROOT.length)
  console.log(`Attach ${local} to the release, then set release.published to true in the lock:`)
  console.log(`  gh release create ${lock.release.tag} --repo ${lock.release.repository} --title "The 2.5D scene's kit" ${local}`)
}
