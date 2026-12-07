# More 3D scenes, a fight's loading screen, and its entry — plan

**Status:** planned, **not built**. The owner asked for it on 2026-12-07 (decisions 525 to 527 in [`DECISIONS.md`](../DECISIONS.md)).
**Builds on:** the 2.5D scene, in every fight since `4507b41` and `e7235f0` ([`BATTLE_SCENE_3D_PLAN.md`](BATTLE_SCENE_3D_PLAN.md), decisions 484 to 524; rule file `.claude/rules/frontend/17-fight-scene.md`).
**Figures:** read on 2026-12-07. Read again before relying on one.

Nothing here is a ruling but what cites a decision. What is marked **to ask** is the owner's to decide: ask, do not pick. Three parts, independent: build and verify each on its own. Part C is a bug: do it first.

## Part A — more scenes (decision 525)

### What the owner said

"new prompt to add more scenes (new version only had 3)"; "we only using quaternious assets and polyhaven, the goal is to create as much scenes as needed at least as many as before when we where using 2D, and we should be smart, switching colors and lighting and shit to create different maps and environnements and vibes".

- **How many**: as many as needed, at least the fifteen places of the flat backdrops (decision 268): forest, earthy cave, desert, deep sea, damp cave, city, beach, beach shore, meadow, ice cave, mountain, volcano cave, thunder plains, route, river. Built today: forest, autumn meadow, desert (decision 515). **To ask**: the list, and whether the autumn meadow is the meadow.
- **From what**: Quaternius and Poly Haven only. This narrows decision 503 (Kenney and ambientCG leave).
- **How**: the same models made into different places by their colours, their light, their weather and what is round them, as `src/scene3d/moods.ts` already does for weathers.

### What there is

- A scene today: `SceneName` and `SCENES` in `src/scene3d/layout.ts` (where every model stands, the path, the clearing, the ground's height), its colours and light in `moods.ts` and `light.ts`, its models in `kit.ts`, its ground in `surfaces.ts`; the kit fetched by `scripts/assets/pin-scenes.ts` into `public/scenes/megakit/` and pinned in `data-sources/scenes.lock.json`, shipped in the release `scenes-1` (decision 520).
- An encounter names its place (`background` in `src/shared/schema/encounter.ts`); `placeOf()` sends any name it does not know to the forest (decision 523).
- What the owner ruled on the look: the Stylized Nature MegaKit lit as its previews, at 256 by 192 (decisions 507, 513); the battle circles always clearly drawn and nothing standing on them (516, 517); every weather in the world, wind lines, grass swaying (514); the games' light by hour (506, 522); Trick Room turns the world's colours to their negative (518). Every pixel-art candidate and Kenney's low-poly were refused (509 to 512): **pick no look by your own judgement; bring candidates and let the owner choose.**

### Quaternius's packs, read on 2026-12-07

From each pack's own page; CC0 shown on each: Stylized Nature MegaKit (116 models in all, a free Standard portion, glTF), Ultimate Stylized Nature (63, glTF), Stylized Tree (45), Textured Fantasy Nature (11), Ultimate Nature (150, untextured), Simple Nature (13), Downtown City MegaKit (315, glTF, a free Standard portion), Medieval Village MegaKit (304, glTF, a free Standard portion), Ultimate Modular Ruins (90, textured), Modular Dungeons (48, untextured), Ultimate Buildings (76, palettes by atlas). **None** of the about 110 packs is a cave, beach, ocean, ice, volcano or mountain pack: those places are made by recolouring, relighting and recombining, with Poly Haven's skies, textures and models where Quaternius has nothing (sand, snow, rock walls, water).

- **Licence of each pack**: the page shows CC0, but the site's own licence (QAL v1.0) forbids passing the assets on as assets, and the kit ships in a public release. Use a pack only if **its download's own licence file** says CC0 (the MegaKit's `License_Standard.txt` does); otherwise ask.
- **Poly Haven**: "Our assets are all licensed as CC0" (polyhaven.com/license, read 2026-12-06). Its look is realistic: whether it may sit beside Quaternius's stylized models is to see on the board.

### To ask

1. The places and how many, from the fifteen and beyond.
2. Each place's look, from two or three candidates on the board. Start with the places Quaternius has least for (deep sea, a cave, ice, volcano, city) so that what cannot be done well is known early.
3. Deep sea: a fight under water, or on a shore by deep water.
4. Old encounters: back to their own place now that places carry the old backdrops' names, or the forest still (decision 523 says the forest).
5. How the game master picks among many places in the encounter editor (today a short list).

### Design

- **A place is data**: a file naming its models with their places in world units, its colours, its light by hour, its sky, its ground and its weathers' moods. The renderer knows no place by name. Places that share models share them on the device.
- **Variety by data, not by more models**: a palette swap, a light, a sky, a fog, a ground texture and a different arrangement make a different place. Measure what each new place adds to a device's download.
- **The rules every place keeps**: decisions 506, 507, 510, 514, 516, 517, 518, 522. A test checks that nothing stands on a circle in any place.
- **The world units and the camera are Black 2 and White 2's**: every place is laid out round the two grounds where they are today (`GROUNDS`, `CIRCLE_RADIUS`), and seen through every camera the games use (the default, the command zoom, the six idle cameras, the moves'): a place shows no gap or edge from any of them.

## Part B — a fight's loading screen (decision 526)

"combat should now have a loading screen after the transtiion if the 3D and 2D models arn't loaded yet".

- **When**: the fight's entry has played (decision 362) and the scene's models and textures, or the pictures of the two Pokémon shown, are not here yet. Read: the moves' animations and sounds never hold a fight up (decision 483's builders), and a picture that cannot come is MissingNo. (decision 181). **To ask**: how long it waits offline before showing the fight with what it has; what it shows (a look on the board; Black and White have no such screen).
- **What is "here"**: the renderer's code (`import('../scene3d/renderer')` in `src/ui/fight-scene.tsx`), the place's models and textures, the two battle pictures. Today they arrive as they come and the scene draws what it has.
- **Make the wait short**: fetch the fight's code and the encounter's place ahead, when a session is joined or hosted and when the game master prepares an encounter, as the sprites of what a device plays are kept ahead (decision 385). Measure the wait on a phone, first visit and later visits, before and after.
- **Moves and sounds go on underneath**: nothing of the fight's state waits on the loading screen; a round told while it shows is told when it goes.

## Part C — the fight's entry, first (decision 527)

"sometimes it does play the transition out of den screen (or wherever the player is) but sometimes it opens a weird black screen with green pluses before doing the transition, also the transition procs even in the combat which make no snese ,the transition should be when entering combat, nowhere else, like when i change music it replays the transition."

### What was read in the code on 2026-12-07

- The entry plays when the screens come to a fight from what was no fight: `DualScreen`'s `fight` prop (`src/ui/DualScreen.tsx`) and the rule in `src/ui/screen-motion.ts` (around line 124).
- **The game master's music** opens `MusicScreen` (`src/features/session/MusicScreen.tsx`) on the host page with `?music=fight` (`src/app/pages-campaigns.tsx`, around line 250). It draws `<DualScreen>` without `fight`, even for the fight's music: going to it leaves the fight, coming back enters one, and the entry plays again.
- **The black screen with green plus marks** is the app's general loading screen (`src/features/home/LoadingScreen.tsx`: the menu's black with plus marks), the `Suspense` fallback of `src/app/App.tsx`. It shows while a page waits for something it needs; the entry then plays from it. What a fight waits for there is **to find**: reproduce it (a first visit, a cleared cache, a slow network, the game master's and a player's side).

### To do

1. Reproduce both faults in a browser test before fixing them: the entry replayed on coming back from the music; the loading screen before the entry.
2. List every page that can be opened during a fight, on the game master's side and a player's (music, the session's screen, a sheet, the team, the Options, anything from INFO or TOOLS), and make each say it is the fight's.
3. Make what the fight waits for come before the entry, or after it on the fight's own loading screen (part B): never the general loading screen between where the player was and the entry.
4. Tests that hold it: the entry plays once as a fight starts, from the den, from the session's hub, from any screen; never on coming back from a page opened during the fight, nor between a fight's own screens (decision 376); and the general loading screen never shows between a fight's start and its entry.

## On the board before it ships

Storybook, at a phone's width and at 320 pixels; the owner looks, on a real phone too.

1. Each candidate place at noon, at night, in rain and in sun, with a Pokémon on each ground, through the default camera and an idle one.
2. The loading screen, and the fight coming up from it.
3. The entry from the den and from the hub, and coming back from the music without it.

## Work, in increments that each end with `pnpm verify` green

1. **Part C**: reproduce, fix, tests. Show the owner.
2. **Part B**: what is waited for, fetching ahead, the loading screen after the board.
3. **Part A, ask**: the places, with what Quaternius and Poly Haven offer for each.
4. **Part A, places as data**: the three of today moved to the new form, nothing changed in how they look (compare pictures before and after).
5. **Part A, candidates**: the hardest places first, on the board; then the rest, a few at a time, each ruled.
6. **Encounters**: the editor's choice of place; old encounters as ruled.
7. **Measures and documents**: each place's weight, what a device keeps, the wait measured on a phone; `DECISIONS.md`, `DESIGN.md`, `CREDITS.md` (each pack and asset), `.claude/rules/frontend/17-fight-scene.md`.

## Verification

- `pnpm verify` after each increment, the browser tests with nothing else running.
- Tests on what is ours: a place's file read and refused when wrong; nothing on a circle in any place; the entry's rule; what a fight waits for.
- By eye on a real iPhone and a real Android phone: a first visit to a fight, offline afterwards, the entry from three screens, the music changed twice during a fight.
- Nothing is committed unless the owner asks; files are staged by name. No model or texture is committed: they ship in the release, pinned by checksum.
