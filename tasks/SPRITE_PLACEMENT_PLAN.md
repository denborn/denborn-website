# Where a Pokémon stands and how large it is drawn — plan

**Status:** planned, **not built**. The owner asked for it on 2026-12-05 (decision 482 in [`DECISIONS.md`](../DECISIONS.md)).
**Touches:** a fight's animations ([`BATTLE_EFFECTS_PLAN.md`](BATTLE_EFFECTS_PLAN.md)), which are being built: check `git status` first, and take nothing back that another session wrote.
**Figures:** measured on 2026-12-05 on five Pokémon unless said otherwise. They are leads to prove on every sprite, not proofs.
**Report:** `data-sources/reports/sprite-placement.md` (2026-12-06, increment 1) proved or disproved each lead on every sprite; the corrections are marked *Corrected* below.

Nothing here is a ruling but what cites a decision. What is marked **to ask** is the owner's to decide: ask, do not pick.

## 1. What the owner said (decision 482)

"Most of the attacks are not on the mon itself. in the pokémon games the mons are centered on the battle bases and the moves are done to be set ON the pokémons, yet in our game the mons are not centered on the bases and the moves either. please i need a comple prompt to fix this one and for all, the stop doing weird shit with the foots and such but using what they are really using in the games and fan games and stop looking like ai slope"

"this plus for some reason pokémones don't seem on size, like on the character creation mewtwo is smaller than bulbizare, there is a whole thing about managing sprite sizes in this repo that just looks like it was poorly made"

Three faults, one cause to look for:

1. A Pokémon is not in the middle of its battle base.
2. A move's animation is not on the Pokémon.
3. Pokémon are not at their sizes: one may be drawn smaller than another that is smaller in the games.

And one instruction on the way: no more working a place out from a picture's feet, or from anything else guessed off its pixels. Use what the games and the fan games use.

## 2. What the games and the fan games use

Each line says where it was read. Read it again before building on it.

### The games' own frame

- Showdown's still pictures, `sprites/gen5/` and `sprites/gen5-back/`, are **the games' whole frame of 96 by 96 pixels**, not cut: Bulbasaur is drawn 35 by 33 at (28, 30) of it, Charizard 74 by 80 at (9, 8), Kingambit 65 by 91 at (18, 0). All 1,025 Pokémon have one from the front and one from behind.
- **The games do not line feet up.** Bulbasaur's lowest row in its frame is 63, Pikachu's 70, Charizard's 88, Kingambit's 91. A small Pokémon stands in the middle of the base and a large one comes forward over its near edge. The frame is what is put in place; where a Pokémon is inside it is the artist's.
- So every Pokémon has **one size**: a pixel of its picture is a pixel of the screen, times the one scale of the place it is drawn in.
- *Corrected (report, section 4):* the games' own way is in the decompilation of Black 2 and White 2 (`fuddlesworth/pokebw2` at `0d9be105`). Each sprite is a puppet drawn around one point, its **origin** (`res/pokemon/<name>/*_info.bin`, `*_multi_cells.nmcr`, `*_animations.nanr`, `src/pml/pml_multi_cell_sprite.c`); the battle puts the origin where the Pokémon stands, one position and scale a side (`DEFAULT_POSITION_SINGLE`, `DEFAULT_SCALE_SINGLE`, `src/battle/view/view_multi_cell_sprite.c`). The puppet's first frame, rendered from those files, lies on Showdown's GIF pixel for pixel: the origin is known in all 1,654 Showdown pictures of Pokémon the games have (1,648 exactly). It is about the bottom of the picture, not its middle across (Mewtwo 28 of 90).

### The animated pictures the app shows

- Showdown's animated sprite (`gen5ani`) is cut to the box its animation moves in: Bulbasaur 37 by 38, Charizard 89 by 91, Onix from behind 98 by 70.
- The fan pack's frame (decision 388) is **that same box, in the middle of a square**: Onix from behind is 98 by 98 with Showdown's 98 by 70 at (0, 14); Charizard from behind 98 by 98 with 98 by 83 at (0, 7); Pikachu from the front 50 by 50 with 50 by 46 at (0, 2). Checked on four Pokémon, both sides; between 54% and 100% of the first frame's pixels are the same, the two having one frame's difference in places.
- Matching an animated sprite against the still frame by its first picture found Bulbasaur, Onix and Pikachu where expected, and failed on Charizard from behind and on the pack's Kingambit: **that way alone is not enough.**
- *Corrected (report, section 4):* "the box in the middle of a square" does **not** hold: the square is as large as the box's longer side for 227 of the pack's 712 files (Kingambit's front: 60 × 96 at (31, 9) of 120). The frame is read from the pack's own pictures (all 712 known); Showdown's pictures can borrow it only where the pack's twin has the same box (1,044 of 2,174).

### The fan games: Pokémon Essentials and the pack's plugin

Pokémon Essentials v21.1 at commit `ea7b5d56`, and the plugin of the pack in `.cache/sprite-packs/animated-pokemon-system-1.1.3/Animated_Pokemon_System.zip`.

- The screen is 512 by 384, twice the DS's. The middle of the player's base is (128, 304), of the foe's (384, 176) (`001_Battle_Scene.rb`, `PLAYER_BASE_*`, `FOE_BASE_*`).
- *Corrected:* (128, 304) is the **bottom** of the player's base picture, not its middle: the player's base is held by its bottom edge, the foe's by its middle (`002_Scene_Initialize.rb:145-146` at `ea7b5d56`). On the pack's own bases (`indoor1_base0` 512 × 64, its ellipse from (36, 14) 440 × 50; `indoor1_base1` 256 × 128, from (4, 36) 248 × 60), the player's point is 12.5 DS pixels under its ellipse's middle, the foe's 1 above.
- A Pokémon's sprite is held by **the middle of its bottom edge**, put on the middle of its base (`006_Battle_Scene_Objects.rb`, `pbSetOrigin`, `pbSetPosition`).
- Then **each Pokémon's own offsets** are added, set by hand for every sprite: `BackSprite = x,y` and `FrontSprite = x,y`, doubled, and an altitude for those that float (`010_SpeciesMetrics.rb`, `apply_metrics_to_sprite`). The pack has them for all its sprites in `PBS/pokemon_metrics.txt`, `_forms`, `_female` and `_Gen_9_Pack`: Bulbasaur `BackSprite = 4,2`, `FrontSprite = 0,2`; Charizard `-9,41` and `5,7`; Onix `-2,51` and `0,4`. A large back sprite is pushed far down: much of it is under the screen's edge, as in the games.
- **Two sizes for everyone**: every front sprite at 2, every back sprite at 3 (`[000] Settings.rb`, `FRONT_BATTLER_SPRITE_SCALE`, `BACK_BATTLER_SPRITE_SCALE`). On a DS-sized scene that is 1 and 1.5. No sprite is fitted to anything.
- *Corrected:* the pack gives two pictures a scale of their own (the back of Meowstic's female and of Spiky-eared Pichu, 2 for 3). And its offsets, set by eye on Essentials' bases, do **not** place each picture as the games do: against the games' origin they differ by −12.5 to 6.5 across and −10 to 18 down in front, up to 64.5 down behind (report, section 4).
- **An animation is centred on the middle of the sprite's frame**: its two fixed points, the user's (128, 224) and the target's (384, 96), are brought onto (the sprite's x, its y less half its frame's height) of each (`004_Scene_PlayAnimations.rb`, `setLineTransform`). Those two points are 80 above the two bases: the animations were drawn for a body whose middle is there.

### Showdown's own client

- A sprite's box is put with its middle on its place's point, across and down, and a move's pictures are drawn from that same point (`battle-animations.ts`, `pos()`). No feet either.

## 3. What Denborn does today

Read on 2026-12-05, with another session's work on the animations in the tree.

- **Standing.** `src/ui/battler.tsx` reads where a picture's feet are from its pixels (`useSpriteFeet` in `sprite-shadow.tsx`, `footprintOf` in `footprint.ts`: the columns drawn in the lowest fifth of its rows) and shifts the picture so that the middle of those is on the base (`centreShift`). Decisions 254, 257 and 285.
- **Size.** `PokemonSprite` in `src/ui/sprites.tsx` and `Battler` scale a picture to fit a room (`boxScale` and `gen5Box` in `src/ui/pixel.ts`): a picture larger than its room is drawn smaller, so two Pokémon side by side need not share a scale. Creation's frame does it (`room={SHOWCASE_ROOM}` in `src/features/creation/SpeciesStep.tsx`). About nineteen modules name one of these, sixteen of them in `src/ui`.
- **An animation's centre** is the middle of the box the Pokémon is drawn in on the page (`box()` in `battler.tsx`, `battlerAnimated` in `src/ui/animation-slots.tsx`, `src/animations/place.ts`), which is Showdown's cut box after the shift and the fit above, not the frame Essentials means.
- **The near Pokémon**, found by the animations' own work (decision 481): it is drawn 1.5 times the far one and further left than Essentials draws it, so that some of what is drawn round it goes past the scene's left edge (Swords Dance's swords). The owner left it to this work: "i'll make another agent fix this".
- Not reproduced by me: Mewtwo smaller than Bulbasaur in creation. Reproduce it first.
- *Reproduced (report, section 1):* in the **list of characters**, its showcase (also the session's room and import), not in creation's frame. Its room is about 82 DS pixels wide, Mewtwo's picture 90: `showcasePixel` takes whole device pixels off Mewtwo's until it fits. At 480 px and one device pixel a pixel, Mewtwo is 48 × 36.8 and Bulbasaur 39.5 × 40.5.
- *Also found:* a tall Pokémon is pushed down by `HEAD_ROW` and `.dn-spot__pokemon { margin-top: auto }`, by an amount that depends on the device's pixels; the layers a move's animation is drawn on are not the camera's, so an animation is not enlarged with the Pokémon while the camera closes in (`Battle.tsx`); creation's frame never shows a female picture (`SpeciesStep` asks for gender `N`).

## 4. Diagnose before changing anything

Guessing is how this was got wrong before. First a report, with pictures and numbers, on a fixed panel of about twenty Pokémon: the smallest and the largest, a long one, a wide one from behind, one that floats, one with a tail to one side, Mewtwo and Bulbasaur, three of Generations 6 to 9 from the pack, a form, a female.

1. **Every place a battle sprite is drawn** (creation, the list of characters, the plain, a fight's two sides, the sheet, the team, an evolution, the game master's screens): the scale each Pokémon of the panel is drawn at there, measured on the page. One table. Any place where two differ is a fault.
2. **A fight, on each of the fifteen backdrops**: for each Pokémon, where its frame, its drawn part and the base's middle are, and how far it is from where section 2's rules put it.
3. **Five animations** (a hit on the target, one on the user, a beam from one to the other, a status, a stat change) on four Pokémon of very different sizes: where the animation's centre falls on each body.
4. **Against the real thing**: the owner's own screenshots of Black and White in `tmp/`, and what Essentials' own numbers give for the same Pokémon.

## 5. The rules to build

Mine to propose from section 2; each is shown on the board and ruled by the owner before the old way is removed.

1. **One scale a place.** Every Pokémon drawn in a place is drawn at that place's one scale. Nothing is fitted to a room. A room is made for the games' largest frame, or lets a picture go past its edge as the games do. The scale of each place, and the near side's against the far side's, are **to ask**.
2. **A Pokémon is put by its frame, by data.** Its frame is the square the pack's offsets are for; it is held by the middle of its bottom edge on the middle of its base, then moved by its own offsets. For a sprite of Showdown's the frame is found by arithmetic (the box in the middle of the square), checked against the pack's frames when the artwork is pinned. Every sprite's numbers are written into the game data or its lock at that moment, with where they came from. The app reads no pixel to place a Pokémon.
3. **An animation is centred on the middle of that frame**, as Essentials does, not on the drawn box.
4. **Where the sources disagree or lack a number**, the build stops and lists it; nobody tunes a number by eye. A number with no source is not written.
5. **What goes**: reading feet off a picture, the shift by them, the fit of a picture to a room, and every constant that has no source. Shadows are **to ask**: the pack has its own numbers for them (`ShadowSprite`).

## 6. To ask first

1. Whether "stop doing weird shit with the foots" takes away the standing by the feet everywhere (decisions 257 and 285: a fight, the list of characters, the plain) or in a fight only; and the shadows of decision 254.
2. The scale of each place, once the table of section 4 is seen.
3. The near side: 1.5 times the far side as the pack does, or what Black and White's screenshots measure, if they differ.
4. A large Pokémon seen from behind going under the bottom of the scene, as in the games and the pack.
5. Whether the first 649 keep Showdown's sprites with numbers brought over from the pack, or take the pack's own (decisions 388 and 421), if bringing them over cannot be proven exact.
6. What is drawn round the near Pokémon by an animation (left open by decision 481): at the size it was made, or made larger with the Pokémon; and what happens at the scene's edge.
7. Anything the build stops on.

## 7. On the board before the old way is removed

One board of calibration, kept afterwards: for any Pokémon and side, its picture with the frame, the base's middle, the point it is held by and the animation's centre drawn over it, on any backdrop; the same Pokémon as Essentials' numbers place it; and beside it a real screenshot where there is one. Then the panel of section 4 in every place, before and after.

## 8. Work, in increments that each end with `pnpm verify` green

1. **The report of section 4.** No change to the app.
2. **Ask**: section 6, with the report.
3. **The numbers**: each sprite's frame and offsets into the data when the artwork is pinned, with a report of every sprite's source and of every sprite without one. Tested on made-up sprites.
4. **Tests that say what stays**: where each Pokémon of the panel is drawn today in the places that must not move.
5. **One scale a place**, place by place, each on the board.
6. **Standing by the frame**, in a fight; then wherever the owner said.
7. **The animation's centre.**
8. **Take the old way out**: the modules and constants of section 3 that nothing reads any more.
9. **Documents**: `DECISIONS.md`, `DESIGN.md` (the scene, the sizes), the memory notes that say "feet".

## 9. Verification

- `pnpm verify` after each increment, the browser tests with nothing else running.
- The placing is a pure function of the data: tested on made-up frames and offsets, and checked against Essentials' own arithmetic for the same numbers.
- The report of section 4 run again: one scale a place; every Pokémon of the panel within a pixel of where the rules put it, on all fifteen backdrops; every animation's centre on the frame's middle.
- The board of calibration, looked at by the owner; a real phone.
- Nothing is committed unless the owner asks; files are staged by name.

## 10. Where the work stands (2026-12-06)

Ruled: decisions 487 to 497 (`DECISIONS.md`); the fight's placement is the 2.5D scene's (decision 486, `tasks/BATTLE_SCENE_3D_PLAN.md`, which lists 487 and 491 to 495 for it).

Done, each ended with `pnpm verify` (unit tests all green; browser tests 78 of 80 with the owner's board and Vite up, the two failures passing 8 of 8 alone):

1. **The report** (`data-sources/reports/sprite-placement.md`, `node scripts/measure/sprite-placement.ts census | page --build | report`), the board of calibration (Screens → Sprite placement, `src/app/SpritePlacement.stories.tsx`, drawing the games' and Essentials' rules from `tmp/sprite-placement/holds.json` when the census has been taken).
2. **What stays**: `page --check` holds the fight, the encounter's scene and the plain's size to `tmp/sprite-placement/baseline.json` (taken before any change).
3. **One size a place outside the fight** (decisions 490, 496): `PokemonSprite` fits nothing unless asked; only `Battler` still asks, for the fight, unchanged (proven by `--check`). The rooms of creation, the recap, the form screen and the hub's silhouette, and `showcasePixel`, are gone. Mewtwo in the list: 96 × 73.6 against Bulbasaur's 39.5 × 40.5 (was 48 × 36.8).

Left, in this order:

4. **The 179 sides no source places** (decision 495: the pack's own picture). 96 Pokémon files (83 both sides, 13 one side). Each needs a row of `data-sources/pack-forms.json` checked against Essentials' own form names (`picturesFor` checks them): found so far by `sameForm` with a picture in the pack: Aegislash-Blade (1), Alcremie's eight creams with the Strawberry Sweet (49, 28, 14, 21, 56, 7, 42, 35), Arceus-Fairy (18), Indeedee-F (1), Minior's cores (8 to 13), Silvally-Fire (10), Vivillon's patterns (1 to 17; **the pack's base `VIVILLON` is Archipelago**, Showdown's base Vivillon is Meadow, form 8). Pictures in the pack the name search missed: `DIALGA_1` (Origin Forme, v22), `MAROWAK_1` ("Alolan" against Showdown's "Alola"), `ZARUDE_1`, `PIKACHU_2` to `_17` (names in v22's `pokemon_forms.txt`), `BASCULEGION_1` (v22 numbers its female form 3: read which), `GRENINJA_2` and `_3`. No picture of their own: Pumpkaboo's and Gourgeist's sizes, Sinistea, Polteageist, Poltchageist and Sinistcha's forms, Greninja-Bond: **read Essentials' own fallback** (`GameData::Species` graphic lookup: a form without its file drawn with its species'?) before using it; if it is not that, list them and ask. Then the pin: convert those sides from the pack, move them in `sprites.lock.json` from Showdown's section to the pack's (the sprites' version changes: every device fetches its battle sprites again), write the new release archive (the owner publishes it, decision 417), and make `sync-sprites.ts --pin` keep them from the pack.
5. **The numbers**: `scripts/assets/pin-sprite-frames.ts` writes `data-sources/sprite-frames.json` (every file's point in its own pixels, with its source and the file's SHA-256; for a pack picture, its hold point less its offset less one median a side, both measured where both are known: front −1 and 4, back 0.5 and 17.5 DS pixels on 2026-12-06), and the data build a generated file beside the pack. Not `pack.json` (the game data's version), not the sprite lock (every device would fetch again for nothing).
6. **The list's showcase and the plain stand by that point** (decisions 487, 488, 497), mirrored with the picture; the showcase's ghost too; the shadow is the Pokémon's own picture flattened (decision 489), with the pack's numbers (black, 100 of 255, a quarter as tall). `useSpriteFeet`, `footprint.ts` and `centreShift` stay as long as the fight's `Battler` reads them (decision 486).
7. **Documents**: `DESIGN.md`, `battle-layout.md`, a rule file, `CREDITS.md` (the decompilation's sprites and the pack's metrics read as figures), the memory notes.

### Done after that (2026-12-06, decisions 495 to 498)

4. **Every picture has a point.** `scripts/assets/pin-sprite-frames.ts` (run last by `pnpm data:pin`): the census names each pack picture by Essentials' own form names (`namePackPicture`: a row, else the form of that name in v21.1 then v22, a region read as its adjective, never a Mega form; a form with no picture of its own drawn with its species', as Essentials does), lays the pack's strip on Showdown's picture by its drawn pixels (`layStrip`: 2,106 of Showdown's pictures lie exactly on a frame of the pack's), and switches to the pack's own picture every side neither source places (decision 495; 82 sides; a still form stays a still: the pack's first frame as a PNG, so that the game data is the same), the rest by their species' picture (decision 498). `data-sources/sprite-frames.json`: 2,928 points, 1,654 by the games' origin, 1,274 by the pack's numbers brought onto the games' by one number a side (front −1.5, 3; back 0.25, 19, over 802 and 817 pictures), 0 unplaced. The rows it needs are in `pack-forms.json`, checked by the conversion. **The pack's release archive changed** (`denborn-pack-sprites-85b648a851ad.zip` in `.cache/sprite-packs/converted/`): the owner attaches it to the release `sprites-pack-1.1.3` before the cloud builds this; the sprite lock changed, so each device fetches its battle sprites again.
5. **The numbers reach the app**: the data build writes `src/data/generated/sprite-points.json` (stops on a picture with no point or a point found on another file); `src/data/sprite-points.ts` loads it as the game data is loaded; `useSpritePoints` throws a failed load to the screen's error boundary.
6. **The list's showcase, its ghost, the plain and an evolution on it stand by that point** (decisions 487, 488, 497), mirrored with the picture; the showcase's shadow is the Pokémon's own picture in black at 100/255, a quarter as tall about the point (decision 489, the pack's plugin's numbers). `PokemonSprite` reports the picture it shows with its size, so that MissingNo. (held by its bottom middle: Denborn's own stand-in) is placed as itself.

Left:

- **The board**: the owner rules on the standing and the shadows (Screens → Sprite placement, places `list` and `plain`), then the old way goes where nothing reads it: `SpriteShadow` and `shadowOf` (no longer read), `FOOTPRINT`'s shadow numbers. `useSpriteFeet`, `footprintOf`, `centreShift`, `boxScale`, `gen5Box` and `HEAD_ROW` stay while the fight's `Battler` reads them (decision 486: the 2.5D scene replaces them).
- Not done: the pack's per-picture shadow offsets (`ShadowSprite`, mostly zero) are not applied; the release to publish; a real phone.
