# Generations 6 to 9 — plan

**Status:** **built** on 2026-12-04, not committed. The owner asked for it on 2026-12-03 (decisions 387 and 388 in [`DECISIONS.md`](../DECISIONS.md)) and answered every question it raised (decisions 396 to 420). What was found and measured while building is in `DECISIONS.md`, section 5; the readings taken without asking are in section 2.2. Left for the owner: the sprites' release and the messages to the artists (decision 388, section 3).
**Comes after:** Generations 1 to 5 (decisions 378 to 386, commit `31d9696`). **Comes before:** the forms ([`FORMS_PLAN.md`](FORMS_PLAN.md)), which assume this is done.
**Figures:** measured on 2026-12-03, on `@pkmn/dex` 0.10.12, on Showdown's sprite folders, on the Smogon sprite projects' spreadsheets and on the pack named in section 3. Measure again before relying on one: the sources move.

Nothing here is a ruling but what cites a decision. What is marked **to ask** is the owner's to decide: ask, do not pick.

## 1. What is asked

- The playable Pokémon go from National Pokédex 649 to **1025**, in their base forms. Battle rules and data stay Generation 9.
- Everything ruled for Generations 1 to 5 holds for the new Pokémon: friendship spends a Soothe Bell (379); an item the games want held is spent by itself (380); a move asked for is a move among its six (381); a form only one gender takes is not offered to the other, and the player picks between two evolutions that ask for the same (382); the forms a fight brings are drawn (383); Illusion (384); a device keeps the sprites of what it plays (385); Sketch (386).
- Their sprites: decision 388, section 3.

Not in this step: the forms other than those a fight brings by itself (next step); Mega, Primal and Gigantamax ("coming later", decision 390); Terastallization, Dynamax and Z-Moves, which nobody asked for.

## 2. What the game data says

| | Today (1 to 649) | With 6 to 9 | Note |
|---|---|---|---|
| Pokémon | 649 | 1025 | 72, 88, 96 and 120 more by generation |
| Flagged "Past" by the engine among the new | — | 82 | In, as the Past species of the first 649 already are |
| Abilities of the base forms | 170 | 286 | Each one's own message must be said or listed as not said: the build stops otherwise |
| Moves | 831 | 831 | All already in the data, but those only these Pokémon learn have never been played in Denborn |
| Evolutions | 320 | 473 | 153 into a new Pokémon, 20 of them from a Pokémon playable today |
| Forms a fight brings | 6 | 16 | By `fightForms()` as it is; the build's report lists them |
| French names | all | all | The pinned PokéAPI tables name all 1025, and 311 Abilities |

How far the roster goes is one number: `LAST_GENERATION` in `src/data/generations.ts`. Raise it in a working copy first and read what the build stops on: that list is the work.

### Evolutions the build stops on (17), all to ask

`scripts/data/lib/evolutions.ts` maps an evolution by the general rules or by a ruling in `data-sources/rulings.json`, and stops on any it cannot. Run over all nine generations it stops on these. The second column is the engine's wording. The third is a reading to **put to the owner**, by likeness with decisions 379 to 382, never to apply unasked.

| Evolution | The games ask | A reading to put to the owner |
|---|---|---|
| Eevee → Sylveon | a Fairy-type move and affection | A Fairy-type move among its six |
| Primeape → Annihilape | Rage Fist used 20 times | Rage Fist among its six (381) |
| Stantler → Wyrdeer | Psyshield Bash used 20 times | Psyshield Bash among its six (381) |
| Bisharp → Kingambit | 3 Bisharp leaders defeated | To ask: an item (the Leader's Crest), a level, or the game master's word |
| Scyther → Kleavor | Black Augurite, in Legends: Arceus | The item, spent (380) |
| Ursaring → Ursaluna | Peat Block, under a full moon | The item, spent; no moon, as no day or night (380) |
| Pancham → Pangoro | level 32 with a Dark-type in the party | Level 32 and a Dark-type Pokémon in the session's party, as Mantine (382) |
| Inkay → Malamar | level 30, console upside down | Level 30 |
| Sliggoo → Goodra | level 50, in rain | Level 50 |
| Cosmoem → Solgaleo, Lunala | level 53, by the game's version | The player picks (382) |
| Milcery → Alcremie | spin while holding a Sweet | A Sweet, spent (its 63 looks belong to the forms) |
| Kubfu → Urshifu | a Scroll, in a tower | To ask: an item, or a level (its second style belongs to the forms) |
| Pawmo → Pawmot, Bramblin → Brambleghast, Rellor → Rabsca | 1,000 steps beside the trainer | To ask: a level, a Soothe Bell, or freely |
| Gimmighoul → Gholdengo | 999 coins | To ask: 999 Pokédollars spent, which Denborn has |

A reading that needs a new kind of need (a move of a type, a teammate of a type, Pokédollars) adds it to `EvolutionNeed` in `src/data/types.ts`, with its words on the sheet shown on the board.

Other evolutions go by the general rules, and may still stop the build on an item the game data lacks (the build names it): such an item enters as Clamperl's did (`data-sources/bag-effects.json`, with Denborn's own description in `rulings.json` when the sources have none).

## 3. Sprites (decision 388)

### What exists, front and back, for the 376

| Generation | Pokémon | Showdown `gen5ani`, both sides | In the artists' spreadsheets, not at Showdown | The pack, animated both sides |
|---|---|---|---|---|
| 6 | 72 | 42 | 0 | 71 (Xerneas is still) |
| 7 | 88 | 66 | 3 | 88 |
| 8 | 96 | 52 | 8 | 96 |
| 9 | 120 | 0 | 0 (25 fronts, no back) | 120 |
| All | 376 | 160 | 11 | 375 |

- Showdown also has its 3D-style `ani` set for 202 of the other 216, and a still Gen 5-style picture (`gen5`, `gen5-back`) of all 376. Fourteen of Generation 9 have only the still one there.
- Showdown's animated Gen 5 sprites of later Pokémon are not in its public repository (`smogon/sprites`), which holds the stills only: the folder is fed another way. The artists' own index is four Google spreadsheets, one a generation, each with a tab "animated sprites" that links every finished animation as a forum attachment.

### The rule to build

For each new Pokémon, front and back, and its female picture where there is one:

1. Showdown's `gen5ani` sprite, when Showdown has it from both sides (160).
2. Otherwise the pack's animation, turned into a GIF (215).
3. Xerneas, which nobody has animated: a still picture. **To ask**: the pack's own still, or Showdown's.

A sprite's source is told by the sprite lock, never worked out: `data-sources/sprites.lock.json` records for each file where it came from and its checksum.

### The pack

- "Animated Pokemon System", an add-on of the Deluxe Battle Kit for Pokémon Essentials, by Lucidious89, version 1.1.3 (August 2026). Pages: `https://eeveeexpo.com/resources/1544` and its tutorial at `lucidious89-tutorials.gitbook.io` (Deluxe Battle Kit, add-on tutorials, Animated Pokemon System), which links both archives on MediaFire.
- The two archives as measured are kept in `.cache/sprite-packs/animated-pokemon-system-1.1.3/` (git-ignored): `Animated_Pokemon_Sprites.zip`, 122,348,131 bytes, SHA-256 `c388822b11ad5e0124b3968d372858fa75b15d49ec5f56030995a43d48e12004`; `Animated_Pokemon_System.zip` (the plugin), SHA-256 `1180f6e97076d0eff13ef3ee49e1cd4f9f713b612d40efe7ae36d5cfa2d5f671`. An archive from elsewhere is untrusted: unpack it in a folder of its own, run nothing from it.
- Layout: `Graphics/Pokemon/Front/<NAME>.png` and `Back/<NAME>.png`, `<NAME>` being the Pokémon's id in capitals (`KINGAMBIT`). `<NAME>_female` is a female picture (98 fronts). `<NAME>_<number>` is a form by Essentials' own numbering, which belongs to the forms' step.
- A file is a strip of square frames, each as tall as the strip: the frames are its width divided by its height (about 54 to 77 a front on average). Pixel art in the Black and White style, built on the Smogon projects' pictures. Its author calls the quality uneven: look at every converted Pokémon once.
- How long a frame lasts is in the plugin, not to be guessed: `(speed / 2) × 90` thousandths of a second, `90` being `ANIMATION_FRAME_DELAY` of `[000] Settings.rb`, and `speed` the Pokémon's `AnimationSpeed` in `PBS/pokemon_metrics*.txt` (two numbers, the back's then the front's; 2 when there is none; 0 is a picture that does not move).
- Its credits are in the plugin's `meta.txt`: the contributors of the four Smogon sprite projects, about 70 contributors of the Spanish plugin "Sprites Animados" by name, and four more.

### Turning it into what the app shows

The app shows GIFs from `public/sprites/gen5ani/` and `gen5ani-back/`, and several pieces work on the picture itself (`src/ui/sprites.tsx`, `sprite-shadow.tsx`, `ghost-picture.ts`, `transfer-picture.ts`). Keep that: convert once, when the artwork is pinned, into GIFs named as Showdown names its own, so that nothing of the app changes.

- A script under `scripts/assets/` reads the pinned archive and writes one GIF a strip, with the delay above, transparency kept, and the same bytes from the same input (a pure-JavaScript encoder, so that it runs anywhere). It stops on a strip whose frames do not divide evenly, on more colours than a GIF holds, and on a Pokémon the lock expects and the archive lacks.
- Measure after converting: the files' weight, against the 61 MB of today's 1,504 battle sprites; Cloudflare's limits for static assets on the Free plan, as they are that day.

### Where the build fetches it — to ask before anything ships

The live site is built in the cloud, where the sprite sync downloads each file at its pinned checksum. MediaFire's links expire: a build cannot rely on them. The converted sprites need an address that stays. The repository is public. Options to put to the owner, with what each costs:

1. An archive attached to a release of the repository on GitHub: free, pinned by checksum, and public, which the artists' "please do not redistribute" speaks against.
2. A Cloudflare R2 bucket: an address of the owner's own. Not checked: whether R2 can be turned on without a payment method, which the "no paid Cloudflare service" rule would refuse.
3. The converted sprites committed, as one more exception of the owner's to "artwork is never committed".
4. Any other address the owner controls.

### Rights, in the artists' words

- Generation 6 project (first post, `smogon.com/forums/threads/x-y-sprite-project.3486712/`): "You are free to use this in any project that is not a for-profit product. You must make a credit page and link back to this thread. […] Please do not redistribute these sprites as it gives the false impression you created all of them." and "Others sites and projects can use them but require sending notice to the manager (user Layell) before implementing them".
- Generation 7 project (`…/sun-moon-sprite-project.3577711/`) and the Smogon Sprite Project for Generations 8 and 9 (`…/smogon-sprite-project.3647722/`): "These sprites are also free for use as long as the spriter or the project itself is credited." and "these sprites are free for non-profit use."
- Smogon's sprite repository (`github.com/smogon/sprites`, readme): "The license for these community-created sprites is still being determined and may change in the future, but in the meantime please talk to us first before using them."
- The pack's pages state no terms of use.

So: each project and the pack are credited in `CREDITS.md` and on the credits screen, with links to their threads and pages (the credits screen's test holds the two together); and **the owner writes** to the projects' managers and to the pack's author before it ships. Draft those messages if asked; do not send anything.

## 4. The engine: probe before trusting

Denborn's fights differ from the games where the engine is most sensitive: lines of any length, no Pokémon in reserve, Agony at 0 HP, revival. Before a new Pokémon is trusted, play what it brings on the real engine in Denborn's mod (`src/battle/later-generations.test.ts` is where Generations 2 to 5 were proven), write what is found in `DECISIONS.md` section 5, and ask the owner wherever a rule of Denborn's meets a mechanic. Candidates, read from the engine's data and not complete:

- **No reserve**: Zero to Hero (Palafin never changes if nobody leaves the field), Emergency Exit, Wimp Out, Shed Tail, Commander (Tatsugiri inside Dondozo).
- **Revival and the fallen**: Revival Blessing against decisions 171 to 176; Supreme Overlord and Last Respects, which count the fallen.
- **A foe falling**, which in Denborn is Agony: Battle Bond, Beast Boost, Soul-Heart, Chilling Neigh, Grim Neigh, As One, Receiver, Power of Alchemy. How Moxie behaves today is the precedent.
- **Forms inside a fight** (decision 383's path): Stance Change, Schooling, Shields Down, Disguise, Ice Face, Hunger Switch, Gulp Missile, Power Construct. Zygarde's Complete Forme changes its HP: check the plates and the sheet.
- **Along a line of any length**: Costar, Dancer, Opportunist, Symbiosis, Hospitality, Battery, Power Spot, Steely Spirit, the Veils. Whole line or neighbours: as the engine does, and said so.
- **Made for Terastallization**, which Denborn does not have: Tera Shift, Tera Shell, Teraform Zero, Embody Aspect, Tera Blast, Tera Starstorm. Say what each does without it.
- **An item used up**: Booster Energy with Protosynthesis and Quark Drive, against what a fight gives back to the sheet (`src/domain/after-fight.ts`).
- **Moves never played**: Dragon Darts, Expanding Force, Court Change, Doodle, Order Up, Population Bomb, Rage Fist (its count through a kept fight), Salt Cure, Syrup Bomb.

Add the engine code newly relied on to `src/battle/tripwires.test.ts`, and Pokémon of these generations to the pools of `src/battle/differential.test.ts`.

## 5. Work, in increments that each end with `pnpm verify` green

1. **Ask first**: the 17 evolutions; where the build fetches the pack; Xerneas's picture. Record each answer as a decision.
2. **Dry run**: `LAST_GENERATION` at 9 in the working copy; read every stop of the build and its report; accept no fingerprint yet.
3. **Rulings into data**: `rulings.json`, `bag-effects.json`, a new kind of need if one was ruled, with its test on made-up records and its words on the board.
4. **Engine**: the probes of section 4, their tests, the tripwires.
5. **Battle text**: each new Ability's message said in the games' words or listed under `unsaid` with why (`data-sources/battle-messages.json`).
6. **Sprites**: the pack as a second source of the sync, the conversion, the lock, the address the owner chose, the credits.
7. **Lift the cap**: `pnpm data:pin`, `pnpm data`, read the report, `pnpm data:accept`. Measure before and after: the game data's size and parse time, the creation wheel and the game master's two lists at 1,025 rows, a creation link that lets all 1,025 be created and its QR code against decision 99, the sprites' weight, the first download.
8. **Screens**: the generation filters offer GEN 6 to GEN 9 by themselves (check both the tray's chips and the game master's group at 320 pixels wide); stories; one browser test.
9. **Documents**: `DECISIONS.md` (rulings, readings in 2.2, findings and measures in 5), `.claude/CLAUDE.md` and the two rule files that say "Generations 1 to 5", `README.md`, `CREDITS.md`, `DESIGN.md`, dated notes in the specifications.

## 6. Verification

- `pnpm verify` after each increment, the browser tests with nothing else running; a failed one is run again alone before it is believed.
- The build's report: 1,025 Pokémon, every evolution by a rule or a ruling, no problem left.
- No test asserts a fact of the games: made-up packs for our logic, the generator for the real data.
- On the board: a fight between Pokémon of the two sources of sprites, the lists at 1,025 rows, any new word on the sheet. The owner looks before it ships.
- By hand, two browsers: create, evolve and fight with one Pokémon of each new generation; a character file, a campaign file and a creation link made before still open.
- Nothing is committed unless the owner asks; files are staged by name.
