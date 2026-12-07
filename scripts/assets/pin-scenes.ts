/**
 * Puts Quaternius's kits where the 2.5D scene reads them (public/scenes/<kit>/, never committed), from the zips the owner
 * downloaded from itch.io and put at the repository's root: a download there is a click, so nothing fetches them (decisions
 * 513 and 549). Writes the archive the scenes' release carries (decision 520).
 *
 *   node scripts/assets/pin-scenes.ts
 *
 * For each kit a place uses (src/scene3d/kits.ts), checks that its zip's own licence file says CC0 1.0, takes only the models
 * the places use, the board's candidates among them, and the textures the scene draws them with (src/scene3d/surfaces.ts),
 * shrinks each texture to at most 512 pixels a side in a browser's canvas (alpha kept), takes away any other file there,
 * writes the release's archive into .cache/scene-packs/release/ and data-sources/scenes.lock.json: each zip's checksum, the
 * archive's and every file's. The release keeps being called published while the archive is the same one. Needs Playwright's
 * Chromium (`pnpm exec playwright install chromium`).
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join, relative } from 'node:path'
import { chromium } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import { ROOT, readJson, sha256, writeJson } from '../data/lib/pinned.ts'
import { SCENE_RELEASE, SCENE_RELEASES, type SceneLock, type SceneSource, writeSceneArchive } from './lib/scene-lock.ts'
import { type KitName, modelOf } from '../../src/scene3d/kits.ts'
import { CANDIDATES, SCENES, type SceneName, sceneLayout } from '../../src/scene3d/layout.ts'
import { textureOf } from '../../src/scene3d/surfaces.ts'

/** Each kit's download, as itch.io names it and as the owner put it at the root. */
const DOWNLOADS: Readonly<Record<KitName, { name: string; zip: string; page: string }>> = {
  megakit: { name: 'Stylized Nature MegaKit [Standard]', zip: 'Stylized Nature MegaKit[Standard].zip', page: 'https://quaternius.itch.io/stylized-nature-megakit' },
  city: { name: 'Downtown City MegaKit [Standard]', zip: 'Downtown City MegaKit[Standard].zip', page: 'https://quaternius.itch.io/downtown-city-megakit' },
  scifi: { name: 'Modular SciFi MegaKit [Standard]', zip: 'Modular SciFi MegaKit[Standard].zip', page: 'https://quaternius.com/packs/modularscifimegakit.html' },
  'scifi-essentials': { name: 'Sci-Fi Essentials Kit [Standard]', zip: 'Sci-Fi Essentials Kit[Standard].zip', page: 'https://quaternius.com/packs/scifiessentialskit.html' },
  village: { name: 'Medieval Village MegaKit [Standard]', zip: 'Medieval Village MegaKit[Standard].zip', page: 'https://quaternius.itch.io/medieval-village-megakit' },
  props: { name: 'Fantasy Props MegaKit [Standard]', zip: 'Fantasy Props MegaKit[Standard].zip', page: 'https://quaternius.itch.io/fantasy-props-megakit' },
}
const OUT = join(ROOT, 'public/scenes')
const LOCK = join(ROOT, 'data-sources/scenes.lock.json')
/** The longest side a texture keeps: the scene is drawn at 256 × 192 (decision 507). */
const LARGEST_SIDE = 512

interface Gltf {
  buffers: { uri: string }[]
  materials: { name: string }[]
}

/** The models each kit gives the places, and in which places each is used (a texture may differ from place to place). */
const used = new Map<KitName, Map<string, Set<SceneName>>>()
for (const scene of [...SCENES, ...CANDIDATES])
  for (const ref of new Set(sceneLayout(scene).props.map((prop) => prop.model))) {
    const { kit, name } = modelOf(ref)
    const models = used.get(kit) ?? new Map<string, Set<SceneName>>()
    used.set(kit, models)
    const scenes = models.get(name) ?? new Set()
    models.set(name, scenes)
    scenes.add(scene)
  }

/** Every file the scenes are given, by its path under public/scenes/ (`kit/file`). */
const files = new Map<string, Uint8Array>()
const sources: SceneSource[] = []
const textures: { kit: KitName; file: string; bytes: Uint8Array }[] = []
for (const [kit, models] of used) {
  const download = DOWNLOADS[kit]
  const zipBytes = await readFile(join(ROOT, download.zip)).catch(() => {
    throw new Error(`The places use the ${kit} kit: put "${download.zip}" (${download.page}) at the repository's root`)
  })
  const entries = unzipSync(zipBytes)
  const licence = Object.entries(entries).find(([path]) => basename(path).startsWith('License'))
  if (!licence || !strFromU8(licence[1]).includes('CC0 1.0 Universal')) throw new Error(`The ${kit} kit's licence is not CC0 1.0: read ${licence?.[0] ?? 'no licence file'} before using it`)
  sources.push({ kit, name: download.name, by: 'Quaternius', page: download.page, licence: 'CC0 1.0', zip: download.zip, sha256: sha256(zipBytes) })
  /** A file of the kit's glTF export by its name, wherever the zip puts it (in a folder named glTF…, a sub-folder of one included). */
  const gltfEntry = (name: string): Uint8Array => {
    const found = Object.entries(entries).find(([path]) => path.split('/').slice(0, -1).some((part) => part.startsWith('glTF')) && basename(path) === name)
    if (!found) throw new Error(`The ${kit} kit's zip has no glTF export of ${name}`)
    return found[1]
  }
  /** A texture by its name: beside the glTF export, else wherever the zip keeps its textures. */
  const textureEntry = (name: string): Uint8Array => {
    const found = Object.entries(entries).find(([path]) => path.split('/').slice(0, -1).some((part) => part.startsWith('glTF')) && basename(path) === name) ?? Object.entries(entries).find(([path]) => basename(path) === name)
    if (!found) throw new Error(`The ${kit} kit's zip has no texture ${name}`)
    return found[1]
  }
  const wanted = new Set<string>()
  for (const [model, scenes] of models) {
    const gltfBytes = gltfEntry(`${model}.gltf`)
    const gltf = JSON.parse(strFromU8(gltfBytes)) as Gltf
    files.set(`${kit}/${model}.gltf`, gltfBytes)
    for (const buffer of gltf.buffers) files.set(`${kit}/${buffer.uri}`, gltfEntry(basename(buffer.uri)))
    for (const material of gltf.materials)
      for (const scene of scenes) {
        const texture = textureOf(scene, kit, material.name)
        if (texture !== undefined) wanted.add(texture)
      }
  }
  for (const file of wanted) textures.push({ kit, file, bytes: textureEntry(file) })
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
for (const { kit, file, bytes } of textures) {
  const data = `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`
  const shrunk = await shrink.evaluate((run, args) => (run as (args: unknown) => Promise<string>)(args), [data, LARGEST_SIDE])
  files.set(`${kit}/${file}`, new Uint8Array(Buffer.from(shrunk.slice(shrunk.indexOf(',') + 1), 'base64')))
}
await browser.close()

/** Every file under a folder, by its path from that folder. */
async function filesUnder(folder: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) found.push(...(await filesUnder(path)))
    else found.push(relative(OUT, path))
  }
  return found
}
await mkdir(OUT, { recursive: true })
for (const old of await filesUnder(OUT)) if (!files.has(old)) await rm(join(OUT, old))
for (const [path, bytes] of files) {
  await mkdir(dirname(join(OUT, path)), { recursive: true })
  await writeFile(join(OUT, path), bytes)
}
const sorted = [...files].sort(([a], [b]) => a.localeCompare(b))
const bytes = sorted.reduce((sum, [, data]) => sum + data.length, 0)
const archive = await writeSceneArchive(files)
// An older lock may have no release yet.
const before = await readJson<Partial<SceneLock>>(LOCK).catch(() => undefined)
const lock: SceneLock = {
  sources: sources.sort((a, b) => a.kit.localeCompare(b.kit)),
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
console.log(`scenes: ${String(files.size)} files from ${String(sources.length)} kits (${String(textures.length)} textures), ${(bytes / 1024 / 1024).toFixed(1)} MiB in public/scenes`)
if (!lock.release.published) {
  const local = join(SCENE_RELEASES, archive.asset).slice(ROOT.length)
  console.log(`Attach ${local} to the release, then set release.published to true in the lock:`)
  console.log(`  gh release create ${lock.release.tag} --repo ${lock.release.repository} --title "The 2.5D scene's kits" ${local}`)
}
