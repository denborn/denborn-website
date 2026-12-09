/**
 * Measures how long Denborn's codes are for realistic campaigns and
 * characters, and how large a QR code each one needs. It reads the real data
 * pack, so run `pnpm data` first:
 *
 *   node scripts/measure/code-sizes.ts
 *
 * It is a measurement, not a test: its numbers go to DECISIONS.md and to the
 * owner, who decides how large a QR code may be.
 */
import { readFileSync } from 'node:fs'
import { correction, generate } from 'lean-qr'
import type { DataPack } from '../../src/data/types.ts'
import { SAMPLE_CAMPAIGN, sampleCharacter, sampleRules } from '../../src/domain/samples.ts'
import { encodeCharacterCode, encodeCreationCode, qrForm } from '../../src/shared/codec/codes.ts'
import type { CampaignLook } from '../../src/shared/schema/look.ts'
import type { CampaignRules } from '../../src/shared/schema/rules.ts'

const pack = JSON.parse(readFileSync(new URL('../../src/data/generated/pack.json', import.meta.url), 'utf8')) as DataPack
const ORIGIN = 'https://denborn-website.kori-san.workers.dev'

/** Side of the smallest QR code that holds the text, in modules, at the lowest error correction; nothing when none can. */
function qrSide(text: string): number | undefined {
  try {
    return generate(text, { minCorrectionLevel: correction.L }).size
  } catch {
    return undefined
  }
}

function row(label: string, code: string): string {
  const cell = (value: number | undefined): string => (value === undefined ? 'too large' : `${value} × ${value}`)
  return `| ${label} | ${code.length} | ${`${ORIGIN}/#${code}`.length} | ${cell(qrSide(qrForm(code)))} | ${cell(qrSide(qrForm(code, ORIGIN)))} | ${cell(qrSide(code))} |`
}

/** A look as long as one gets: a sprite for an icon, as many cutscenes as a campaign may have and a place with a long name. */
const LOOK: CampaignLook = { icon: { kind: 'sprite', species: 'fletchinder' }, cutscenes: ['pokewood-16', 'pokewood-24', 'pokewood-39', 'pokewood-60'], scene: 'thunder-plains' }
const invite = (rules: CampaignRules, look?: CampaignLook): string => encodeCreationCode({ campaign: SAMPLE_CAMPAIGN, dataPackVersion: pack.version, rules, ...(look ? { look } : {}) }, pack.species)
/** The same rules for one species out of two: what a handpick or several filters leave, which a mask packs worst. */
const everyOther = (rules: CampaignRules): CampaignRules => ({ ...rules, species: rules.species.filter((_, at) => at % 2 === 0) })
const bagKinds = Object.values(pack.items).filter((item) => item.bag).length
const HEAD = '| Characters, code | Characters, link | QR, code | QR, link | QR, without capitals |\n|---|---|---|---|---|---|'

console.log(`Data pack ${pack.version}. The app shows no QR code finer than 101 × 101 (decision 99).\n`)
console.log(`| Character ${HEAD}`)
console.log(row('Just created: level 5, 2 moves, 4 kinds of item', encodeCharacterCode(sampleCharacter(pack, 5, 'Volt', 2, 4))))
console.log(row('Played: level 50, 24-letter name, 6 moves, 12 kinds of item', encodeCharacterCode(sampleCharacter(pack, 50, 'Éclair-de-Lune du Matin.', 6, 12))))
console.log(row('Long campaign: level 100, 6 moves, 30 kinds of item', encodeCharacterCode(sampleCharacter(pack, 100, 'Éclair-de-Lune du Matin.', 6, 30))))
console.log(row(`Hoarder: level 100, 6 moves, every Bag item (${bagKinds} kinds)`, encodeCharacterCode(sampleCharacter(pack, 100, 'Éclair-de-Lune du Matin.', 6, bagKinds))))
console.log(`\n| Campaign rules ${HEAD}`)
const everyone = `All ${Object.keys(pack.species).length} species`
console.log(row(`A new campaign: ${everyone.toLowerCase()}, every role on, no object, no look of its own`, invite(sampleRules(pack, 0))))
console.log(row('The same with an icon, four cutscenes and a place', invite(sampleRules(pack, 0), LOOK)))
console.log(row(`${everyone}, every role on, 5 kinds of object, a look`, invite(sampleRules(pack, 5), LOOK)))
console.log(row('The first three generations, 5 kinds of object, a look', invite(sampleRules(pack, 5, 386), LOOK)))
console.log(row('Every other species (a mask that packs badly), 20 kinds of object, a look', invite(everyOther(sampleRules(pack, 20)), LOOK)))
console.log(row('Every other species, 100 kinds of object, a look', invite(everyOther(sampleRules(pack, 100)), LOOK)))
