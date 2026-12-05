# The fan project's animations, as read

Written by scripts/assets/read-animations.ts on the archive of the "Gen 9 Move Animation Project" (decision 438). Nothing is converted here and nothing of the archive is run: it is checked by its SHA-256, its data file is read as plain data (scripts/assets/lib/marshal.ts) and turned into animations by what Essentials v21.1 says each field means (scripts/assets/lib/essentials-animations.ts), which stops on anything it does not know.

- Archive: `.cache/effects-packs/gen9-move-animation-project-2024-08-09/Gen 9 Move Animation Project.zip`, 53,537,466 bytes, SHA-256 `931691c2e0b4b7817aa891aaa6653febdd7c7d0870dc657dad331f16752af24b` (the one measured on 2026-12-04).
- Data file: `Data/PkmnAnimations.rxdata`, 14,807,403 bytes.
- Sheets (`Graphics/Animations/`): 682 files, 22.4 MiB.
- Sounds (`Audio/SE/Anim/`): 1479 files, 40.3 MiB; 48 names have more than one file (another extension).

## The file

Ruby's Marshal 4.8. One `PBAnimations` holding 1532 places in its `@array`, 0 of them empty.

| Field of an animation | Animations that have it | Known to Essentials v21.1 |
|---|---|---|
| `@array` | 1532 | yes |
| `@foreflip` | 1 | **no** |
| `@graphic` | 1532 | yes |
| `@hue` | 1532 | yes |
| `@id` | 1532 | yes |
| `@name` | 1532 | yes |
| `@oppflip` | 6 | **no** |
| `@position` | 1532 | yes |
| `@scope` | 1532 | yes |
| `@targets` | 19 | **no** |
| `@timing` | 1532 | yes |

**`@targets`**, not in Essentials v21.1's `PBAnimation`:
- 3: 16 animations, for instance `Move:ACIDDOWNPOUR`, `Move:CONTINENTALCRUSH`, `Move:CORKSCREWCRASH`, `Move:GENESISSUPERNOVA`, `Move:LETSSNUGGLEFOREVER`, `OppMove:LETSSNUGGLEFOREVER`
- 1: 2 animations, for instance `Move:CLANGOROUSSOULBLAZE`, `OppMove:CLANGOROUSSOULBLAZE`
- 0: 1 animations, for instance `Move:GUARDIANOFALOLA`

**`@oppflip`**, not in Essentials v21.1's `PBAnimation`:
- true: 6 animations, for instance `Move:CLANGOROUSSOULBLAZE`, `OppMove:CLANGOROUSSOULBLAZE`, `Move:CONTINENTALCRUSH`, `Move:LETSSNUGGLEFOREVER`, `Move:SEARINGSUNRAZESMASH`, `Move:SOULSTEALING7STARSTRIKE`

**`@foreflip`**, not in Essentials v21.1's `PBAnimation`:
- false: 1 animations, for instance `Move:SEARINGSUNRAZESMASH`

## The reading

**The reading stops** on 19 of 1532 animations. Until each stop is understood, nothing is converted.

- 17 stop only on `@targets` or `@oppflip` or `@foreflip`; below they are read past those fields, for this report only.
- animation 1217 "Move:CLANGOROUSSOULBLAZE", frame 0, cell 2: priority 4; left out below.
- animation 1218 "OppMove:CLANGOROUSSOULBLAZE", frame 0, cell 2: priority 4; left out below.

Of the 19 animations the reading stops on, none is a move of the game (they are Z-Moves).

## Against the game's moves

1530 animations: 246 `other`, 81 `Common`, 882 `Move`, 321 `OppMove`. Of the game's 831 moves, 823 have a `Move:` animation and 306 also an `OppMove:` one. Lacking: BLAZINGTORQUE, COMBATTORQUE, HARDPRESS, IVYCUDGEL, MAGICALTORQUE, NOXIOUSTORQUE, TERABLAST, WICKEDTORQUE.

Names given to more than one place (Essentials plays a later part as the place after the first, whatever its name): 38.

| Name | Places |
|---|---|
| `` | 44, 45, 340, 341, 497, 498, 687, 688, 690, 691, 855, 856, 1000, 1001, 1101, 1102, 1203, 1204, 1260, 1261, 1405, 1406, 1408, 1409, 1527, 1528, 1530, 1531 |
| `Barrage hit 2` | 56, 61 |
| `Barrage hit 3` | 57, 62 |
| `Barrage hit 4` | 58, 63 |
| `Barrage hit 5` | 59, 64 |
| `Bonemerang hit 2` | 76, 78 |
| `Fury Attack hit 2` | 135, 140 |
| `Fury Attack hit 3` | 136, 141 |
| `Fury Attack hit 4` | 137, 142 |
| `Fury Attack hit 5` | 138, 143 |
| `Pin Missile hit 2` | 215, 220 |
| `Pin Missile hit 3` | 216, 221 |
| `Pin Missile hit 4` | 217, 222 |
| `Pin Missile hit 5` | 218, 223 |
| `Spike Cannon hit 2` | 283, 288 |
| `Spike Cannon hit 3` | 284, 289 |
| `Spike Cannon hit 4` | 285, 290 |
| `Spike Cannon hit 5` | 286, 291 |
| `present heal placeholder` | 443, 445 |
| `Arm Thrust hit 2` | 503, 508 |
| `Arm Thrust hit 3` | 504, 509 |
| `Arm Thrust hit 4` | 505, 510 |
| `Arm Thrust hit 5` | 506, 511 |
| `Bullet Seed hit 2` | 527, 532 |
| `Bullet Seed hit 3` | 528, 533 |
| `Bullet Seed hit 4` | 529, 534 |
| `Bullet Seed hit 5` | 530, 535 |
| `Icicle Spear hit 2` | 584, 589 |
| `Icicle Spear hit 3` | 585, 590 |
| `Icicle Spear hit 4` | 586, 591 |
| `Icicle Spear hit 5` | 587, 592 |
| `Rock Blast hit 2` | 628, 633 |
| `Rock Blast hit 3` | 629, 634 |
| `Rock Blast hit 4` | 630, 635 |
| `Rock Blast hit 5` | 631, 636 |
| `Double Hit hit 2` | 728, 730 |
| `Dual Chop hit 2` | 883, 885 |
| `Gear Grind hit 2` | 910, 912 |

Places with no prefix: 246: later parts of moves (below), 42 section titles or empty places, placeholders (below), and 3 others, parts of moves the game does not have: `Guardian of Alola Lele`, `Guardian of Alola Bulu`, `Guardian of Alola Fini`.

Later parts of the game's moves: 174, in 78 animations: 135 a later hit, 21 a charging turn, 18 another. Which part Essentials plays when is in its move scripts, to be read there. The others:

- `Move:BRICKBREAK`: `Brick Break screens`
- `Move:DRAGONDARTS`: `Dragon Darts Shiny`
- `OppMove:DRAGONDARTS`: `Opp Dragon Darts Shiny`
- `Move:FICKLEBEAM`: `Fickle Beam all out`
- `Move:ORDERUP`: `Order Up Curly`, `Order Up Droopy`, `Order Up Stretchy`
- `Move:RAGINGBULL`: `Raging Bull Fire`, `Raging Bull Water`
- `OppMove:RAGINGBULL`: `Raging Bull Fire Opp`, `Raging Bull Water Opp`
- `Move:SHELLSIDEARM`: `Shell Side Arm physical`
- `Move:SYRUPBOMB`: `syrup bomb shiny`
- `OppMove:SYRUPBOMB`: `syrup bomb shiny opp`
- `Move:TERRAINPULSE`: `Terrain Pulse Electric`, `Terrain Pulse Grassy`, `Terrain Pulse Misty`, `Terrain Pulse Psychic`

Places named as placeholders: 27.

| Place | Name | After | Frames | Sheet | Sounds |
|---|---|---|---|---|---|
| 443 | `present heal placeholder` | `Move:PRESENT` | 24 | `PRAS- Present.png` | `PRSFX- Present1.wav`, `PRSFX- Present2.wav` |
| 445 | `present heal placeholder` | `OppMove:PRESENT` | 24 | `PRAS- Present.png` | `PRSFX- Present1.wav`, `PRSFX- Present2.wav` |
| 1108 | `babby bad placeholder` | `OppMove:AURORAVEIL` | 1 | `` | none |
| 1115 | `bouncy bubble placeholder` | `Opp Beak Blast charging` | 1 | `` | none |
| 1119 | `buzzy buzz placeholder` | `Move:BURNUP` | 1 | `` | none |
| 1129 | `floaty fall placeholder` | `Move:FLEURCANNON` | 1 | `` | none |
| 1131 | `freezy frost placeholder` | `Move:FLORALHEALING` | 1 | `` | none |
| 1134 | `glitzy glow placeholder` | `OppMove:GEARUP` | 1 | `` | none |
| 1154 | `pika papow placeholder` | `OppMove:PHOTONGEYSER` | 1 | `` | none |
| 1166 | `sappy seed placeholder` | `Move:REVELATIONDANCE` | 1 | `` | none |
| 1173 | `sizzly slide placeholder` | `Move:SHOREUP` | 1 | `` | none |
| 1181 | `sparkly swirl placeholder` | `Move:SPARKLINGARIA` | 1 | `` | none |
| 1187 | `splishy splash placeholder` | `OppMove:SPIRITSHACKLE` | 1 | `` | none |
| 1200 | `veevee volley placeholder` | `Move:TROPKICK` | 1 | `` | none |
| 1202 | `zippy zap placeholder` | `Move:ZINGZAP` | 1 | `` | none |
| 1207 | `10 mil tbolt placeholder` | `Common:ZPower` | 1 | `` | none |
| 1418 | `blazing torque placeholder` | `Move:BITTERBLADE` | 1 | `` | none |
| 1425 | `combat torque placeholder` | `Move:COLLISIONCOURSE` | 1 | `` | none |
| 1439 | `hard press placeholder` | `Move:GLAIVERUSH` | 1 | `` | none |
| 1445 | `ivy cudgel grass placeholder` | `Move:ICESPINNER` | 1 | `` | none |
| 1446 | `ivy cudgel fire placeholder` | `ivy cudgel grass placeholder` | 1 | `` | none |
| 1447 | `ivy cudgel water placeholder` | `ivy cudgel fire placeholder` | 1 | `` | none |
| 1448 | `ivy cudgel rock placeholder` | `ivy cudgel water placeholder` | 1 | `` | none |
| 1453 | `magical torque placeholder` | `Move:LUMINACRASH` | 1 | `` | none |
| 1462 | `noxious torque placeholder` | `OppMove:MORTALSPIN` | 1 | `` | none |
| 1508 | `tera blast placeholder` | `OppMove:TEMPERFLARE` | 1 | `` | none |
| 1526 | `wicked torque placeholder` | `OppMove:UPPERHAND` | 1 | `` | none |

## What the animations a fight may play do

1384 animations: every move's and its foe's version with their later parts, and the 81 shared ones.

- Length at 20 frames a second: shortest 0.05 s, middle 1.20 s, nine in ten under 2.50 s, longest 4.75 s.
- Cells drawn (frame by frame): 199,405, 76,398 of them the two Pokémon's own sprites.
- Blending: picture added 25,028, picture normal 94,447, picture taken away 3,532, sprite added 48, sprite normal 76,123, sprite taken away 227.
- Focus: screen 12,003, target 34,243, user and target 53,206, user 23,555.
- Priority of pictures: behind everything 22,936, behind its focus 2,864, in front of everything 95,759, in front of its focus 1,448.
- Drawn towards a colour: picture 2,676, sprite 674; toned: picture 9,436, sprite 7,063; turned: picture 16,316, sprite 974; mirrored: picture 3,984, sprite 92.
- Pictures that copy a Pokémon's sprite (pattern −1 or −2 in a cell after the first two): 1,624.
- Most cells in one frame: 58.
- Sheets shifted in hue: `Move:AERIALACE` (170), `Move:ATTRACT` (20), `OppMove:ATTRACT` (20), `Move:BLIZZARD` (20), `Move:BLUEFLARE` (180), `OppMove:BLUEFLARE` (180), `Move:CORROSIVEGAS` (33), `Move:DEFENSECURL` (260), `Move:DIAMONDSTORM` (150), `Move:DRAGONRAGE` (160), `Move:EMBER` (1), `Move:EXPANDINGFORCE` (70), `Move:FIREPLEDGE` (340), `OppMove:FIREPLEDGE` (340), `Move:GRASSWHISTLE` (100), `OppMove:GRASSWHISTLE` (100), `Move:IRONDEFENSE` (341), `Move:LASHOUT` (309), `OppMove:LASHOUT` (309), `Move:MAGICPOWDER` (113), `Move:METEORASSAULT` (215), `Move:OBLIVIONWING` (140), `OppMove:OBLIVIONWING` (140), `Move:OCTOLOCK` (202), `Move:OVERDRIVE` (268), `Move:POLTERGEIST` (180), `Move:PSYSHIELDBASH` (270), `OppMove:PSYSHIELDBASH` (270), `Move:ROAROFTIME` (242), `Move:SHELLSIDEARM` (330), `Move:SING` (275), `OppMove:SING` (275), `Move:SLEEPPOWDER` (220), `Move:STUNSPORE` (135), `Terrain Pulse Electric` (185), `Terrain Pulse Grassy` (226), `Terrain Pulse Misty` (85), `Terrain Pulse Psychic` (40), `Move:TWINEEDLE` (324), `Twineedle hit 2` (324), `OppMove:TWINEEDLE` (324), `OppTwineedle hit 2` (324), `Move:WICKEDBLOW` (310), `Move:ZENHEADBUTT` (270), `OppMove:ZENHEADBUTT` (270), `Common:StatUp` (114), `Common:Shiny` (210), `Common:Octolock` (202).
- Timings: a sound 2,948, a background set 251, a background changed 534, a foreground set 98, a foreground changed 235; sounds with no name (the user's cry): 62.
- Volumes from 25 to 100; pitches from 30 to 250.
- More than 3 flashes within a second, counted as WCAG 2.3.1 counts them (decision 479): none. The most in any animation: 2.


## Files

- Sheets named: 554 (10.4 MiB); missing from the archive: `uwu.png`, `PRAS- Darkness BG.png`, `PRAS- Giga Impact Opp BG.png`, `PRAS- Sketch and Lick.png`, `PRAS- White BG.png`.
- Sounds named: 1206 (33.5 MiB, the smallest file of each name); missing from the archive: `PRSFX- Baton Pass.wav`, `Overheat1.ogg`.
- Sounds named that have more than one file (another extension; which one Essentials plays is to be read in its engine): 8.

### Sheets not named as the projects' own (22 of 554)

Named by Pokémon Reborn (`PRSFX-`, `PRAS-`), the Gen 8 and Gen 9 projects (`GEN8-`, `GEN9-`, `Gen 9 -`, `custom_`) is counted as the projects' own. Decision 466 leaves out what is named as RPG Maker's stock: the list below is for the owner to confirm, no source listing RPG Maker's files having been found.

| File | By its name | Animations naming it |
|---|---|---|
| `!` | another name: to check | 1: `Common:HealthDown` |
| `!.png` | another name: to check | 1: `Move:COPYCAT` |
| `003-Attack01` | RPG Maker XP's stock naming | 1: `Move:VICTORYDANCE` |
| `009-Weapon04` | RPG Maker XP's stock naming | 2: `Move:KOWTOWCLEAVE`, `Move:MIGHTYCLEAVE` |
| `015-Fire01` | RPG Maker XP's stock naming | 1: `Move:BURNINGBULWARK` |
| `016-Ice01` | RPG Maker XP's stock naming | 2: `Common:Hail`, `Common:Snow` |
| `022-Darkness01` | RPG Maker XP's stock naming | 1: `Move:COMEUPPANCE` |
| `Aerial Ace` | another name: to check | 2: `Move:TACHYONCUTTER`, `Tachyon Cutter Hit 2` |
| `Ancient-PowerFilesheet.png` | another name: to check | 1: `Move:ALLYSWITCH` |
| `anim sheet.png` | another name: to check | 1: `Common:LevelUp` |
| `block.png` | another name: to check | 1: `Move:BIND` |
| `EerieSpell_bg.png` | another name: to check | 1: `Move:DIRECLAW` |
| `fire5.png` | another name: to check | 1: `Move:RAGINGFURY` |
| `firepoison` | another name: to check | 1: `Move:ARMORCANNON` |
| `fly copy.png` | another name: to check | 2: `Move:HEATWAVE`, `OppMove:HEATWAVE` |
| `grass2` | another name: to check | 1: `Move:RUINATION` |
| `Happy Hour` | another name: to check | 1: `Move:HAPPYHOUR` |
| `leech-seed` | another name: to check | 1: `Common:Shiny` |
| `mixed.png` | another name: to check | 1: `Move:AGILITY` |
| `Thunderous kick.png` | another name: to check | 1: `Move:THUNDEROUSKICK` |
| `uwu.png` | another name: to check | 1: `Move:FLOWERTRICK` |
| `weather.png` | another name: to check | 4: `Common:Sun`, `Common:Sandstorm`, `Common:Wind`, `Common:HarshSun` |

### Sounds not named as the projects' own (59 of 1206)

Named by Pokémon Reborn (`PRSFX-`, `PRAS-`), the Gen 8 and Gen 9 projects (`GEN8-`, `GEN9-`, `Gen 9 -`, `custom_`) is counted as the projects' own. Decision 466 leaves out what is named as RPG Maker's stock: the list below is for the owner to confirm, no source listing RPG Maker's files having been found.

| File | By its name | Animations naming it |
|---|---|---|
| `Absorb2` | named like RPG Maker VX Ace's or MV's stock | 1: `Move:DRAGONENERGY` |
| `Ace` | another name: to check | 3: `Move:KOWTOWCLEAVE`, `Move:TACHYONCUTTER`, `Tachyon Cutter Hit 2` |
| `Blow1` | named like RPG Maker VX Ace's or MV's stock | 20: `Move:BRANCHPOKE`, `Move:DRAGONDARTS`, `Dragon Darts hit 2`, `Dragon Darts Shiny`, … |
| `Blow3` | named like RPG Maker VX Ace's or MV's stock | 13: `Move:DUALWINGBEAT`, `Dual Wingbeat hit 2`, `OppMove:DUALWINGBEAT`, `Opp Dual Wingbeat hit 2`, … |
| `Blow4` | named like RPG Maker VX Ace's or MV's stock | 14: `Move:DOUBLEIRONBASH`, `Double Iron Bash hit 2`, `Move:GLACIALLANCE`, `OppMove:GLACIALLANCE`, … |
| `Blow5` | named like RPG Maker VX Ace's or MV's stock | 1: `Move:COACHING` |
| `Blow6` | named like RPG Maker VX Ace's or MV's stock | 6: `Move:DRAGONHAMMER`, `Move:SCALESHOT`, `Scale Shot hit 2`, `Scale Shot hit 3`, … |
| `Blow7` | named like RPG Maker VX Ace's or MV's stock | 1: `Move:ARMORCANNON` |
| `Darkness2` | named like RPG Maker VX Ace's or MV's stock | 5: `Move:HYPERSPACEFURY`, `Move:KOWTOWCLEAVE`, `Move:PSYBLADE`, `Move:SPIRITBREAK`, … |
| `Darkness6` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:SKITTERSMACK`, `OppMove:SKITTERSMACK` |
| `Earth1` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:LANDSWRATH`, `Move:PRECIPICEBLADES` |
| `Earth4` | named like RPG Maker VX Ace's or MV's stock | 1: `Move:LANDSWRATH` |
| `Earth5` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:BEHEMOTHBASH`, `Move:PRECIPICEBLADES` |
| `Explosion1` | named like RPG Maker VX Ace's or MV's stock | 4: `Move:ARMORCANNON`, `Move:PYROBALL`, `OppMove:PYROBALL`, `Move:SHELLSIDEARM` |
| `Explosion4` | named like RPG Maker VX Ace's or MV's stock | 1: `Move:METEORBEAM` |
| `Explosion6` | named like RPG Maker VX Ace's or MV's stock | 1: `Move:SPIRITBREAK` |
| `Explosion7` | named like RPG Maker VX Ace's or MV's stock | 1: `Move:SUNSTEELSTRIKE` |
| `Fire1` | named like RPG Maker VX Ace's or MV's stock | 6: `Move:BURNINGBULWARK`, `Move:BURNINGJEALOUSY`, `Move:LASHOUT`, `OppMove:LASHOUT`, … |
| `Fire2` | named like RPG Maker VX Ace's or MV's stock | 12: `Move:BURNINGJEALOUSY`, `Move:COREENFORCER`, `Move:EXPANDINGFORCE`, `Move:INFERNALPARADE`, … |
| `Fire3` | named like RPG Maker VX Ace's or MV's stock | 1: `Move:SUNSTEELSTRIKE` |
| `Fire4` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:TEMPERFLARE`, `OppMove:TEMPERFLARE` |
| `Fire5` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:POLTERGEIST`, `Move:SUNSTEELSTRIKE` |
| `Harden` | another name: to check | 4: `Move:OBSTRUCT`, `OppMove:OBSTRUCT`, `Move:SHELTER`, `Common:Obstruct` |
| `hit` | another name: to check | 1: `Common:ParentalBound` |
| `Ice8` | named like RPG Maker VX Ace's or MV's stock | 4: `Move:BITTERMALICE`, `Move:ICESPINNER`, `Common:Hail`, `Common:Snow` |
| `infatuated` | another name: to check | 1: `Move:HOLDHANDS` |
| `Lucky Chant` | another name: to check | 1: `Move:FILLETAWAY` |
| `metal` | another name: to check | 3: `Move:DOUBLEIRONBASH`, `Double Iron Bash hit 2`, `Move:SNAPTRAP` |
| `normaldamage.wav` | another name: to check | 1: `Common:HealthDown` |
| `Overheat1.ogg` | another name: to check | 2: `Move:BITTERMALICE`, `Move:OVERHEAT` |
| `Poison` | another name: to check | 4: `Move:APPLEACID`, `OppMove:APPLEACID`, `Move:CORROSIVEGAS`, `Move:DIRECLAW` |
| `Refresh` | another name: to check | 1: `Move:JUNGLEHEALING` |
| `RockFall1` | another name: to check | 2: `Move:PYROBALL`, `OppMove:PYROBALL` |
| `Saint3` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:DECORATE`, `Move:FLEURCANNON` |
| `Saint4` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:ESPERWING`, `OppMove:ESPERWING` |
| `Saint6` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:COREENFORCER`, `Move:TAKEHEART` |
| `Saint7` | named like RPG Maker VX Ace's or MV's stock | 6: `Move:BEHEMOTHBLADE`, `OppMove:BEHEMOTHBLADE`, `Move:DECORATE`, `Move:LIGHTOFRUIN`, … |
| `Saint8` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:LANDSWRATH`, `Move:LIGHTOFRUIN` |
| `Saint9` | named like RPG Maker VX Ace's or MV's stock | 9: `Move:DOODLE`, `Move:LUNARBLESSING`, `Move:MOONGEISTBEAM`, `OppMove:MOONGEISTBEAM`, … |
| `Shiny sparkle` | another name: to check | 3: `Move:LUNARBLESSING`, `Move:TIDYUP`, `Common:Shiny` |
| `Slam` | another name: to check | 2: `Move:BODYPRESS`, `OppMove:BODYPRESS` |
| `Slash11` | named like RPG Maker VX Ace's or MV's stock | 1: `Move:DIRECLAW` |
| `Stone Axe 1` | another name: to check | 1: `Move:STONEAXE` |
| `Substitute` | another name: to check | 2: `Move:THUNDERCLAP`, `OppMove:THUNDERCLAP` |
| `Sword1` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:CLANGINGSCALES`, `Move:CLANGOROUSSOUL` |
| `Sword2` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:BEHEMOTHBLADE`, `OppMove:BEHEMOTHBLADE` |
| `Teleport` | another name: to check | 2: `Move:LUMINACRASH`, `Meteor Beam Charging` |
| `Thunder1` | named like RPG Maker VX Ace's or MV's stock | 3: `Move:BOLTBEAK`, `OppMove:BOLTBEAK`, `Move:SUPERCELLSLAM` |
| `Thunder3` | named like RPG Maker VX Ace's or MV's stock | 4: `Move:AURAWHEEL`, `OppMove:AURAWHEEL`, `Move:THUNDERCLAP`, `OppMove:THUNDERCLAP` |
| `Thunder9` | named like RPG Maker VX Ace's or MV's stock | 1: `Move:DOUBLESHOCK` |
| `Twine` | another name: to check | 1: `Move:BARBBARRAGE` |
| `UseItem` | another name: to check | 1: `Common:UseItem` |
| `Vice Grip` | another name: to check | 1: `Move:JAWLOCK` |
| `Water1` | named like RPG Maker VX Ace's or MV's stock | 4: `Move:CHILLINGWATER`, `Move:SURGINGSTRIKES`, `Surging Strikes hit 2`, `Surging Strikes hit 3` |
| `Water2` | named like RPG Maker VX Ace's or MV's stock | 3: `Move:AQUACUTTER`, `Move:FLIPTURN`, `OppMove:FLIPTURN` |
| `Water3` | named like RPG Maker VX Ace's or MV's stock | 3: `Move:AQUASTEP`, `Move:FLIPTURN`, `OppMove:FLIPTURN` |
| `Water5` | named like RPG Maker VX Ace's or MV's stock | 1: `Move:WAVECRASH` |
| `Wind7` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:RAZORWIND`, `Move:TIDYUP` |
| `Wind8` | named like RPG Maker VX Ace's or MV's stock | 2: `Move:NORETREAT`, `Move:RAZORWIND` |

