/**
 * Quaternius's kits the 2.5D scene's places are made of (decisions 513 and 549), each CC0 1.0 by the licence file in its own
 * download, each served from a folder of its own under /scenes/ (`scripts/assets/pin-scenes.ts` puts there what the places
 * use). A place names a model `kit/Model`; a bare name is the nature kit's, the first the scene was made of.
 */
export const KITS = ['megakit', 'city', 'scifi', 'scifi-essentials', 'village', 'props'] as const
export type KitName = (typeof KITS)[number]

/** Where a kit's files are served from. */
export const kitUrl = (kit: KitName): string => `/scenes/${kit}/`

/** A model as a place names it: its kit and its file's name. */
export interface ModelRef {
  kit: KitName
  name: string
}

/** A model's reference read: `kit/Model`, or a bare name for the nature kit. A kit the scene does not know is an error. */
export function modelOf(ref: string): ModelRef {
  const slash = ref.indexOf('/')
  if (slash < 0) return { kit: 'megakit', name: ref }
  const kit = KITS.find((known) => known === ref.slice(0, slash))
  if (!kit) throw new Error(`The model ${ref} is of no kit the scene knows`)
  return { kit, name: ref.slice(slash + 1) }
}
