# A fight's 2.5D scene and its camera — plan

**Status:** on the board, **not in fights**. The owner asked for it on 2026-12-06 (decisions 484 to 486 in [`DECISIONS.md`](../DECISIONS.md)). Increment 1 done on 2026-12-06: the report `data-sources/reports/battle-scene-3d.md`; section 4's questions settled as decisions 499 to 508. The look became Quaternius's Stylized Nature MegaKit (decisions 509 to 517). Increment 2 (one scene on the board) done on 2026-12-06: `src/scene3d/`, `src/ui/scene-25d.tsx`, the story *Components/Fight 2.5D*, the kit pinned by `scripts/assets/pin-scenes.ts` (report section 14). The idle camera and Trick Room's three inversions on the board the same day (`src/scene3d/idle.ts`, `renderer.ts`'s `invert`). Open: which inversion Trick Room is (on the board); how the light of the hour meets the MegaKit's sun; the look on the owner's phones, how the kit reaches devices, how the Battler's tint, blink, faint and doll carry over when fights switch, what shows fog, whether a weather falls in front of the Pokémon, what a backdrop with no scene shows, which inversion Trick Room is.
**Comes after:** a fight's animations (decision 483, committed as `0328ebb` and `8f85c40`), which already play Black and White 2's move scripts and their camera on today's flat scene. This plan gives them a real 3D world to move in.
**Shares the fight with:** decision 482's work on where a Pokémon stands, being built by another session. Decision 486: in a fight the Pokémon are placed by this scene; decision 482 keeps everywhere else. Check `git status` and that work's state first, and edit no file it is changing without telling the owner.
**Figures:** read on 2026-12-06. Read again before relying on one.

Nothing here is a ruling but what cites a decision. What is marked **to ask** is the owner's to decide: ask, do not pick.

## 1. What the owner decided

| What | Decided |
|---|---|
| The scene | 2.5D, as Black and White 2's: a 3D field, the Pokémon flat pictures in it, a real camera (484). |
| The camera | Black and White 2's own: at rest, while waiting (the idle camera), and during every move (484). |
| Placement in a fight | By that scene and its camera, which "might fix positionning too" (484, 486). |
| The field | Denborn's own 3D, made of CC0 models found online, "better done terrains" than Black and White 2's, which the owner finds "flat disks and a white space which are quite ugly" (485). |
| The world | Can change: "trick room for example could be a real inversion of the world ect..." (485). |
| Showdown's paintings | Leave fights; stay on the title's plain and in the den (485). |
| How a picture is held | By the games' own origin of it; a picture the games lack, by the fan pack's frame and offsets (487, 495). Every picture's point is written into the data when the artwork is pinned (decision 482's work: `data-sources/sprite-frames.json`, read by the app from a generated file beside the pack). |
| No feet; shadows | No Pokémon stands by its feet (488); a shadow is the Pokémon's own picture, flattened (489). |
| The near Pokémon across | Where Black and White and Essentials put it, x 64 on their screens, not the middle of a painted base (491). |
| Too large for the screen | Cut by the screen's edge, never pushed down (492). |
| A move's animation | Moves and grows with the camera as the Pokémon do, at the size it was made, centred on the middle of the Pokémon's frame (493; settles 481). |
| Substitute's doll | Held as a Pokémon is, its whole picture, by numbers from a source (the games' own doll, else the pack's `SUBSTITUTE_DOLL_METRICS` 87 and 60); the trim made for the feet goes (494). |

## 2. How Black 2 and White 2 do it

All read in the decompilation `fuddlesworth/pokebw2` at commit `0d9be105`. Two sparse clones are on this machine (`.cache/sprite-packs/pokebw2`, `.cache/effects-packs/pokebw2`); widen one to the files below. Nothing of its code is taken (decision 483): it is read, and written anew.

### The world

- A battle is a 3D scene of two models: a **field**, the backdrop round the battle (`src/battle/view/view_field.c`), and a **stage**, the ground the Pokémon stand on, their bases in it (`view_stage.c`). Tables: `res/battle/backgrounds/types.json` (21 background types, each picking a field and a stage among 20 slots by the terrain, the season picking a variant; the time of day enters only through the light: corrected 2026-12-06, `data-sources/reports/battle-scene-3d.md` section 6), `fields.json` (47), `stages.json` (35). Models: `res/graphics/btlv/<number>/model.glb` with their textures (92 field models, 51 stage models; one stage is about 30 KB), and texture and joint animations beside them (`.nsbta`, `.nsbca`; corrected 2026-12-06: no camera animation).
- The Pokémon are flat pictures put at points of that world: in a single battle the player's at `(0.5, 0.4, 7.0)` and the foe's at `(0.3, 0.4, −10.0)` in world units (`DEFAULT_POSITION_SINGLE`, `view_multi_cell_sprite.c`; already in `src/animations/bw/camera.ts` as `SINGLE_POSITIONS`). A sprite's pixel is a 16th of a world unit. Whether a picture is drawn at a size that follows its depth, or flat at one size, is a mode the scripts switch (`MultiCellSpriteCameraMode`; `BattleViewMultiCellSprite_SetFlatAll` as a fight begins): **read exactly which, when** (`view_multi_cell_sprite.c`, `pml_multi_cell_sprite.c`).
- Where each picture is held at its point is the games' own origin of each sprite, found for decision 482 from the games' sprite data (memory note "denborn-sprite-placement"; `scripts/assets/lib/bw-sprites.ts`): use those numbers.

### The camera

- A perspective camera that stands at a point and looks at another (`view_camera.c`). As a fight begins: from `(6.7, 6.7, 17.3)` at `(0, 2.6, 0)`; 13° above and below its middle; already in `camera.ts` (`DEFAULT_CAMERA`, `onScreen`).
- Moves are written in the scripts: `CameraMove` (to a position and a target, over frames, with an ease) and `CameraMovePreset` (to one of the presets of `src/move_effect/move_effect_battle_view_effect_vm.c`'s camera tables). The animations' player already runs them (`src/animations/bw/vm.ts`). Today they move Denborn's two flat layers (`src/animations/bw/scene-map.ts`); here they move the real camera.
- Sizes while a command is chosen: the scripts scale the pictures (`MultiCellSpriteScale`, 0x1000 being one); the memory note of decision 482 read the player's at about twice while a command is chosen. **Read 2026-12-06**: in a single battle the player's is at 2 DS pixels a pixel all the time, flat; the command zoom does not enlarge it (report, sections 3 and 4).

### The idle camera

From `src/move_effect/move_effect_battle_view_effect.c` (`BattleViewEffect_UpdateIdleEffect`, `BattleViewEffect_SetIdleEffectMode`, `BattleViewEffect_StopIdleEffect`):

- An idle mode is set when the battle waits: off, while a command is chosen, while a message waits, and others (read every mode and who sets it).
- After **900 frames** of waiting (15 seconds at 60 frames a second; **300** in battle types with `BATTLE_SETUP_FLAG_SHORT_IDLE_WAIT`), one of **six scripts** plays, picked at random and never the one before: `res/battle/animations/effects/idle_camera_1.s` to `idle_camera_6.s`. When it ends, the next is picked, and so on.
- A key or a touch stops it and plays `idle_interrupt.s` (the camera back to preset 13 over 16 frames, the pictures back to their size), then waits 900 frames again. **While a command is chosen and while a message waits, a key does not stop it.** **Corrected 2026-12-06**: nothing sets the mode a key stops; the idle camera runs only while a command is chosen (and in a link battle's wait), and ends when the command screen closes (report, section 5).
- Each script first undoes the command screen's scaling if it is on (`EFFECT_VM_VAR_MULTI_CELL_SPRITE_SCALED`), then makes two to four slow `CameraMove`s (40 to 500 frames each), and ends with `CameraMovePreset 1, 13, 50, 0, 40`. `idle_message_wait_1.s` and `_2.s` are played instead while a message waits, in battle types with `BATTLE_SETUP_FLAG_MESSAGE_IDLE_EFFECTS`; `camera_reset.s`, `camera_shift_*.s` and `recall_camera_*.s` are the other camera scripts: read where each is played.

## 3. What Denborn does today

- The scene (`SceneWorld`, `SceneSpot`, `Battler` in `src/ui/battle-scene.tsx`, `battler.tsx`) is one of Showdown's fifteen flat backdrops (`src/data/battle-backdrops.ts`, chosen per encounter, lit by its hour: decisions 246, 268, 275), with two layers: the backdrop with the far Pokémon, and the near Pokémon.
- The camera (`src/ui/scene-camera.ts`) is three numbers moving those layers. Its moves are Denborn's own (decision 279, section 2.2 of `DECISIONS.md`): `SHOTS` and `ROAM`, at rest 2.5 seconds then slow invented moves while a choice is awaited, closing in on the Pokémon a step is about while a round is told.
- During a move, Black and White 2's camera is laid on the two layers (`src/animations/bw/scene-map.ts`, `src/ui/bw-scene.tsx`), the flat backdrop kept covering the screen.
- The animations' particles are drawn with WebGL (`src/animations/bw/particle-draw.ts`), their places projected through Black and White 2's camera (`camera.ts`).

## 4. To ask first

1. **The scenes.** How many, which places (a reading: one for each of today's fifteen backdrops, so that encounters keep their choice), and their look. Bring two or three candidate scenes on the board before making the others.
2. **The models.** Which CC0 sources. Read on 2026-12-06: Kenney ("all game assets on the asset pages are public domain licensed (CC0)"), Poly Haven ("Our assets are all licensed as CC0"), ambientCG ("Creative Commons CC0 1.0 Universal"). Quaternius's packs are CC0 or its own licence, which forbids redistributing the assets: CC0 only, unless the owner says otherwise.
3. **The look of a 3D scene with Black and White's pixel sprites.** A reading to put on the board: the scene drawn at the DS's 256 by 192 and enlarged without smoothing, so that models and sprites share one grid of pixels, with low-detail models and textures drawn without smoothing, as the DS draws its own; against a finer drawing.
4. **Trick Room's "real inversion of the world"**: upside down, mirrored, colours turned round, or another; and what else changes the world (the other rooms, Gravity, the weathers and terrains of decisions 473 and 474).
5. **The shadows** under the Pokémon (decision 254; the fan pack's `ShadowSprite` numbers; Black and White 2's own).
6. **When a Denborn fight counts as waiting**, for the idle camera: while the player chooses; once the player has locked and others have not; while the game master chooses; while a round's sentences wait for NEXT.
7. **The lighting by the encounter's hour** (decisions 246, 275) in 3D.
8. **Lines longer than one**: the scene shows one Pokémon a side, as today (decision 271), unless the owner says otherwise.

## 5. Design

Mine to propose; recorded in `DECISIONS.md` section 3 with what each was chosen over once built.

- **One world, one camera, one projection.** Every scene is built in Black and White 2's world units, its two bases at `SINGLE_POSITIONS`, its ground and horizon where the games' own stages and fields have theirs (measure their models; they are the layout's reference, never shown). The Pokémon, the particles, the doll and the scene are all drawn through the same camera, so that nothing is placed by a separate rule.
- **The camera's every move is a script's.** At rest: the games' default. Waiting: the idle rule of section 2. During a move: its script. While a round is told outside a move: what the games do between moves (**read it**; Denborn's `SHOTS` close-ups go unless the games do the same). `SHOTS`, `ROAM` and the two-layer mapping are taken out once the new camera plays everything they did.
- **A scene is data**: a small file naming its models with their places in world units, its lights by hour, its sky, what a room or a weather may change. Models are fetched by the build at pinned checksums, as sprites are, or committed if the owner allows: CC0 files are not Pokémon artwork. Credited in `CREDITS.md` even where no credit is required.
- **The renderer.** The particles already use WebGL. Measure two ways before choosing, and record the numbers: a renderer of our own for glTF beside the particles' (one context for the scene and the particles), or a library such as three.js. The fight's code is loaded only when a fight opens; nothing of it enters the first download. Phones: measure frames on a slow one.
- **What may change the world** (a room, gravity, a weather, a terrain) is told by the fight's view, as weather and terrain already are, and drawn by the scene: never decided by it.
- **Less motion**: the camera stays at rest (decision 279), and no world turns.

## 6. On the board before it is wired

Storybook, at a phone's width and at 320 pixels; the owner looks, on a real phone too.

1. Two or three candidate scenes, each with a Pokémon on each base, at each hour.
2. Today's flat scene beside the new one, same two Pokémon, same moment.
3. The idle camera playing its six scripts, and stopped by a press.
4. Five moves with their camera (a hit on the foe, one on oneself, a beam, a move on the whole field, a charging move), from each side.
5. Trick Room's inversion, and whatever else is ruled to change the world.
6. Black 2 and White 2's own scene beside ours, same camera and Pokémon, for comparison (measured from their models, never shipped).

## 7. Work, in increments that each end with `pnpm verify` green

1. **Read and report**: section 2's gaps (sprite modes, sizes, every idle mode, the camera between moves), the games' stage and field layout in world units, the renderer's two measures. No change to the app.
2. **Ask**: section 4, with the report and the candidate scenes.
3. **The 3D scene**, behind the existing scene, on the board only: one scene, the two Pokémon at their points, the default camera, particles and doll drawn in it.
4. **The camera**: the scripts' moves on the real camera; the idle rule; between moves.
5. **The scenes**: the rest, as ruled, with lighting by hour.
6. **What changes the world**, as ruled.
7. **Switch fights over**; take out Showdown's backdrops from fights, `SHOTS`, `ROAM`, `scene-map.ts`'s layer mapping, and what nothing reads any more.
8. **Measures and documents**: frames on a slow phone, the fight chunk's weight, what a device keeps offline; `DECISIONS.md`, `DESIGN.md` (the battle view), `CREDITS.md`, the rule files, the memory notes that describe the flat scene.

## 8. Verification

- `pnpm verify` after each increment, the browser tests with nothing else running.
- Tests on what is ours: the projection against points computed by hand from the games' numbers; the idle rule (its wait, its pick never repeating, what stops it and what does not) with a pretend clock; a scene file read and refused when wrong. No test asserts a fact of the games.
- The placement report of decision 482 run on the fight: every Pokémon where Black and White 2's world and camera put it.
- A fight played with the camera and the same fight with less motion end the same, sentence for sentence.
- By eye on a real iPhone and a real Android phone: a whole fight, the idle camera, Trick Room.
- Nothing is committed unless the owner asks; files are staged by name.

## 9. The switch (decisions 518 to 522, 2026-12-06)

The owner: "we are doing the switch now, next git push should give the whole 2.5D combat system, replacing even olderstorybooks and suchs top screen ect...". In order, each ending with `pnpm verify`:

1. **The kit's release** (520): `scripts/assets/pin-scenes.ts` writes the archive, `scripts/assets/sync-scenes.ts` fetches it at build. Release `scenes-1` published 2026-12-06. Done.
2. **The fight's top screen becomes the 2.5D scene** (519): the scene draws the Pokémon (the Battler's every effect redrawn as quads: tint, blink, faint, entry and exit, the downed pose, ghost, MissingNo., Substitute's doll, scale, shadow), Black and White 2's animations (particles, their background, the stage's fade) and the fan project's animations (their sheets' cels as quads on the flat layer), through one camera and depth (510). The plates, the message band and the strip stay as they are, over it.
3. **The camera by the fight's state** (499): choosing a command, the command zoom and the idle camera; locked, the default and the idle camera; a round, the default and each move's script.
4. **The weather** (514, 521): the engine's weather shown in the 3D world (rain, heavy rain, sun, harsh sun, sandstorm, snow, strong winds); the game master's encounter weather, fog and hail only shown, the rest started in the engine and lasting the whole fight unless replaced (the games' rule for a weather a battle starts under: to confirm); the game master's list marks with an asterisk each weather that changes the fight. Showdown's still weather picture leaves fights.
5. **Trick Room** (518): the world's colours negative while it lasts.
6. **The light of the hour** (522): the sun's colour and strength and the sky's step with the encounter's hour, by the games' periods, their colours the games' (`res/lighting/`, `zone_field_light_status.c:56-124`). Which of the games' tables each place takes is a reading to confirm (DECISIONS.md 2.2).
7. **Removals**: the flat backdrops in fights, `SHOTS`, `ROAM`, `scene-map.ts`'s two-layer mapping, the hour's veil in fights, the board's stories of the old top screen, whatever nothing reads; the e2e tests follow the new screen.
8. **Docs and commit**: DECISIONS.md, the report, CREDITS.md, rule files, memory; one commit, files staged by name; the owner pushes.
