/**
 * Whose work the app shows or runs on, as the app's credits screen thanks
 * them (decisions 184 and 195): people and teams, not a list of packages.
 * Their pages are here; who they are and what is theirs are in the
 * dictionaries, in both languages. `CREDITS.md` at the root of the repository
 * is the fuller record, with licences and libraries: a test keeps every
 * address shown here among those it names.
 */

/** A page to visit: its name as its owner writes it, and its address. */
export interface CreditLink {
  name: string
  url: string
}

/** Those credited, in the order they are read. */
export const CREDIT_IDS = ['pokemon', 'showdown', 'pack', 'essentials', 'animations', 'menuMusic', 'pokeapi', 'corpus', 'decompilation', 'megakit', 'checked', 'missingno', 'bases', 'hud', 'sheets', 'font'] as const
export type CreditId = (typeof CREDIT_IDS)[number]

export const CREDIT_LINKS: Readonly<Record<CreditId, readonly CreditLink[]>> = {
  pokemon: [],
  showdown: [
    { name: 'Pokémon Showdown', url: 'https://github.com/smogon/pokemon-showdown' },
    { name: 'smogon/sprites', url: 'https://github.com/smogon/sprites' },
    { name: '@pkmn', url: 'https://github.com/pkmn/ps' },
  ],
  // The sprites of Generations 6 to 9 Showdown has no animated Gen 5 sprite of (decision 388); the Generation 6 project asks for a link back to it.
  pack: [
    { name: 'Animated Pokemon System', url: 'https://eeveeexpo.com/resources/1544' },
    { name: 'X / Y Sprite Project', url: 'https://www.smogon.com/forums/threads/x-y-sprite-project.3486712/' },
    { name: 'Sun / Moon Sprite Project', url: 'https://www.smogon.com/forums/threads/sun-moon-sprite-project.3577711/' },
    { name: 'Smogon Sprite Project', url: 'https://www.smogon.com/forums/threads/smogon-sprite-project.3647722/' },
  ],
  // The interface's sounds, a hit's and a fall's (decisions 449 and 450).
  essentials: [{ name: 'Pokémon Essentials', url: 'https://eeveeexpo.com/essentials/' }],
  // A fight's animations and their sounds (decisions 438 and 465), a stat's sounds (decision 450).
  animations: [{ name: 'Gen 9 Move Animation Project', url: 'https://eeveeexpo.com/resources/1480' }],
  // The menu's music (decision 458): CC BY-SA 4.0 asks for its licence to be linked.
  menuMusic: [
    { name: '8-Bit Fantasy & Adventure Music Pack', url: 'https://xdeviruchi.itch.io/8-bit-fantasy-adventure-music-pack' },
    { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  ],
  pokeapi: [{ name: 'PokéAPI', url: 'https://pokeapi.co/' }],
  corpus: [{ name: 'Poké Corpus', url: 'https://github.com/abcboy101/poke-corpus' }],
  // Where Substitute's doll was read as Black and White move it (decisions 471 and 472).
  decompilation: [{ name: 'pokebw2', url: 'https://github.com/fuddlesworth/pokebw2' }],
  // The 2.5D scene's places (decisions 513, 549 and 551): Quaternius's kits.
  megakit: [
    { name: 'Stylized Nature MegaKit', url: 'https://quaternius.itch.io/stylized-nature-megakit' },
    { name: 'Downtown City MegaKit', url: 'https://quaternius.itch.io/downtown-city-megakit' },
    { name: 'Modular SciFi MegaKit', url: 'https://quaternius.com/packs/modularscifimegakit.html' },
    { name: 'Sci-Fi Essentials Kit', url: 'https://quaternius.com/packs/scifiessentialskit.html' },
    { name: 'Medieval Village MegaKit', url: 'https://quaternius.itch.io/medieval-village-megakit' },
  ],
  checked: [
    { name: 'Serebii.net', url: 'https://www.serebii.net/' },
    { name: 'PokémonDB', url: 'https://pokemondb.net/item' },
  ],
  missingno: [
    { name: 'MissingNo. GIF', url: 'https://www.deviantart.com/pokemon-ranger-sumi/art/MissingNo-GIF-667189987' },
    { name: 'Pokemon-Ranger-Sumi', url: 'https://www.deviantart.com/pokemon-ranger-sumi' },
  ],
  bases: [{ name: 'Pokémon HeartGold / SoulSilver', url: 'https://www.spriters-resource.com/ds_dsi/pokemonheartgoldsoulsilver' }],
  hud: [{ name: 'Pokémon Black / White', url: 'https://www.spriters-resource.com/ds_dsi/pokemonblackwhite/' }],
  sheets: [{ name: 'The Spriters Resource', url: 'https://www.spriters-resource.com/' }],
  font: [{ name: 'VT323', url: 'https://fonts.google.com/specimen/VT323' }],
}

/** The contributors of the Spanish plugin "Sprites Animados" the pack's animations come from, as the pack's own credits name them. */
export const PACK_ANIMATORS = [
  'Tenshi of War', 'DPertierra', 'Skyflyer', 'Hellfire_raptor', 'Antiant', 'AshnixsLaw', 'AyanoCloud', 'Azrita', 'BR0DE0', 'Caruban', 'Creobnil', 'DanEx', 'Diegotoon20', 'dimbly', 'ekurepu', 'Ebaru', 'EricLostie', 'Falcon7', 'Federico97_ez', 'Fleimer_', 'Franark122k', 'Hellfire0raptor', 'HM100', 'HyperactiveFlummi', 'iametrine', 'Involuntary-Twitch', 'ItsYugen', 'jinta', 'justnyxnow', 'KingOfThe-X-Roads', 'kiriaura', 'Legitimate Username', 'localghost', 'lucasomi', 'MallowOut', 'mangalos810', 'MCH4R1Z4RD', 'N-Kin', 'NoelleMBrooks', 'Noobiess', 'Nolo33', 'OldSoulja', 'OmegalingYT', 'PKMarioG', 'PomPomKing', 'Poki Papillon', 'PumpkinPastel', 'RetroNC', 'RadicalCharizard', 'seleccion', 'SelenaArmorclaw', 'SkidMarc25', 'Snivy101', 'Sopita_Yorita', 'SoulWardenInfinity', 'TheAetherPlayer', 'TheCynicalPoet', 'Typhlito', 'uppababy',
] as const

/** Who ripped the sprite sheets the look was studied on, as each sheet credits them. */
export const SHEET_RIPPERS = ['Ploaj', 'Floofy Panthar', 'MarioSMentor', 'DeepBlue PacificWaves', 'GameMaster12', 'PikachuMazzinga', 'Ikard', 'redblueyellow', 'lavistardust', 'Xtreme1992'] as const
