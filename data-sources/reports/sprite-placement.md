# Where a Pokémon stands, how large it is drawn, where a move lands — the report

Decision 482, increment 1 of the plan (`tasks/SPRITE_PLACEMENT_PLAN.md`). Measured, not changed: nothing in the app was changed to take these numbers.
Written by `node scripts/measure/sprite-placement.ts report` from the census (`census`) and the board’s measures (`page`, board page Screens/Sprite placement).
The pictures named below are in `tmp/sprite-placement/pictures/` (never committed: they show the artwork).

- Census taken 2026-12-06T16:58:42.845Z; sources: decompilation https://github.com/fuddlesworth/pokebw2.git at 0d9be105b563c48dbff260a1e8d2e127f91ae35b; pack Animated_Pokemon_Sprites.zip (c388822b11ad), Animated_Pokemon_System.zip (1180f6e97076); essentials PBS/pokemon.txt at 44bb2d253f4129f9fe57c39555d38f83b8e74863.
- Board measured 2026-12-06T17:05:35.417Z on commit `8f85c401` with 45 files changed in the tree (another session’s fight animations among them), from a static build of the board, with reduced motion so that nothing moves while measured.
- Screens: 480 px, 1 device pixel a pixel; 480 px, 2 device pixels a pixel; Pixel 7 (412 px, 2.625).

## 1. Mewtwo smaller than Bulbasaur

Reproduced in the **list of characters** (its showcase; the session’s room and the import screen draw the same one), not in creation’s own frame, where Mewtwo was drawn larger. The cause: the showcase’s room is about 82 DS pixels wide and Mewtwo’s picture 90, so `showcasePixel` (`src/ui/showcase.ts`) took whole device pixels off each pixel of Mewtwo until it fitted, and none off Bulbasaur’s; on a screen of one device pixel a pixel, Mewtwo’s pixels dropped to half. Mewtwo (picture 90 × 69) against Bulbasaur (37 × 38), drawn, in DS pixels:

| Screen | Before (baseline) | Now (decision 490: one size, nothing fitted) |
| --- | --- | --- |
| 480 px, 1 device pixel a pixel | 48 × 36.8 (×0.53) against 39.5 × 40.5 (×1.07) **Mewtwo shorter** | 96 × 18.4 (×1.07) against 39.5 × 10.1 (×1.07) |
| 480 px, 2 device pixels a pixel | 72 × 55.2 (×0.8) against 39.5 × 40.5 (×1.07) | 96 × 18.4 (×1.07) against 39.5 × 10.1 (×1.07) |
| Pixel 7 (412 px, 2.625) | 63.9 × 49 (×0.71) against 35 × 36 (×0.95) | 85.2 × 16.3 (×0.95) against 35 × 9 (×0.95) |

Pictures: `list-480x1.png`, `list-480x2.png`, `list-412x2.625.png`.

## 2. The scale each Pokémon of the panel is drawn at, place by place

DS pixels a pixel of its picture takes (the paper sheet, outside the DS, in CSS pixels). One place should have one scale; where the panel’s spread is wider than rounding to device pixels makes it, the place fits each picture to its room on its own.

| Place | Screen | Pokémon | Before (baseline) | Now |  |
| --- | --- | --- | --- | --- | --- |
| fight (far) | 480 px, 1 device pixel a pixel | 20 | 1 to 1 | 1 to 1 | one scale |
| fight (near) | 480 px, 1 device pixel a pixel | 20 | 1 to 1.5 | 1 to 1.5 | **differ** (smallest: blacephalon) |
| fight (far) | 480 px, 2 device pixels a pixel | 20 | 0.75 to 1 | 0.75 to 1 | **differ** (smallest: blacephalon, koraidon) |
| fight (near) | 480 px, 2 device pixels a pixel | 20 | 1.25 to 1.5 | 1.25 to 1.5 | **differ** (smallest: blacephalon) |
| fight (far) | Pixel 7 (412 px, 2.625) | 20 | 1 to 1 | 1 to 1 | one scale |
| fight (near) | Pixel 7 (412 px, 2.625) | 20 | 1.25 to 1.5 | 1.25 to 1.5 | **differ** (smallest: blacephalon) |
| creation (a Pokédex screen) | 480 px, 1 device pixel a pixel | 19 | 0.65 to 1 | 1 to 1 | one scale |
| creation (a Pokédex screen) | 480 px, 2 device pixels a pixel | 19 | 0.65 to 1 | 1 to 1 | one scale |
| creation (a Pokédex screen) | Pixel 7 (412 px, 2.625) | 19 | 0.65 to 1 | 1 to 1 | one scale |
| recap (a Pokédex screen) | 480 px, 1 device pixel a pixel | 20 | 0.63 to 1 | 1 to 1 | one scale |
| recap (a Pokédex screen) | 480 px, 2 device pixels a pixel | 20 | 0.63 to 1 | 1 to 1 | one scale |
| recap (a Pokédex screen) | Pixel 7 (412 px, 2.625) | 20 | 0.63 to 1 | 1 to 1 | one scale |
| list (a scene) | 480 px, 1 device pixel a pixel | 20 | 0.53 to 0.53 | 0.53 to 0.53 | one scale |
| list (the den’s inside: the list’s showcase) | 480 px, 1 device pixel a pixel | 40 | 0.53 to 1.07 | 1.07 to 1.07 | one scale |
| list (a scene) | 480 px, 2 device pixels a pixel | 20 | 0.53 to 0.53 | 0.53 to 0.53 | one scale |
| list (the den’s inside: the list’s showcase) | 480 px, 2 device pixels a pixel | 40 | 0.27 to 1.07 | 1.07 to 1.07 | one scale |
| list (a scene) | Pixel 7 (412 px, 2.625) | 20 | 0.71 to 0.71 | 0.71 to 0.71 | one scale |
| list (the den’s inside: the list’s showcase) | Pixel 7 (412 px, 2.625) | 40 | 0.47 to 0.95 | 0.95 to 0.95 | one scale |
| portrait (a menu screen) | 480 px, 1 device pixel a pixel | 20 | 1.07 to 1.07 | 1.07 to 1.07 | one scale |
| portrait (a menu screen) | 480 px, 2 device pixels a pixel | 20 | 0.8 to 1.07 | 1.07 to 1.07 | one scale |
| portrait (a menu screen) | Pixel 7 (412 px, 2.625) | 20 | 0.95 to 0.95 | 0.95 to 0.95 | one scale |
| paper | 480 px, 1 device pixel a pixel | 20 | 1.25 to 1.25 | 1.25 to 1.25 | one scale |
| paper | 480 px, 2 device pixels a pixel | 20 | 1.25 to 1.25 | 1.25 to 1.25 | one scale |
| paper | Pixel 7 (412 px, 2.625) | 20 | 1.25 to 1.25 | 1.25 to 1.25 | one scale |
| plain (a scene) | 480 px, 1 device pixel a pixel | 20 | 0.53 to 0.53 | 0.53 to 0.53 | one scale |
| plain (a scene) | 480 px, 2 device pixels a pixel | 20 | 0.53 to 0.53 | 0.53 to 0.53 | one scale |
| plain (a scene) | Pixel 7 (412 px, 2.625) | 20 | 0.71 to 0.71 | 0.71 to 0.71 | one scale |
| encounter-scene (a scene) | 480 px, 1 device pixel a pixel | 20 | 1 to 1 | 1 to 1 | one scale |
| encounter-scene (a scene) | 480 px, 2 device pixels a pixel | 20 | 0.75 to 1 | 0.75 to 1 | **differ** (smallest: blacephalon, koraidon) |
| encounter-scene (a scene) | Pixel 7 (412 px, 2.625) | 20 | 1 to 1 | 1 to 1 | one scale |
| encounter-hub (a scene) | 480 px, 1 device pixel a pixel | 20 | 0.53 to 0.53 | 0.53 to 0.53 | one scale |
| encounter-hub (a scene) | 480 px, 2 device pixels a pixel | 20 | 0.53 to 0.53 | 0.53 to 0.53 | one scale |
| encounter-hub (a scene) | Pixel 7 (412 px, 2.625) | 20 | 0.47 to 0.47 | 0.47 to 0.47 | one scale |
| encounter-enemy (a scene) | 480 px, 1 device pixel a pixel | 20 | 1.07 to 1.07 | 1.07 to 1.07 | one scale |
| encounter-enemy (a scene) | 480 px, 2 device pixels a pixel | 20 | 0.8 to 1.07 | 1.07 to 1.07 | one scale |
| encounter-enemy (a scene) | Pixel 7 (412 px, 2.625) | 20 | 0.95 to 0.95 | 0.95 to 0.95 | one scale |

## 3. A fight, on the fifteen backdrops

Measured on 15 backdrops, both sides, the camera at rest, at 480 px, 1 device pixel a pixel. Fourteen of them are one drawing of the ground; the beach has its own bases, a little further right on the screen. Today a Pokémon stands by the middle of its feet, read off its picture (cyan cross on the board); the base’s middle is magenta. In DS pixels, across then down; a positive number is to the right of or under the base’s middle.

The rules drawn over each picture (`fight-<side>-<backdrop>-480x1.png`): **cyan** today’s box; **magenta** the games’ rule (the games’ origin of the picture, found in Black 2 and White 2’s own sprite, on the base’s middle); **yellow** Essentials’ rule with the pack’s numbers (the middle of the bottom of the pack’s square frame, on Essentials’ point for the side, -1 DS pixel under the far base’s middle and 12.5 under the near one’s, as on its own bases, then moved by the pack’s offsets).

### The far side, on the meadow

| Pokémon | Picture | Scale | Stands today, from the base’s middle | Box’s bottom middle, from the base’s middle | Today’s box from the games’ rule | Today’s box from Essentials’ rule |
| --- | --- | --- | --- | --- | --- | --- |
| bulbasaur | 37 × 38 | ×1 | 0, 3 | -1.5, 3 | -7, 3 | -1, 2 |
| mewtwo | 90 × 69 | ×1 | 0, 3 | 13.5, 3 | -3.5, 3 | -0.5, -1 |
| pikachu | 50 × 46 | ×1 | 0, 3 | 7, 3 | -3, 4 | 0, 2 |
| pikachu-f | 50 × 46 | ×1 | 0, 3 | 7, 3 | -3, 4 | -0.5, 2 |
| charizard | 89 × 91 | ×1 | 0, 3 | 5.5, 9.8 | -4, 9.8 | 0.5, 3.8 |
| onix | 73 × 74 | ×1 | 0, 3 | -10, 3 | -5.5, 2 | -10.5, 0 |
| charmeleon | 69 × 56 | ×1 | 0, 3 | 13.5, 3 | -5, 3 | -2.5, 0 |
| gastly | 67 × 75 | ×1 | 0, 3 | -6.5, 3 | -14, 2 | -6.5, 5 |
| swinub | 35 × 25 | ×1 | 0, 3 | -1.5, 3 | 2, 3 | -1.5, 2 |
| lugia | 153 × 97 | ×1 | 0, 3 | 2, 16.2 | 1.5, 22.2 | 2.5, 26.2 |
| blacephalon | 100 × 143 | ×1 | 0, 3 | -6, 65.2 | — | -1.5, 63.2 |
| koraidon | 156 × 130 | ×1 | 0, 3 | -28.5, 51.4 | — | -18.5, 45.4 |
| dondozo | 88 × 74 | ×1 | 0, 3 | 5, 3 | — | -1, -4 |
| greninja | 91 × 72 | ×1 | 0, 3 | -4.5, 3 | — | -8, -5 |
| kingambit | 60 × 96 | ×1 | 0, 3 | -1, 15.1 | — | -2, 11.1 |
| dragapult | 92 × 82 | ×1 | 0, 3 | 10, 3 | — | 10, 3 |
| giratina-origin | 102 × 89 | ×1 | 0, 3 | -3, 7.6 | -3, 7.6 | -0.5, 1.6 |
| typhlosion-hisui | 72 × 77 | ×1 | 0, 3 | -3.5, 3 | — | -6.5, -1 |
| pikachu-belle | 50 × 46 | ×1 | 0, 3 | 7, 3 | — | 0, 2 |
| wailord | 103 × 88 | ×1 | 0, 3 | 7, 6.6 | 10.5, 8.6 | 7, 6.6 |

### The near side, on the meadow

| Pokémon | Picture | Scale | Stands today, from the base’s middle | Box’s bottom middle, from the base’s middle | Today’s box from the games’ rule | Today’s box from Essentials’ rule |
| --- | --- | --- | --- | --- | --- | --- |
| bulbasaur | 32 × 37 | ×1.5 | 0, 4.5 | 2.3, 4.5 | 2.3, 4.5 | -1.7, -8.5 |
| mewtwo | 95 × 71 | ×1.5 | 0, 4.5 | -16.5, 4.5 | -3.7, 6 | -4.5, -36.5 |
| pikachu | 40 × 47 | ×1.5 | 0, 4.5 | -7.5, 4.5 | -1.5, 4.5 | -3.2, -13 |
| pikachu-f | 41 × 47 | ×1.5 | 0, 4.5 | -8.2, 4.5 | -1.5, 4.5 | -3.2, -13 |
| charizard | 98 × 83 | ×1.5 | 0, 4.5 | -12.7, 4.5 | 3.8, 4.5 | -3.7, -37 |
| onix | 98 × 70 | ×1.5 | 0, 4.5 | 37.5, 4.5 | 36, 4.5 | 39.5, -38 |
| charmeleon | 67 × 60 | ×1.5 | 0, 4.5 | -9, 4.5 | -3.7, 4.5 | 0, -25 |
| gastly | 64 × 78 | ×1.5 | 0, 4.5 | 3.8, 4.5 | 11.3, 1.5 | — |
| swinub | 34 × 26 | ×1.5 | 0, 4.5 | 1.5, 4.5 | 0, 3 | -0.5, -10 |
| lugia | 146 × 103 | ×1.5 | 0, 4.5 | 18, 16.7 | 13.5, 22.7 | 16, -27.3 |
| blacephalon | 85 × 144 | ×1 | 0, 4.5 | 8, 5.5 | — | -1.5, -43 |
| koraidon | 92 × 90 | ×1.5 | 0, 4.5 | 1.5, 4.5 | — | 16.5, -48.5 |
| dondozo | 131 × 106 | ×1.5 | 0, 4.5 | 9.8, 21.5 | — | 28.8, -53.5 |
| greninja | 75 × 62 | ×1.5 | 0, 4.5 | -6, 4.5 | — | 3.3, -35 |
| kingambit | 58 × 93 | ×1.5 | 0, 4.5 | 10.5, 4.5 | — | 11.3, -42 |
| dragapult | 91 × 81 | ×1.5 | 0, 4.5 | -8.2, 4.5 | — | -9.2, -54.5 |
| giratina-origin | 104 × 86 | ×1.5 | 0, 4.5 | 18.8, 4.5 | 3.8, 4.5 | 5.5, -46 |
| typhlosion-hisui | 64 × 76 | ×1.5 | 0, 4.5 | 2.3, 4.5 | — | 10.8, -39.5 |
| pikachu-belle | 41 × 47 | ×1.5 | 0, 4.5 | -8.2, 4.5 | — | -3.2, -13 |
| wailord | 110 × 70 | ×1.5 | 0, 4.5 | 3.8, 4.5 | 11.3, 9 | 4.5, -66.5 |

### Every backdrop: how far today’s box is from each rule’s, in DS pixels

For each Pokémon of the panel that the rule has numbers for. Every backdrop measured on screen; all fifteen give the same numbers, as today’s way and both rules all stand a Pokémon from its base’s middle, which the beach only moves.

| Backdrop | Games’ rule, far | Games’ rule, near | Essentials’ rule, far | Essentials’ rule, near |
| --- | --- | --- | --- | --- |
| forest | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| earthy-cave | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| desert | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| deep-sea | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| damp-cave | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| city | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| beach | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| beach-shore | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| meadow | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| ice-cave | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| mountain | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| volcano-cave | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| thunder-plains | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| route | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |
| river | 3.6 to 22.2 (median 5.9) | 3 to 36.3 (median 5.9) | 1.1 to 63.2 (median 4.1) | 8.7 to 66.7 (median 37.2) |

## 4. Every sprite: what the games and the fan games say of it

2928 files pinned (2134 Showdown animated, 760 converted from the fan pack, 34 stills). In the folders but not pinned: none.

### The games’ own origin

Black 2 and White 2 draw each sprite as a puppet of parts around one point, its origin, which the battle puts where the Pokémon stands (`MultiCellSprite`, `src/pml/pml_multi_cell_sprite.c` of the decompilation). The puppet’s first frame, rendered from the decompilation’s own files, was laid on the first frame of Showdown’s GIF of the same Pokémon: it lies exactly on it for 1648 of 1654 sides; the others, with the share of their drawn pixels that lie on each other: gen5ani-back/abra.gif 0.994, gen5ani-back/karrablast.gif 0.96, gen5ani-back/omanyte.gif 0.999, gen5ani/grimer.gif 0.999, gen5ani/onix.gif 0.997, gen5ani/suicune.gif 0.994. So where the games hold every one of these pictures is known, to the pixel. 53 sides of Generations 1 to 5 are forms the games do not have (Alolan, Galarian, Hisuian forms, Pikachu’s caps, Arceus-Fairy…): Showdown’s pictures of them have no origin of the games’. Arceus’s types are one puppet in other colours, as in the games.

The origin is about the bottom of the picture, never its middle across: mewtwo 28 of 90 across, 69 of 69 down; charizard 35 of 89 across, 91 of 91 down; bulbasaur 13 of 37 across, 38 of 38 down; onix 41 of 73 across, 73 of 74 down; lugia 76 of 153 across, 103 of 97 down.

### The fan pack’s frame

The pack draws each Pokémon from a square frame held by the middle of its bottom edge. The conversion cuts it to the box its drawing moves in (`cropped`, `scripts/assets/lib/pack.ts`) and keeps nothing of where that box was; the census reads it back from the pack’s pictures: the hold point is known for 760 of 760 of the pack’s files.
The lead “the box in the middle of a square as large as its longer side” (plan, section 2) **does not hold**: the square is as large as the box’s longer side for 240 of 760, the box is in its middle across for 397 and down for 407. Kingambit’s front is 60 × 96 at (31, 9) of a square of 120. No arithmetic can stand in for the frame: it is read from the pack’s pictures.

Showdown’s pictures against the pack’s of the same Pokémon (2134): the same box 1043 of 2134, within a pixel 1988; the same first frame 450. The pack’s pictures of Generations 1 to 5 are Black and White’s, often started on another frame or cut a pixel otherwise: its numbers can be brought over only where the box is the same.

### The fan pack’s numbers

Every picture has offsets in the pack’s metrics (`PBS/pokemon_metrics*.txt` of its plugin), its own section or, as the plugin falls back, its species’ (514 of 2894 by the species’). A scale of their own, which the plugin uses instead of every front sprite’s 2 and back sprite’s 3: gen5ani-back/meowstic-f.gif (2), gen5ani-back/pichu-spikyeared.gif (2). Sections in two metrics files: 0.

### The games against the pack, sprite by sprite

Where both are known (1619 sides: Showdown’s pictures of Generations 1 to 5 whose pack twin has the same box), the pack’s offset minus the gap between the pack’s hold point and the games’ origin, in DS pixels. If the pack placed each picture as the games do, this would be one number a side.

| Side | Across | Down |
| --- | --- | --- |
| front | -22 to 6.5 (median -1.5) | -13 to 21 (median 3) |
| back | -16.5 to 16.5 (median 0.3) | -3.5 to 70 (median 19) |

It is not one number: the pack’s makers set each Pokémon by eye on Essentials’ own bases, and their choices differ from the games’ by up to a dozen pixels in front and several dozen behind. The two sources cannot both be followed.

### Pictures with no point from either source

0 of 2928 sides have neither the games’ origin (the games do not have them) nor the pack’s frame (the pack’s picture of them is cut to another box, so its frame cannot be laid on Showdown’s). Decision 487 holds a picture the games lack by the pack’s numbers, which are the pack’s pictures’; these cannot be placed from a source as they are:

| Kind | Sides | Files |
| --- | --- | --- |

## 5. Where a move’s animation is centred on each body

Today a move’s animation is centred on the middle of the Pokémon’s drawn box (`use-step-animation.ts`); Essentials centres it on the middle of the Pokémon’s square frame (`004_Scene_PlayAnimations.rb`, `setLineTransform`), for which its animations were drawn. How far today’s centre is from the frame’s middle, the Pokémon drawn as it is today, in DS pixels (across, down):

| Side | Pokémon | Today’s centre from the frame’s middle |
| --- | --- | --- |
| far | bulbasaur | -0.5, 0 |
| far | mewtwo | 0, -0.5 |
| far | pikachu | 0, 0 |
| far | pikachu-f | -0.5, -0.5 |
| far | charizard | 0, 0 |
| far | onix | 0.5, 0 |
| far | charmeleon | 0, -0.5 |
| far | gastly | 0, 0 |
| far | swinub | 0, -1 |
| far | lugia | -0.5, -0.5 |
| far | blacephalon | -0.5, 0 |
| far | koraidon | 0, 0 |
| far | dondozo | 0, 2 |
| far | greninja | -0.5, 10 |
| far | kingambit | 1, -3 |
| far | dragapult | 0, 0 |
| far | giratina-origin | -1.5, 0 |
| far | typhlosion-hisui | 5, -3.5 |
| far | pikachu-belle | 0, 0 |
| far | wailord | 0, -0.5 |
| near | bulbasaur | 0, -0.7 |
| near | mewtwo | 0, -1.5 |
| near | pikachu | 0.8, 0 |
| near | pikachu-f | 0, 0 |
| near | charizard | 0, -0.7 |
| near | onix | 0, 0 |
| near | charmeleon | 0, -0.7 |
| near | swinub | 0, 0 |
| near | lugia | 0, -2.3 |
| near | blacephalon | -0.5, 0 |
| near | koraidon | 0, 0 |
| near | dondozo | 0, -0.7 |
| near | greninja | -8.2, 22.5 |
| near | kingambit | -0.7, 0 |
| near | dragapult | 0, 0 |
| near | giratina-origin | -0.7, -0.7 |
| near | typhlosion-hisui | -7.5, -1.5 |
| near | pikachu-belle | 0, 0 |
| near | wailord | -0.7, -0.7 |

So with the camera at rest, today’s centre is the frame’s middle for most Pokémon: the cut box is usually centred in its frame. It is off where the pack’s box is not (Greninja, Hisuian Typhlosion, Kingambit), by up to 22.5 DS pixels.

**Read in the code, not measured on screen:** the layers a move’s animation is drawn on are siblings of the camera’s layers (`Battle.tsx`, the `AnimationLayerView`s beside the `SceneSpot`s inside `SceneWorld`), so an animation follows where a Pokémon is but not how much the camera enlarges it: while a round is told, the camera closes in on a side (`SHOTS` in `scene-camera.ts`: z 0.15 and 0.1), the Pokémon grows and the animation does not. That alone puts an animation off a body that the camera has enlarged. Decision 483’s work (Black and White’s own camera during a move, `held` on `SceneWorld`) is changing this very place now; it is to be measured on the board once that is in.

Black and White 2’s own animations (decision 483) are placed from the games’ own points, the origin of section 4 among them; where they put a move on a Pokémon is that work’s to read from the decompilation, and is not measured here.

