/**
 * Where each piece of artwork is served from. Every path comes from the data
 * pack, the sprite lock (data-sources/sprites.lock.json), the backdrop lock
 * (data-sources/backdrops.lock.json) or the app's own pictures in public/;
 * nothing is guessed from a name.
 */
import type { ItemIcon, SpriteSource } from './types'
const ROOT = '/sprites'

export interface BattleSpriteOptions {
  /** Seen from behind, for the player's side. */
  back?: boolean
  female?: boolean
}

/**
 * MissingNo., shown in the place of a Pokémon whose sprite is not there
 * (decisions 181 and 185): one the device has not fetched yet while it gets
 * ready to work offline, or one the artwork lacks. It is the one piece of
 * artwork kept in the repository, so it is served from the app's own root and
 * not from the downloaded sprites.
 */
export const MISSING_SPRITE_URL = '/missingno.gif'

/**
 * The battle sprite of a species or a form: Gen 5 animated when Showdown has
 * it, its "ani" set or a Gen 5 still picture otherwise (decision 421). Returns
 * nothing when it has no sprite at all; the interface then shows MissingNo. in
 * its place.
 */
export function battleSpriteUrl(
  species: SpriteSource,
  options: BattleSpriteOptions = {},
): string | undefined {
  if (!species.sprite) return undefined
  const folder = options.back ? `${species.sprite}-back` : species.sprite
  const suffix = options.female && species.femaleSprite ? '-f' : ''
  return `${ROOT}/${folder}/${species.spriteFile ?? species.id}${suffix}.${species.sprite === 'gen5' ? 'png' : 'gif'}`
}

/**
 * The round grounds a Pokémon stands on in HeartGold and SoulSilver's
 * battles, cut from Tsuka's sheet into one picture (decision 242): eighteen
 * ovals one above the other, each in a cell `width` by `height`, centred
 * across and standing on the cell's bottom; an oval's middle, where feet
 * stand, is `ground` pixels over that bottom. After MissingNo., the second
 * piece of artwork kept in the repository, by the owner's leave.
 */
export const BATTLE_BASES = { url: '/battle-bases.png', width: 128, height: 40, ground: 15 } as const

/** The ovals, in the picture's order from the top. */
const BASE_ROWS = ['route', 'grass', 'forest', 'water', 'ice', 'volcano', 'yellow', 'desert', 'rocks', 'ring-red', 'ring-purple', 'pink', 'cave', 'teal', 'mud', 'floor', 'sparkle', 'snow'] as const

/** Which ground stands for which type (Denborn's own, decision 242): a route's for Normal, a cave's for Ghost, water for Water… */
const BASE_OF_TYPE: Readonly<Record<string, (typeof BASE_ROWS)[number]>> = {
  Normal: 'route',
  Grass: 'grass',
  Bug: 'forest',
  Water: 'water',
  Ice: 'ice',
  Fire: 'volcano',
  Electric: 'yellow',
  Ground: 'desert',
  Rock: 'rocks',
  Fighting: 'ring-red',
  Poison: 'ring-purple',
  Psychic: 'pink',
  Ghost: 'cave',
  Dragon: 'teal',
  Dark: 'mud',
  Steel: 'floor',
  Fairy: 'sparkle',
  Flying: 'snow',
}

/** The row of `BATTLE_BASES` for a type, as the data pack names it; a route's for a type it does not know. */
export function battleBaseRow(type: string | undefined): number {
  return BASE_ROWS.indexOf(BASE_OF_TYPE[type ?? ''] ?? 'route')
}

/**
 * The ball of Black and White's touch screen during a fight (decisions 255
 * and 259): the games' own picture, from Ploaj's sheet, kept in the
 * repository by the owner's leave like the grounds. It is drawn as large as
 * the games draw it, one of its pixels to one of a DS screen's, so a screen
 * shows the middle of it: the belt between its two halves, with the notch
 * FIGHT is written in.
 *
 * The picture holds the two halves one over the other, each as wide as a
 * screen, cut out of the sheet by `scripts/assets/cut-battle-hud.ts`: `red`
 * with the line and the shade under it, `white` with those over it, and
 * nothing where the sheet has the ball's ground, which the screen paints
 * itself. For each, `y` and `height` are its rows in the picture, and `screen`
 * the row of a DS screen its first row is on while the ball is shut. `notch`
 * is the rows of the screen the belt takes in its middle, where it is widest,
 * and `belt` those it takes at the screen's two sides.
 *
 * The games show the ball 12 rows higher: here the commands also hang from
 * the top edge (decision 248), and the belt is in the middle of what the
 * strip leaves.
 */
export const BATTLE_TOUCH = {
  url: '/battle-touch.png',
  width: 256,
  height: 210,
  red: { y: 0, height: 109, screen: -8 },
  white: { y: 111, height: 99, screen: 101 },
  notch: { top: 74, bottom: 128 },
  belt: { top: 91, bottom: 111 },
} as const

/**
 * The other pieces of Black and White's battle screens the app draws a fight
 * with (decision 255), cut from the same sheet into one picture by
 * `scripts/assets/cut-battle-hud.ts`, which places them by these numbers.
 * The words the games drew into them are taken out: the app writes its own,
 * in both languages (decision 256).
 *
 * `tiles`: the three tiles along the bottom of the touch screen; `screen` is
 * where each one's top left corner is on a DS screen in the games, read off
 * the sheet, where they lie as on the screen. `plates`: the band of a Pokémon's plate, the far side's pointing
 * right and the near side's pointing left over the dark band its HP is
 * written on; `hp` is the box "HP" is written in, `bar` the well of the HP
 * bar, `numbers` the dark band's rows. `battery`: full, half, empty.
 */
export const BATTLE_HUD = {
  url: '/battle-hud.png',
  width: 248,
  height: 88,
  tiles: {
    left: { x: 0, y: 0, width: 78, height: 60, screen: { x: 0, y: 132 } },
    middle: { x: 80, y: 0, width: 76, height: 44, screen: { x: 90, y: 148 } },
    right: { x: 158, y: 0, width: 78, height: 60, screen: { x: 178, y: 132 } },
  },
  plates: {
    far: { x: 0, y: 62, width: 124, height: 9, hp: { x: 29, width: 13 }, bar: { x: 44, y: 2, width: 48, height: 2 } },
    near: { x: 126, y: 62, width: 120, height: 14, hp: { x: 41, width: 13 }, bar: { x: 56, y: 2, width: 48, height: 2 }, numbers: { y: 6, height: 7 } },
  },
  battery: [
    { x: 0, y: 78, width: 8, height: 10 },
    { x: 10, y: 78, width: 8, height: 10 },
    { x: 20, y: 78, width: 8, height: 10 },
  ],
} as const

/**
 * The cyan rings of Black and White's Poké Transfer (decision 338), that a
 * character comes into the den in and is taken into it in on the import
 * screen: six frames side by side, each `width` by `height` pixels, from a
 * small ring to the widest, then thinner and thinner until it is gone. Cut
 * from the sheet the owner supplied by `scripts/assets/cut-transfer-rings.ts`;
 * `open` is the frame the ring stays on while it carries the character.
 */
export const TRANSFER_RINGS = { url: '/transfer-rings.png', width: 32, height: 16, frames: 6, open: 2 } as const


/**
 * The app's own emblem: the pink grid ball (decision 212), rocking as a Poké
 * Ball shakes in the games, on a see-through ground. Its poses stand side by
 * side in one picture, each `width` by `height` pixels, wide enough for the
 * ball to roll five pixels either way: upright first, then three to the left,
 * then three to the right, each further over. `.dn-emblem` plays them.
 */
export const APP_EMBLEM = { url: '/emblem-frames.png', width: 42, height: 32, frames: 7 } as const

/** Where a picture stands in the title screen's scene, in the scene's own pixels. */
export interface ScenePlacement {
  url: string
  x: number
  y: number
  width: number
  height: number
}

/**
 * The title screen's plain (decision 204): Showdown's meadow, served at three
 * times and a bit its own size; `width` and `height` are its own pixels, which
 * the scene takes it back to. `ground` is its first row of grass under the
 * fence: whoever walks on the plain (decision 225) keeps its feet from there down.
 */
export const TITLE_PLAIN = { url: `${ROOT}/fx/bg-meadow.png`, width: 238, height: 158, ground: 52 } as const

/**
 * The inside of the den, behind the list of characters (decisions 244, 253
 * and 257): Showdown's damp cave, served like the meadow at three times and a
 * bit its own size; `width` and `height` are its own pixels. `spot` is the
 * middle of the light oval its artist drew on its floor for the far Pokémon
 * to stand on, as every backdrop has (122 by 28 of its pixels), measured on
 * the picture: the camera brings it under the one shown.
 */
export const DEN_INSIDE = { url: `${ROOT}/fx/bg-dampcave.png`, width: 238, height: 158, spot: { x: 172.5, y: 73.5 } } as const

/** The plain's pixel at the top left corner of the den's drawing: far enough from the plain's edges for every phone to show the den in its middle. */
const DEN_AT = { x: 42, y: -3 }

/** A picture of the den: `left` and `top` are where it starts in the den's drawing. */
function denPicture(url: string, left: number, top: number, width: number, height: number): ScenePlacement {
  return { url, x: DEN_AT.x + left, y: DEN_AT.y + top, width, height }
}

/** A corner of the den's drawing, on the plain. */
function denCorner(left: number, top: number): { x: number; y: number } {
  return { x: DEN_AT.x + left, y: DEN_AT.y + top }
}

/**
 * The den on the title screen (decisions 202 and 210): a ring of flat rocks
 * round a pit, drawn on the plain's pixels and in its manner by
 * `scripts/assets/draw-den.ts`, which checks these numbers against its
 * drawing. It comes in layers, which the screen lights and darkens apart:
 * the rocks behind the light with the pit, and those in front of it, as they
 * are by day (`back`, `front`); what the light changes on each (`backGlow`,
 * `frontGlow`) and on the ground around (`spill`). Where a rock's foot stands
 * in grass, the pictures leave the plain to show.
 *
 * The light is a strip of `frames` frames side by side, each `width` wide and
 * `height` tall. Its top fades in squares, so it is hung from the top row the
 * screen shows and runs down to `foot`, the row where the rocks in front hide
 * its end; `height` is enough for the tallest screen. The columns `left` to
 * `right` are where it shines. `middle` is the middle of the ring, on the
 * ground: the column kept in the screen's middle, and where lightning strikes
 * the den.
 *
 * For whoever walks on the plain (decision 225): `footprint` is the ground the
 * rocks take, an outline with no dent that holds every one of their pixels,
 * its corners in order; `frontFoot` is the row the rocks in front stand on,
 * so that what stands lower is in front of them, and what stands above
 * `middle` is behind the rocks at the back.
 */
export const TITLE_DEN = {
  spill: denPicture('/den-spill.svg', -16, 92, 160, 70),
  back: denPicture('/den-back.svg', 0, 100, 128, 60),
  backGlow: denPicture('/den-back-glow.svg', 0, 100, 128, 60),
  front: denPicture('/den-front.svg', 0, 100, 128, 60),
  frontGlow: denPicture('/den-front-glow.svg', 0, 100, 128, 60),
  light: { url: '/den-light.svg', x: DEN_AT.x + 37, width: 54, height: 135, frames: 8, left: DEN_AT.x + 44, right: DEN_AT.x + 84, foot: DEN_AT.y + 127 },
  middle: { x: DEN_AT.x + 64, y: DEN_AT.y + 121 },
  footprint: [
    denCorner(4, 110),
    denCorner(50, 104),
    denCorner(72, 104),
    denCorner(116, 108),
    denCorner(126, 123),
    denCorner(126, 147),
    denCorner(118, 153),
    denCorner(80, 158),
    denCorner(53, 158),
    denCorner(8, 148),
    denCorner(3, 143),
    denCorner(3, 122),
  ],
  frontFoot: DEN_AT.y + 145,
} as const satisfies Record<'spill' | 'back' | 'backGlow' | 'front' | 'frontGlow', ScenePlacement> & {
  light: { url: string; x: number; width: number; height: number; frames: number; left: number; right: number; foot: number }
  middle: { x: number; y: number }
  footprint: readonly { x: number; y: number }[]
  frontFoot: number
}

/** Every battle sprite of the species given: seen from the front and from behind, and the female ones where there are. */
export function battleSpriteUrls(all: Iterable<SpriteSource>): string[] {
  const urls: string[] = []
  for (const species of all) {
    for (const female of species.femaleSprite ? [false, true] : [false]) {
      for (const back of [false, true]) {
        const url = battleSpriteUrl(species, { back, female })
        if (url) urls.push(url)
      }
    }
  }
  return urls
}

export interface SheetCell {
  url: string
  /** Offset of the cell in the sheet, and its size, in the sheet's own pixels. */
  x: number
  y: number
  width: number
  height: number
  /** Width of the whole image, needed to draw the cell at another size. */
  sheetWidth: number
}

/** Where a Pokémon's icon is in Showdown's sheet: a species' at its Pokédex number, a form's where the game data says (decision 389). */
export function iconCellOf(looks: { num: number; iconCell?: number }): number {
  return looks.iconCell ?? looks.num
}

/** A Pokémon's menu icon in Showdown's sheet: cells of 40×30, twelve per row, in Pokédex order, a form's after the species. */
export function pokemonIconCell(num: number): SheetCell {
  return { url: `${ROOT}/pokemonicons-sheet.png`, x: (num % 12) * 40, y: Math.floor(num / 12) * 30, width: 40, height: 30, sheetWidth: 480 }
}

/** A Pokémon of the main menu's buttons: its cell in the icon sheet, and the box its drawing takes inside that cell, in the sheet's own pixels. */
export interface MenuPokemon {
  cell: number
  left: number
  top: number
  width: number
  height: number
}

/**
 * The Pokémon of the main menu (decisions 221 to 223, 239). A species' cell is its
 * Pokédex number. A form's comes after every species, in an order of
 * Showdown's: its number is the one its client gives it
 * (`BattlePokemonIconIndexes`, play.pokemonshowdown.com/src/battle-dex-data.ts).
 * Each cell was looked at, and each drawing's box read, in the sheet as it is
 * pinned (data-sources/sprites.lock.json): read them again when it is pinned
 * anew.
 */
export const MENU_POKEMON = {
  pikachu: { cell: 25, left: 10, top: 8, width: 21, height: 20 },
  eternamaxEternatus: { cell: 1396, left: 1, top: 0, width: 38, height: 30 },
  falinks: { cell: 870, left: 5, top: 4, width: 31, height: 23 },
  klang: { cell: 600, left: 5, top: 9, width: 27, height: 19 },
  megaStarmie: { cell: 1406, left: 8, top: 4, width: 22, height: 24 },
  unownQuestion: { cell: 1041, left: 14, top: 7, width: 11, height: 21 },
  unownExclamation: { cell: 1040, left: 14, top: 8, width: 10, height: 20 },
} as const satisfies Record<string, MenuPokemon>

/**
 * A menu Pokémon's drawing alone: its cell, cut down to the drawing. A cell
 * holds its drawing with empty sides, and not all at the same height; cut
 * down, every drawing can be put about the same point, standing on the same
 * line.
 */
export function menuPokemonCell(pokemon: MenuPokemon): SheetCell {
  const cell = pokemonIconCell(pokemon.cell)
  return { ...cell, x: cell.x + pokemon.left, y: cell.y + pokemon.top, width: pokemon.width, height: pokemon.height }
}

/**
 * An item's icon: a 24×24 cell of Showdown's sheet (sixteen per row), or
 * PokéAPI's own image for items Showdown lacks. PokéAPI's images are 30×30,
 * apart from a few larger ones that are drawn at that size all the same.
 */
export function itemIconCell(icon: ItemIcon): SheetCell {
  if (icon.from === 'pokeapi') {
    return { url: `${ROOT}/pokeapi/sprites/items/${icon.file}.png`, x: 0, y: 0, width: 30, height: 30, sheetWidth: 30 }
  }
  return { url: `${ROOT}/itemicons-sheet.png`, x: (icon.index % 16) * 24, y: Math.floor(icon.index / 16) * 24, width: 24, height: 24, sheetWidth: 384 }
}

/**
 * The icons of the steps of character creation (decision 289): each an item of
 * Showdown's sheet, by the cell its client gives it (the item's `spritenum`
 * in the engine's data). They are the Mail, a Poké Ball, the Red Card, the
 * Black Belt, the Macho Brace, a Technical Record, an Oran Berry and the
 * Scope Lens (decision 302: the Black Belt for the step of combat). The step of its class, where its item pack was
 * chosen (decision 621), has the Oran Berry that step had, until the board rules its own. Each cell was looked at in the sheet as it is pinned
 * (data-sources/sprites.lock.json): look again when it is pinned anew.
 */
export const STEP_ICONS = {
  campaign: 403,
  species: 345,
  class: 319,
  identity: 387,
  combat: 32,
  training: 269,
  moves: 721,
  items: 319,
  review: 429,
} as const satisfies Record<string, number>

/**
 * The icons of a character sheet's tabs, cells of the same sheet: the Oran
 * Berry and the Red Card and the Technical Record of creation's own steps for
 * the Bag, the profile and the moves, the Thunder Stone for its types and its
 * evolution, the Destiny Knot for sharing it.
 */
export const SHEET_ICONS = {
  bag: STEP_ICONS.items,
  profile: STEP_ICONS.identity,
  // Its class (decision 627): the Black Belt of creation's step of combat, until the board rules an icon of its own.
  class: STEP_ICONS.combat,
  moves: STEP_ICONS.moves,
  species: 492,
  share: 95,
} as const satisfies Record<string, number>

/**
 * The icons of the parts of a campaign's making (decision 576), cells of the
 * same sheet: what the same thing has on creation's steps (the Red Card for
 * who it is, a Poké Ball for the Pokémon, the Macho Brace for what a character
 * is made of, the Oran Berry for items).
 */
export const CAMPAIGN_TAB_ICONS = {
  infos: STEP_ICONS.identity,
  pokemon: STEP_ICONS.species,
  character: STEP_ICONS.training,
  objects: STEP_ICONS.items,
} as const satisfies Record<string, number>

/**
 * The icons of the tabs of a campaign's sheet (decision 581), cells of the
 * same sheet: the Mail creation has for the campaign, for what is done with
 * it; the Black Belt of creation's combat step for its encounters; and for
 * its creation link the Destiny Knot a character's sheet has for the ways to
 * take it elsewhere.
 */
export const CAMPAIGN_SHEET_ICONS = {
  play: STEP_ICONS.campaign,
  encounters: STEP_ICONS.combat,
  code: SHEET_ICONS.share,
} as const satisfies Record<string, number>

/**
 * The icons of an encounter's tabs (decision 582), cells of the same sheet:
 * the Red Card creation has for who a Pokémon is, for what the encounter is;
 * the Oran Berry for its Bag; a Poké Ball for its Pokémon.
 */
export const ENCOUNTER_TAB_ICONS = {
  infos: STEP_ICONS.identity,
  bag: STEP_ICONS.items,
  line: STEP_ICONS.species,
} as const satisfies Record<string, number>

/**
 * The icons of the options of a session's hub (decision 360), cells of the
 * same sheet: what the same thing has on the sheet's tabs and creation's
 * steps (the Oran Berry for the Bag, the Macho Brace for the points a level
 * brings, the Thunder Stone for evolving, the Red Card for the sheet, a Poké
 * Ball for the party), then the Eject Button to leave the session and the
 * Up-Grade for the options.
 */
export const HUB_ICONS = {
  moves: STEP_ICONS.moves,
  bag: STEP_ICONS.items,
  points: STEP_ICONS.training,
  evolve: SHEET_ICONS.species,
  sheet: STEP_ICONS.identity,
  team: STEP_ICONS.species,
  exit: 118,
  options: 523,
  // Drawn as the silhouette of another form (decision 436); the Shed Shell where it cannot be.
  form: 437,
} as const satisfies Record<string, number>

/**
 * The icons of a session's events (decision 361), cells of the same sheet:
 * the Big Nugget for what an encounter gave, the Mail for what the game
 * master gave or took by hand. A rest at the Pokémon Center has the Potion,
 * which is no cell of this sheet: the data pack names its picture.
 */
export const EVENT_ICONS = {
  rewards: 27,
  notice: STEP_ICONS.campaign,
} as const satisfies Record<string, number>

/** A cell of Showdown's item sheet, for an icon that is no item of the data pack. */
export function itemSheetIcon(index: number): ItemIcon {
  return { from: 'showdown', index }
}

/**
 * Showdown's move-category label, 32×14: a symbol in the middle of a coloured
 * band. `compact` keeps the middle 16 pixels, the symbol alone, for tight rows.
 */
export function categoryIconCell(category: 'Physical' | 'Special' | 'Status', compact = false): SheetCell {
  return { url: `${ROOT}/categories/${category}.png`, x: compact ? 8 : 0, y: 0, width: compact ? 16 : 32, height: 14, sheetWidth: 32 }
}
