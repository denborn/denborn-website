# A fight's 2.5D scene — the report

Decisions 484 to 486, increment 1 of `tasks/BATTLE_SCENE_3D_PLAN.md`. Read and measured, nothing in the app changed.

- **Read** on 2026-12-06 in the decompilation fuddlesworth/pokebw2 at commit `0d9be105b563c48dbff260a1e8d2e127f91ae35b`, in a sparse clone of its own (`.cache/scene-packs/pokebw2`, git-ignored). Read, never copied: nothing of its code is in Denborn, nothing of it is committed, and no model of the games is shown here or on the board. Each fact below gives its file and line; paths are the decompilation's.
- **Measured** by `node tmp/battle-scene-3d/measure/measure.ts` and `envelope.ts` (numbers only, in `tmp/battle-scene-3d/measure/world.json` and `envelope.json`), through Denborn's own camera (`src/animations/bw/camera.ts`).
- **Drawn** by the bench in `tmp/battle-scene-3d/bench/` (git-ignored, its own `package.json`), section 9.
- Reading notes, line by line: `tmp/battle-scene-3d/notes.md`.

## 1. In short

1. **The world.** A battle is two ground disks (radius ≈5.5 units, top ≈0.21 high) under the two Pokémon, inside a bowl: a floor at height 0 and a painted wall about 70 units away. The camera never sees past the bowl: there is no gap to the "white space" at any camera the games use in a single battle (section 2).
2. **The Pokémon** are flat pictures at two points of that world. At rest they keep a fixed size (2 DS pixels a pixel near, 1 far), whatever the camera does; while a move's camera is away from rest they take the size their depth gives them, and the two sizes are equal at the camera's rest. Their shadow is their own silhouette, black, at half their opacity, laid on the ground in perspective (section 3).
3. **The camera** has two places of rest, not one: while a command is chosen it sits closer, on the player's Pokémon (the *command zoom*); while a round is told it is at its default. Between moves it stays at rest: status, stats and items do not move it in a single battle (section 4).
4. **The idle camera** runs only while a command is chosen (or while waiting for the other player of a link battle). Nothing a player presses stops it: the choice itself does, by closing the command screen. After 15 seconds, one of six scripts, never the same twice running, chained without a pause; each ends back on the command zoom, not at the default (section 5). This corrects the plan's reading.
5. **Denborn today** already plays the games' camera moves and sprite modes faithfully during a move (`src/animations/bw/vm.ts`), with one gap: preset 13 is the *saved* camera, which the idle scripts need (section 8).
6. **The near Pokémon is drawn larger in the games than in Denborn today**: 2 DS pixels a pixel against 1.5 (section 3).
7. **To draw it**: a renderer of our own beside the particles' weighs 2 kB gzipped against three.js's 156 kB, and draws the scene in 10 calls against 81 (section 9). Real phones: not measured yet.

## 2. The world

| What | Where | Read in |
| --- | --- | --- |
| The player's ground | a model at (0, 0, 5.449), scale 1 (1.2 in doubles, 1.5 in triples) | `src/battle/view/view_stage.c:61-64, 78-86, 180-186` |
| The foe's ground | a model at (0, 0, −12.718) | same |
| The field (the backdrop) | a model at the origin, scale 1, not turned; fixed in the world, not carried by the camera | `src/battle/view/view_field.c:139-145` |
| The player's Pokémon | the point (0.5, 0.4, 7.0) | `src/battle/view/view_multi_cell_sprite.c:209-212` |
| The foe | the point (0.3, 0.4, −10.0) | same |
| Which ground and field | a background type's row of 20, picked by the terrain (`fieldEnv.terrain`); the season picks a variant when the type is seasonal | `res/battle/backgrounds/types.json`, `backgrounds.schema.json`; `src/move_effect/move_effect_battle_view_effect.c:319-335` |
| Drawn each frame, in this order | grounds, field, Pokémon, particles | `move_effect_battle_view_effect.c:417-423` |

Measured from the decompilation's own models (`res/graphics/btlv/<n>/model.glb`, made by Apicula from the games' models; skins applied): single battles use 31 field rows (36 models) and 32 stage rows (48 models), all present.

| Measure | Value |
| --- | --- |
| A ground's radius | 5.33 to 5.94 units, 5.48 for most |
| A ground's top under the Pokémon's point | 0.212 for most (0.10 to 0.33) |
| The Pokémon's point above it | 0.4: about 0.19 above the ground's top (3 pixels of a sprite in depth) |
| The Pokémon in front of their ground's middle | the player 1.55 units, the foe 2.72 units, towards the camera; and 0.5 and 0.3 to the right |
| The field | a floor at height 0 and a wall, radius 69.75 (95.1 for three models), 60 high (54.9 to 72.0), open towards the camera (z from −69.5 to +29.8) |
| The default camera's middle column, top to bottom | the wall to row 37 (≈88 units away), the field's floor from row 38 (the wall's foot ≈85 units away), the foe's ground rows 86 to 101 (≈34), the floor again, the player's ground from row 146 (≈20) |
| What the camera sees, every single-battle camera together (rest, the two presets of a move, the command zoom, 168 points of the six idle paths) | the wall between azimuths −46° and +15° from straight ahead (−64° to +24° for the widest field), and only its lowest 12.3 units; the floor from x −48 to +17, z −69.5 to +12.4 |
| Gaps (nothing drawn) | none, at rest and at every sampled point of the idle paths, for every background type |

So a Denborn scene has to dress: two grounds where the games have theirs; a floor from about z +12 back to the wall; a backdrop wall about 70 units away covering about 90° of azimuth and 12 units of height. Behind the 3D the games clear to black with no opacity (`src/gfl/g3d/g3d_system.c:186`), so a move's 2D backdrop on BG3 shows through only where the 3D draws nothing (section 7).

The owner's "white space" is not a gap: every camera sees the field's wall. It is the look of the fields' painted walls.

## 3. The Pokémon

**Two ways of drawing a picture** (`src/pml/pml_multi_cell_sprite.c`):

- **Flat** (`:356`, `:385-393`, `:505-506`): the Pokémon's point goes through the camera to a pixel of the screen; the picture is drawn there with an orthographic projection, each of its pixels 2 DS pixels for the player's and 1 for the foe's (`src/battle/view/view_multi_cell_sprite.c:2286-2292`: scale 32 and 16, a pixel being scale / 16). Its size does not follow the camera.
- **In depth** (`:398-400`): the picture faces the camera at its point, a pixel being 1/16 unit × 1.0117 for the player's and × 1.1094 for the foe's (`view_multi_cell_sprite.c:196`). Its size follows the camera.
- At the default camera the two give the same size: the player's 2.01 × 2.04 DS pixels a pixel against 2, the foe's 1.00 × 1.01 against 1 (computed through `camera.ts`). Switching does not jump.

**When each is used:**

| When | Mode | Read in |
| --- | --- | --- |
| As a battle begins | flat | `move_effect_battle_view_effect.c:361`; `view_multi_cell_sprite.c:265-267` |
| A move's script moves the camera away from rest (`CameraMove`, or a preset other than 8, 14, 15, 16, 17) | in depth (each script starts in that mode) | `move_effect_battle_view_effect_vm.c:625, 840-846, 1103, 3873-3879` |
| The camera comes back to rest and stops | flat again | `move_effect_battle_view_effect_vm.c:2837-2840` |
| The command zoom and the six idle scripts | flat (they set it first) | `res/battle/animations/effects/command_zoom_single.s`, `idle_camera_1.s` to `_6.s` |

Of the 601 move scripts, 572 move the camera; 2 keep the Pokémon flat.

**Where a picture is held**: by its own origin, which decision 482's work has pinned for every picture the games have (`data-sources/sprite-frames.json`, decision 487).

**Their size against Denborn's today.** The games draw the player's Pokémon at 2 DS pixels a pixel, its foe at 1. Denborn draws the near Pokémon at 1 to 1.5 (decision 482's report, section 2). In the games' scene the near Pokémon is a third larger than today. At rest the player's point is at (62.5, 211.7) on the 256 × 192 screen: below its bottom edge, so the lower part of a large Pokémon from behind is cut by the screen (decision 492).

**Shadows** (decision 489):

- Always drawn through the perspective camera, even under a flat Pokémon (`pml_multi_cell_sprite.c:411-426`).
- The Pokémon's own picture, tilted back by 0xc400 (84.4°, lying nearly flat; `:611`), turned by 0xf800 (−11.25°), moved by (−0.25, 0, −0.375) units (`view_multi_cell_sprite.c:467-474`), or by a species' own numbers for 50 entries (`:227-252`, some with no shadow).
- At its height without the Pokémon's own jump (`pml_multi_cell_sprite.c:413-415`): it stays on the ground.
- At the in-depth size (`view_multi_cell_sprite.c:1525-1529`), at half the Pokémon's opacity (`pml_multi_cell_sprite.c:494-495`), with a palette whose every colour is black (`:150, 211`; `res/graphics/btlv/355.pal`).

## 4. The camera

| What | Value | Read in |
| --- | --- | --- |
| Projection | perspective, half its height 13° (0x399 / 0xf97), aspect 1.35, near 1, far 512 | `src/battle/view/view_camera.c:53`; already `camera.ts` |
| Default | at (6.7, 6.7, 17.3), looking at (0, 2.6, 0) | `view_camera.c:42-43`; already `camera.ts` |
| A move | a step a frame, each coordinate on its own; after `brake` frames the steps are halved once | `view_camera.c:93-112, 180-215`; already `vm.ts` |
| Presets | 0 and 1 the two single cameras; 8 and 17 the default; 9, 10, 21 the attacker's; 11, 12 the defender's (by the move's target kind); 13 the saved camera, the default when none is saved; 14, 15, 16 do not move in a single battle; 20 makes the Pokémon flat | `include/move_effect/move_effect_battle_view_effect_vm.h:139-160`; `move_effect_battle_view_effect_vm.c:822-1081` |
| Saving | `CameraSave` keeps the camera where it is; `camera_reset.s` forgets it | `move_effect_battle_view_effect_vm.c:1183-1189`; `camera_reset.s` |

**The two places of rest:**

| While | Camera | Player's point on screen | Foe's | Read in |
| --- | --- | --- | --- | --- |
| A command is chosen | the command zoom: at (5.7, 5.2, 17.3) looking at (−1, 1.1, 0), reached in 7 frames, then saved | (90.1, 171.0) | (199.3, 77.6) | `src/battle/view/view_input.c:3624-3627`; `move_effect_battle_view_effect.c:902-940`; `command_zoom_single.s` |
| A round is told | the default, reached in 16 frames by `camera_reset.s` when the command screen closes | (62.5, 211.7) | (184.1, 98.3) | `view_input.c:1034`; `move_effect_battle_view_effect.c:1161-1170` |

No enlargement while a command is chosen in a single battle: the command zoom sets every picture to its size (`MultiCellSpriteScale … 0x1000`); the enlargement flag is set only by the wide presets, which a single battle never reaches (`move_effect_battle_view_effect_vm.c:897-901, 1032-1054`).

**Between moves** (a status, a stat, an item, a hold, a doll, a level): the effect scripts call preset 15, which does nothing in a single battle, then 17, the default. The camera stays at rest. 82 effect scripts touch the camera (`tmp/battle-scene-3d/effect-camera-commands.txt`); those that do move it in a single battle are the faint, the send-outs and recalls, the trainers' scenes, a wild Pokémon's appearance, Focus Punch's focus, Healing Wish, Lunar Dance (to the attacker), and the Pledges' sea of fire and swamp.

## 5. Waiting: the idle camera

Read in `src/move_effect/move_effect_battle_view_effect.c` (`UpdateIdleEffect` `:1398-1444`, `SetIdleEffectMode` `:1150-1159`, `StopIdleEffect` `:1161-1170`, `RestartIdleEffect` `:1172-1177`) and its callers.

| Rule | Read in |
| --- | --- |
| The modes are off, on, command and message wait (`BATTLE_VIEW_IDLE_EFFECT_*`). **Nothing sets "on"**, the only mode a key or a touch would stop. | `include/move_effect/move_effect_battle_view_effect.h:209-216`; no other use |
| The command screen opening sets "command" and restarts the wait, and plays the command zoom | `view_input.c:1068, 3624-3627` |
| A link battle's wait for the other player sets "message wait" | `view_core.c:1597-1600` |
| After 900 frames (15 s) of either, a script plays; 300 frames only in downloaded tournaments | `move_effect_battle_view_effect.c:367-371`; `src/system/battle/battle_setup.c:105-118`; `include/pml/pml_pokemon_regulation.h:78-80` |
| One of `idle_camera_1.s` to `_6.s` at random, never the last; the last pick starts at 0, so a battle's first is never `idle_camera_1` | `move_effect_battle_view_effect.c:296, 1434-1440` |
| When it ends the next starts at once, with no new wait | `:1422-1442` |
| Only its first variant plays (the script is started without a parameter) | `move_effect_battle_view_effect.c:431`; `move_effect_battle_view_effect_vm.c:655-660` |
| A key or a touch never stops it in practice (both used modes are excluded) | `:1407-1413` |
| It stops when the command screen closes (the choice made, Run, a cancel) or the message wait ends: `camera_reset.s` plays (default camera in 16 frames, sizes back, gauges shown) | `view_input.c:1034`; `view_lower_screen.c:615, 921, 1334, 1385`; `view_core.c:692, 1606-1609` |
| The game's Battle Scene option does not stop it (nothing reads it there) | `:1398-1444` |
| The two message-wait scripts play instead only with the tournaments' flag | `:1426-1432` |

**The six scripts** (each first sets the Pokémon flat; frames are the moves' own, without the waits between):

| Script | Moves | Frames | Then |
| --- | --- | --- | --- |
| `idle_camera_1.s` | 3 | 620 | back to the saved camera (the command zoom), 50 frames |
| `idle_camera_2.s` | 2 | 490 | same |
| `idle_camera_3.s` | 2 | 500 | same |
| `idle_camera_4.s` | 2 | 165 (+100 waiting) | same |
| `idle_camera_5.s` | 3 | 260 | same |
| `idle_camera_6.s` | 5 | 520 (+ waits) | same, 100 frames |

`idle_interrupt.s` (back to the saved camera in 16 frames) is never played in practice, since nothing sets the mode it answers.

## 6. The light of the hour

- When a background type is lit (`light` in `types.json`), the battle takes one light, pointing straight down, coloured as the overworld's first light at that hour (`move_effect_battle_view_effect.c:336-347`).
- That colour is the zone's light table, or the area's (by season), or the weather's when it is not sunny (`src/system/zone/zone_field_light_status.c:56-86`).
- It changes in steps at each period's end, not gradually (`:110-124`); the periods start, in spring, at 5, 10, 17 and 20 o'clock and midnight (`src/system/game/game_rtc.c:11-16`).
- Whether the grounds' materials take that light cannot be read from these files: Apicula writes every material as unlit whatever the game's says (scurest/apicula `src/convert/gltf/mod.rs:894, 1012` at `3d4e91e`). The models carry normals, which the DS uses only to light: **probable, not read**.

## 7. What hides what

- One depth buffer (Z), translucent polygons in the order they are sent (`view_core.c:205` → `GFL_G3DSystemSetSwapBufferParams(1, 0)`; `GX_SORTMODE_MANUAL`, `GX_BUFFERMODE_Z`, `lib/nitro/include/nitro/gx.h:361-367`).
- A picture's cells are drawn one step deeper each (`pml_multi_cell_sprite.c:572-583`); an opaque Pokémon has polygon ID 0, a translucent one its cell's (`:497-503`).
- Anti-aliasing on, edge marking and fog off (`view_core.c:206-209`): the stages' edge colours (`view_stage.c:193`) do nothing.
- A move's 2D backdrop (`LoadBg`) is BG3 at priority 1, the 3D layer BG0 at priority 1: the 3D is in front, the backdrop shows only where a script has hidden the grounds or the field (`move_effect_battle_view_effect_vm.c:1955`; `view_core.c:136, 210`; `move_effect_battle_view_effect.c:837-855`).
- A move hides both HP gauges as it starts, but for Transform, Mirror Move and Nature Power (`move_effect_battle_view_effect_vm.c:637-641`).

## 8. Denborn's code against the games

| What | Denborn | The games | Gap |
| --- | --- | --- | --- |
| Camera, presets, steps, brake, sprite modes during a move | `src/animations/bw/vm.ts:840-880` | section 4 | none found, but preset 13 |
| Preset 13 | read as 8 (`vm.ts:841`) | the saved camera | right during a move (`camera_reset.s` has cleared it); wrong for the idle scripts, which return to the command zoom |
| The doll | its own copy of the camera and points (`src/animations/doll.ts:80-97`) | one sprite of the scene | a second rule, to end (decision 494) |
| The near Pokémon's size | 1 to 1.5 DS pixels a pixel | 2 | a third larger in the games |
| Shadows | none in a fight (`kit.css:4832`) | section 3 | to draw |
| The camera while waiting | `SHOTS`, `ROAM` (`src/ui/scene-camera.ts:221-244`), invented | section 5 | to replace |

## 9. Ways to draw, measured

**The bench** (`tmp/battle-scene-3d/bench/`, git-ignored; three.js 0.187.0 of 2026-10-30 and Vite 8.3.5, installed apart from the app with `--ignore-workspace`). One test scene, not a proposal of a look: Kenney's Nature Kit (CC0, its licence read on 2026-12-06: "CC0 License", kenney.nl/assets/nature-kit; "all game assets on the asset pages are public domain licensed (CC0)", kenney.nl/support; `License.txt` in the archive, SHA-256 `fa7974a0…4c9d`) laid where section 2 puts the games' grounds and field: 2 grounds, 22 trees, 9 rocks, 12 plants, a floor and a sky wall, 6,714 triangles. Charizard from behind and Pikachu in front, each held by its origin (`data-sources/sprite-frames.json` as of 2026-12-06 17:54, SHA-256 `76c0c661…52ff`, decision 482's work, unfinished), flat or in depth as the games switch them, each with the games' shadow. Flamethrower played by Denborn's own player of the games' scripts (`src/animations/bw/vm.ts`), its camera moving the 3D camera, its particles drawn in the same depth buffer. Or, waiting: the command zoom for 900 frames, then `idle_camera_1.s`'s moves stepped as `view_camera.c` steps them.

**The ways:**

- **(a) three.js**: `WebGLRenderer`, the models read by `GLTFLoader` while the page runs, Lambert materials.
- **(b) A renderer of our own**: one WebGL2 context (WebGL1 where there is none), two small programs, the scene converted once on this machine (`bench/convert.ts`) into one buffer drawn in one call.
- Both draw the Pokémon, shadows and particles the same way, as quads through the same matrices (`bench/src/world.ts`, which uses `camera.ts`): either quads in the 3D canvas (their frames decoded by the browser's `ImageDecoder`, else by a small decoder of the bench's), or the Pokémon as DOM pictures placed by the same projection over the canvas.
- Each at the DS's 256 × 192 enlarged without smoothing, and at the device's pixels.

**Weight** (built for production, gzipped):

| | Code | Scene data |
| --- | --- | --- |
| (b) our own | 4.9 kB, **2.1 kB gzipped** | 1.03 MB, 170 kB gzipped (each placement's copy of its model; a converter keeping each model once would weigh about what the models weigh) |
| (a) three.js | 622 kB, **153 kB gzipped** | the 18 models read at run time: 198 kB, 68 kB gzipped |
| Common to both (the bench's page, Denborn's script player, zod) | 149 kB, 46 kB gzipped | |

The app's service worker keeps every `**/*.js` when it is installed (`vite.config.ts:43`): a three.js chunk stays out of the first page load but is downloaded by every device at install, 153 kB more.

**Frames on this Mac** (Apple M5 GPU through ANGLE Metal, headless Chromium 156, a phone's page: 412 CSS pixels at 2.625; the CPU slowed 1×, 4× and 6×, **the GPU not slowed**: a CPU-only stand-in, not a phone). Every run held 60 frames a second (median and 95th centile 16.7 ms, no frame over 20 ms):

| Way | Draw calls a frame | JavaScript a frame, 95th centile (1× / 4× / 6×) | First frame, ms (1× / 4× / 6×) |
| --- | --- | --- | --- |
| (b) own, quads, 256 × 192 | 5 | 0.2 / 0.6 / 0.7 | 120 / 173 / 234 |
| (a) three.js, quads, 256 × 192 | 89 | 0.7 / 2.0 / 2.0 | 137 / 274 / 366 |
| (b) own, quads, device pixels (1019 × 764) | 5 | 0.1 / 0.7 / 0.7 | 106 / 177 / 234 |
| (a) three.js, quads, device pixels | 89 | 0.5 / 2.1 / 2.1 | 152 / 257 / 341 |
| (b) own, DOM pictures | 3 | 0.1 / 0.7 / 0.7 | 88 / 240 / 186 |
| (a) three.js, DOM pictures | 87 | 0.5 / 1.6 / 1.7 | 128 / 245 / 308 |

- Decoding the two Pokémon's frames: `ImageDecoder` 4.6 / 17.7 / 25.7 ms; the bench's own decoder 14.3 / 37.4 / 52.2 ms.
- Waiting, 2 minutes (the command zoom, then the idle camera, again): 60 frames a second for both. Drawing only when something changed skipped 42% of frames: the Pokémon's own animations change the rest.
- **The baseline**, today's flat scene and bands (the board's Screens/Animations, Flamethrower from the near side again and again; a development build of Storybook, so slower than the app): median 16.7 ms, but gaps up to 83, 33 and 67 ms and 1, 2 and 14 frames over 20 ms at 1×, 4× and 6×.
- No context was lost. What the Mac cannot tell: the phone's GPU filling the pixels (device pixels are 16 times 256 × 192), its heat over minutes, iOS Safari.

**On the owner's phones**: not measured yet. The bench is served on this Mac's network at `http://192.168.1.33:4319/` while this session runs: open it on each phone on the same Wi-Fi, run the nine lines, then screenshot the results table. It is not a secure address, so the page will report `ImageDecoder` absent even where the browser has it (that interface is offered on secure pages only) and use its own decoder.

**What each way costs beyond the numbers:**

- **(b) our own**: about 300 lines of our own to keep; a converter run when models are pinned, as the animations' is (`.claude/rules/frontend/16-battle-animations.md`), which must read whatever the chosen CC0 models use. Kenney's 329 models use only plain glTF (flat colours, no textures, no compression, unlit, 32-bit indices); textured or compressed models would need more of it. One context for the scene and the particles, which already have their own WebGL code (`src/ui/bw-scene.tsx`).
- **(a) three.js**: a library that reads any glTF; 153 kB gzipped more on every device; its own context beside the particles' unless they are moved into it; its colour management turned off to match the DS's colours.
- **Pokémon as quads**: one depth buffer for ground, Pokémon, shadows and particles, as the games; one grid of pixels at 256 × 192. The Battler's tint, blink, faint and doll, the shadow and MissingNo. become drawing code; the Pokémon's names stay as text for screen readers; `box()` (where the fan project's animations are placed) becomes the projection.
- **Pokémon as DOM pictures**: keeps the Battler as it is, but nothing can be drawn in front of a Pokémon but other DOM layers (a flame hitting the foe is behind it in the bench), and two pixel grids that do not meet.

## 10. Asked the owner

Asked with this report on 2026-12-06; the answers are decisions 499 to 508 in `DECISIONS.md`.

| Question | Answer | Decision |
| --- | --- | --- |
| When a fight waits | as the games: the command zoom while a choice is open, the idle camera after 15 s, ended by the choice; a link battle's wait once locked; the default camera while a round is told; the game master's choosing counts | 499 |
| Battle Scene off and the idle camera | still moves; less motion keeps it still | 500 |
| The near Pokémon's size | the games' 2 DS pixels a pixel | 501 |
| Lines longer than one | one a side | 502 |
| CC0 sources | Kenney, Quaternius's CC0 packs, Poly Haven and ambientCG | 503 |
| How many scenes | three to start | 504 |
| Trick Room | inverts the world (485 over 474 for it) | 505 |
| The light of the hour | the games' light; the veil leaves fights | 506 |
| The look | 256 × 192 enlarged | 507 |
| Shadows | the games' rule for every Pokémon | 508 |

**Still open**: the renderer (ours, recommended, or three.js) and the Pokémon as quads in the 3D (recommended) or as DOM pictures, once the bench has run on the owner's phones; which three places, and what a backdrop with no scene shows meanwhile; which inversion Trick Room is (on the board).

## 11. Corrections to the plan

- `types.json`'s 20 slots are picked by the terrain; the time of day only enters through the light (section 6). The plan said the slots were "by time of day or season".
- `.nsbca` files are joint animations, not the camera's.
- "A key or a touch stops it": the games' code would, but nothing sets the mode it applies to. The idle camera ends with the command screen.
- "While a command is chosen … a key does not stop it": right, and it is the only time it plays (with a link battle's wait).
- "The player's at about twice while a command is chosen" (decision 482's note): in a single battle the player's Pokémon is at 2 DS pixels a pixel all the time, flat; the command zoom does not enlarge it.

## 12. After the bench (2026-12-06)

**Effects against the Pokémon** (decision 510, the games' rule). Read: a flat Pokémon is drawn through an orthographic projection at its point's clip depth, undivided (`pml_multi_cell_sprite.c:385-390, 505`); an ortho particle the same way (`move_effect_battle_view_effect_vm.c:4141-4155`); every other particle through the battle's camera (`src/gfl/g3d/g3d_particle.c:337-368`), with no special depth flag (`lib/spl/src/spl_manager.c:44`, `spl_draw.c:106`); all into one depth buffer. So a Pokémon at rest hides every particle drawn in perspective; while the camera moves round it, it is a billboard nearer or farther than each particle. Measured on Flamethrower through Denborn's own player (`tmp/battle-scene-3d/measure/particles-vs-pokemon.ts`): 0 to 3 of its 11 to 27 particles are ever farther than the target while the camera is on it. The bench draws both rules (`?fx=games`, `?fx=front`); pictures `tmp/battle-scene-3d/bench/results/shot-26-…` and `shot-90-…`.

**The look** (decision 509). Kenney's low-poly models, recoloured and lit by a Poly Haven sky, soft shadows, ambientCG ground, ambient occlusion and bloom (`bench/src/aaa-scene.ts`), were judged too low-poly and not retro. The scene becomes pixel art standing in the games' world. Measures kept from that attempt: Kenney writes sRGB colours where glTF wants linear ones (its leaves `0.161, 0.788, 0.671`), one cause of the "off colors"; Poly Haven exposes every sky to look right alone (the night's mean 0.66 against noon's 0.71, `measure/hdr-stats.py`), so hours must be brought back into order by hand; merging the props by material took a frame from 367 draw calls to 71; Poly Haven's models are photographic and far too heavy for a phone (trees of 0.3 to 17 million polygons).

## 13. The MegaKit scene on the bench (2026-12-06, decisions 513 to 515)

Built on the bench only; nothing in the app changed. Everything about its look is a proposal for the board.

**Where it is.**
- Renderer: `tmp/battle-scene-3d/bench/src/megakit-scene.ts` on three.js 0.187.
- Shaders: `bench/src/megakit-shaders.ts`.
- The three layouts: `bench/megakit-layout.ts`.
- Pokémon, shadows and particles over the world: `bench/src/overlay.ts`, the same rules as before (508, 510).
- The kit, prepared by `bench/prep-megakit.ts` into `tmp/battle-scene-3d/models/megakit-small/`: 68 models, 148,947 triangles, textures shrunk from 39.0 MB to 5.1 MB (512 pixels a side at most).
- Opened by `?r=mega&scene=forest|autumn|desert&weather=…`, with `&mode=session` for the waiting camera and `&still` for less motion. Weathers: `clear`, `rain`, `heavy-rain`, `hail`, `snow`, `sandstorm`, `sun`, `fog`, `winds`.
- On the owner's phones: `http://192.168.1.33:4319/` while the bench is served.

**What the kit holds, read from its files.**
- The leaves of the trees and bushes are white masks: the scene gives each tree its colour. The kit's coloured leaves (`_C`) are only for the paid version's look.
- The grass takes its colour from four columns of `Grass.png` (yellow, green, orange, light green); a clump's colour is a shift of its texture coordinates.
- The vertex colours are a baked shade, darkest at a trunk's foot and a blade's root.
- Sparse leaves lose their alpha in the smaller mipmaps, so far trees went bare. Fixed by raising alpha a quarter per mip level.

**One fact of the camera shapes every scene.** The games' camera looks down 12.5°, and its screen's top is only 0.5° above the horizon (view_camera.c's default and the command zoom). At 80 units off, the screen's top is 6 units up. So:
- at rest, the sky never shows;
- a tree shows its leaves only if it is under about 6 units tall;
- the far trees are a tree line sized by height (5 to 8.5 units);
- the few big trees stand near the sides and show their trunks, as the previews' foreground trees do.

**The look as built.**
- Light: a sun behind the field and to the right, 38° up, so that leaves are lit through and shadows come forward. Soft wrapped light in gentle bands, a rim, leaves lit through from behind, a sky-and-ground ambient, soft shadows.
- Air: haze in the horizon's colour, a light bloom, light shafts between the trees, a colour grade.
- Sky: painted, with clouds; it shows only when a move's camera lifts.
- Floor: painted by Denborn's shader. Grass in two greens with dry patches, cracked dirt round each ground and along a path, sand with ripples in the desert. Low mounds under the grounds, at the games' height under the Pokémon (0.109), and hills far off.
- Wind: grass and leaves sway a little. A few thin white lines pass now and then, sometimes curling once.

**The weathers (decision 514).** Each is a particle layer, a light and a grade:
- rain and heavy rain: streaks, grey light, darker wet ground;
- hail: pellets that strike the floor and bounce once;
- snow: drifting flakes, cold light, white on what faces up;
- sandstorm: blowing grains, a thick yellow haze, many wind lines;
- harsh sun: brighter, warmer, stronger shafts;
- fog: a thick haze;
- strong winds: bending, many wind lines, leaves flying.

The particles are drawn after the Pokémon, so rain also falls in front of them. That is a proposal: how the games place a weather against the Pokémon is not read yet.

With less motion nothing sways, no line passes, and a weather's particles stand still.

**Pictures**, in `tmp/battle-scene-3d/bench/results/`:
- `mega-final-scenes.png`: the three scenes at rest, harsh sun, sandstorm, strong winds, Flamethrower's stream (26) and hit (90);
- `mega-weathers-2.png`: every weather in the forest;
- each picture alone as `shot-<frame>-r_mega_….png`.

**Measured** in Chromium on this Mac (Apple M5), at 256 × 192, Flamethrower for 10 s, the CPU at full speed and slowed 4×. The GPU is not slowed: these are not a phone's numbers. Source: `results/local-mega.json`, from `node tmp/battle-scene-3d/bench/run-local.ts mega`.

| Run | Frame p95 | Frames over 20 ms | Draw CPU p95 | Scene triangles | Drawn with shadows | Draw calls | Ready (1× / 4×) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| forest | 16.7 ms | 0 | 1.7 ms | 274,855 | 416,991 | 46 | 255 / 464 ms |
| autumn | 16.8 ms | 0 | 1.8 ms | 276,728 | 403,619 | 45 | 140 / 444 ms |
| desert | 16.7 ms | 0 | 1.4 ms | 267,291 | 364,248 | 35 | 120 / 421 ms |
| forest, heavy rain | 16.7 ms | 0 | 1.8 ms | 274,855 | 428,975 | 46 | 139 / 464 ms |
| desert, sandstorm | 16.8 ms | 0 | 1.4 ms | 267,291 | 374,232 | 35 | 115 / 413 ms |
| forest, less motion | 16.7 ms | 0 | 1.6 ms | 274,855 | 416,991 | 46 | 140 / 466 ms |

**Weight.**
- Code: three.js 153 kB gzipped (section 9), plus the scene's own code at 15.5 kB gzipped.
- Each scene's models and textures, as prepared (meshes not yet compressed):
  - forest: 29 models, 4.8 MB of meshes (2.1 MB gzipped) and 3.1 MB of textures;
  - autumn: 21 models, 4.0 MB (1.7 MB) and 2.7 MB;
  - desert: 21 models, 2.4 MB (0.9 MB) and 1.5 MB.
- Quantising the meshes would cut them further; not tried.

**Still open, for the owner.**
- The look of each scene and each weather, on the board and on a real phone. No phone has run it yet.
- How the kit reaches devices. itch.io's download is a click, so the build cannot fetch it: a release archive the owner publishes, as for sprites and animations, or the shrunk files committed.
- What shows fog in a fight. Gen 9 has no fog weather (decision 514).
- Whether a weather falls in front of the Pokémon, as here.
- The light by the hour: only noon so far (decision 506).
- Trick Room's inversion (decision 505).
- The renderer: three.js is what the MegaKit's lighting needs. Our own renderer cannot reasonably draw textured, lit, swaying models. To confirm with the phones' numbers.

## 14. On the board (2026-12-06, decisions 516 and 517)

The bench's scene is now the app's own code, shown on the Storybook board only; fights do not use it yet.

**Where it is.**
- `src/scene3d/`: the three places (`layout.ts`), the weathers (`moods.ts`), the kit's materials (`surfaces.ts`), loading and placing the models (`kit.ts`), the shaders, the projection, a GIF decoder for the Pokémon's frames, and the renderer. three.js is loaded with the renderer, never with the app.
- `src/ui/scene-25d.tsx`: the scene as a React component.
- The story *Components/Fight 2.5D*: today's flat scene above, the 2.5D one below, with the place, the weather and the camera (command zoom, default, Flamethrower again and again) as controls.
- The kit: `node scripts/assets/pin-scenes.ts` reads the owner's zip, checks its CC0 licence, and writes the 95 files the three places use (11.3 MiB, textures at 512 pixels a side at most) to `public/scenes/megakit/` (git-ignored), with `data-sources/scenes.lock.json`. Pinning twice gives the same lock.
- The service worker leaves the kit out of the install and keeps it in a cache of its own the first time a place is shown. The install's precache is unchanged (142 entries, 16,864 KiB).

**The owner's two rulings, built.**
- The battle circles (516): each ground is a clear disk at the games' radius (5.48), levelled earth inside a dark rim, its edge one pixel wide at any distance. Haze is held to at most 0.3 on it and snow to a quarter, so it shows in fog, snow, heavy rain and sandstorm. Nothing stands on a circle: a placed thing is moved out until it clears it, a scattered one is left out (a test checks every place).
- The desert's stones (517): the stones stay along the path and are cut where they would enter a circle.

**Tests** (`src/scene3d/*.test.ts`, 20): nothing on a circle in any place; a place laid out the same every time; no grass on the dirt; the GIF decoder's colours, delays, transparency and disposal; the frame showing at a time; the scene's matrices putting a world point exactly where `camera.ts` does; a Pokémon at rest at the games' 2 and 1 DS pixels a pixel, held by its point; the flat layer in front of everything in perspective but what nearly touches the camera.

**The idle camera (decision 499), on the board the same day.** `src/scene3d/idle.ts`: the fight rests 900 frames, then one of the six idle scripts plays, picked at random, never the one before, the first never first; each ends on the saved camera (the command zoom while a command is chosen, the default once the choice is made: `camera_reset` clears the saved camera) and the next follows at once. Each script's camera moves, waits and holds are its own figures, read from `idle_camera_1.s` to `_6.s` (first variant). The camera steps as the script machine steps a move: that code moved out of `vm.ts` into `src/animations/bw/camera-move.ts`, unchanged (the 42 animation tests pass). With less motion the camera keeps to its rest (500). The story's `shot` is `choosing`, `locked`, `round` or `Flamethrower`; `idleNow` skips the 15 seconds, for the board only. 11 more tests: the 900-frame rest, the pick, every script ending exactly on either saved camera, the next following at once, a hold standing still.

`vm.ts:841` still reads preset 13 as the default camera. That is right for moves, and the idle scripts no longer go through the script machine, so it stays as it is.

**Trick Room's three inversions (decision 505), on the board for the owner to pick.** The story's `trickRoom`: `upside-down` turns the world half a turn about the default camera's line of sight, round a point between the two Pokémon (the ground and both circles overhead, the sky below); `mirror` flips it left to right through the same point; `negative` turns its colours to their negative after the tone mapping. The Pokémon, their shadows and a move's particles stay where the games put them. Each turns over in one second as Trick Room begins and back as it ends, at once with less motion: Denborn's own figure, on the board. Pictures: `tmp/battle-scene-3d/bench/results/board-trick.png`.

**Not yet:** the light of the hour (506): to ask first, as decision 506 was ruled before the MegaKit's sun; the scene in fights.

## 15. The switch (2026-12-07, decisions 518 to 524)

Every fight is drawn in the 2.5D scene; the flat scene is gone.

**What a fight's top screen is now.** `src/ui/fight-scene.tsx` draws everything in one canvas through the games' camera:
- the two Pokémon, with every effect the Battler had: sliding in and out, the downed and gone poses, the lunge and the blink (`src/scene3d/battler-motion.ts`, the kit's own timings), a move's animation moving, turning, toning and tinting them, Substitute's doll, MissingNo.;
- the fan project's pictures in Essentials' order of depth around the two Pokémon, added or taken away, toned and tinted, and its planes; placed by where the scene draws the two Pokémon (the hook asks the scene, not the DOM);
- Black and White's own animations: their camera, their Pokémon (moved, grown, turned about the feet, faded), their particles hidden by the DS's one depth buffer (510), their background with its scroll and wave, the stage's fade;
- the terrain's picture rising from below; the weather in the world (the engine's, else the encounter's); Trick Room's negative (518); the light of the hour (522).
The plates, the Ability band and the message band stay as they were, over it.

**The camera by the fight's state** (499): choosing, the command zoom; locked, the default; the idle camera after 15 seconds of either; a round, the default and each move's script.

**The game master's weather** (521, 524): the encounter's scene keeps a weather; the editor lists the three places and the weathers, those that change the fight marked with an asterisk; the engine starts under it and brings it back when a move's ends, kept by a saved fight (`src/game-rules/encounter-weather.ts`, `src/battle/engine/mod.ts`, 4 engine tests).

**Removed:** the Battler, the fan and BW animation layers, the lasting field, the scene camera (`SHOTS`, `ROAM`), the scene map, the flat world and its spots, the hour's veil in fights, the backdrops' art, and the board stories of all of it; the board's fight, animation, sprite and placement stories draw the 2.5D scene.

**Measures.** The scene's code is a chunk of its own (683 kB, 174 kB gzipped), loaded when a fight is first shown and kept then, as the kit's files are; the install's precache is unchanged (144 entries, 16,868.58 KiB against 16,864.49). In the browser tests' software renderer, the lighter scene keeps the page at 60 frames a second.
