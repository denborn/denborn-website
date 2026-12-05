# A fight's effects — plan

**Status:** built (2026-12-05) but for hazards, screens and rooms, which wait on the owner's references (decision 474); not shipped until the owner publishes the release `animations-1` (decision 477) and hears it on real phones. The owner asked for it on 2026-12-04 (decisions 437 to 439 in [`DECISIONS.md`](../DECISIONS.md)); section 4's questions were settled on 2026-12-05 as decisions 465 to 481, where this note and a decision differ, the decision wins. What was built and measured: `DECISIONS.md` section 3 ("A fight's animations") and section 5 ("A fight's animations, built"). The new code is named after *animations* (`src/animations/`), "effects" being already the fight's word for what is in effect.
**Assumes:** sound is built ([`SOUND_PLAN.md`](SOUND_PLAN.md), decision 440). If it is not, stop and say so.
**Figures:** measured on 2026-12-04 against the 831 moves of the game data. Measure again before relying on one.

Nothing here is a ruling but what cites a decision. What is marked **to ask** is the owner's to decide: ask, do not pick.

## 1. What the owner decided

"now i need a new prompt, which is the battle vfx and effects like having the pokémon hop back on clone and leave the dummy pokémon there, having all the real sfxs of black and white or fanmades for non existing moves ect... to create animations during combat you see what i mean ? it also should cover terrrain modification / weathers ect... ect..." (decision 437)

| What | Decided |
|---|---|
| A move | Plays its animation on the scene, with its sound. |
| Where animations and sounds come from | The fan "Gen 9 Move Animation Project", whole; Showdown's animation for the eight moves it lacks (438). |
| Substitute | The Pokémon hops back and the doll is left in its place. |
| Weather and terrain | Seen on the scene, not only named. |
| "ect... ect..." | Read as the rest of what a fight shows: statuses, stat changes, hazards, screens. **To confirm.** |
| Other sounds of a fight | Cries; hits, falls and stat changes; battle music (439, built with sound). |
| Skipping | Animations can be skipped (440). |

## 2. The sources

### The fan project (decision 438)

- "Gen 9 Move Animation Project" for Pokémon Essentials, by KRLW890 and Nut0066 with contributors, on the Gen 8 project led by StCooler, itself on Pokémon Reborn's animations. Page: `https://eeveeexpo.com/resources/1480`. Version of 2024-08-09, last touched in January 2025.
- The archive as measured is kept in `.cache/effects-packs/gen9-move-animation-project-2024-08-09/` (git-ignored): 53,537,466 bytes, SHA-256 `931691c2e0b4b7817aa891aaa6653febdd7c7d0870dc657dad331f16752af24b`. An archive from elsewhere is untrusted: unpack it in a folder of its own and run nothing from it.

| In it | Count | Weight |
|---|---|---|
| `Data/PkmnAnimations.rxdata`, every animation | 1,281 names | 14.8 MB |
| `Graphics/Animations/`, sheets of pictures | 682 | 22.4 MB |
| `Audio/SE/Anim/`, sounds (WAV, OGG, MP3) | 1,479 | 40.3 MB |

- **Names** are `Move:<NAME>` (881), `OppMove:<NAME>` (319, the same move when the foe uses it) and `Common:<Name>` (81).
- **Of the 831 moves, 823 have an animation**, 306 of them a second one for the foe. Lacking: Blazing Torque, Combat Torque, Magical Torque, Noxious Torque, Wicked Torque, Hard Press, Ivy Cudgel, Tera Blast.
- **The 81 shared animations** include: Burn, Poison, Toxic, Paralysis, Sleep, Frozen, Confusion, Attract; StatUp, StatDown, HealthUp, HealthDown; Rain, HeavyRain, Sun, HarshSun, Sandstorm, Hail, Snow, StrongWinds; ElectricTerrain, GrassyTerrain, MistyTerrain, PsychicTerrain; Protect and the other shields; LeechSeed, Wrap, Bind and the other holds; UseItem, EatBerry, Illusion, Shiny, LevelUp. There is **no Substitute, no hazard, no screen, no Trick Room** among them.
- **The sounds**: 1,271 are named `PRSFX- <Move><number>`, Pokémon Reborn's set. Which games they were recorded from was not established: they are **not known to be Black and White's own**. Among the others, names such as `Blow1`, `Fire1`, `Slash` and `Wind` look like RPG Maker's stock sounds: **check whose they are before one ships**.
- **The data file was not read.** It is in Ruby's Marshal format. Its names were read as plain text; a script to read its structure was not allowed to run that day. How an animation is made (frames, the pictures of each frame with their place, size, turn and blending, the moments a sound plays or the screen flashes, who it is centred on) is in Pokémon Essentials' own source, the animation editor's `PBAnimation` and `PBAnimTiming`. Read the file with a reader that runs nothing from it, and stop on anything it does not know.
- **Rights.** The page states no terms. Its credits: "Thanks to the Reborn team for letting people use their resources."; "Gen 8 Animation Project led by StCooler, with additional contributions by DarrylBD99, WolfPP, ardicoozer, riddlemeree, Drake Baku"; "Thanks to BellBlitzKing for his Pokemon Sound Effects Pack: Gen 1 to Gen 7 - All Attacks SFX."; "Gen 9 Animation Project led by KRLW890 and Nut0066, with additional contributions by Toxillian, QuahogTheCreator, Lcorp, and Shashu-Greninja". BellBlitzKing says of the games' sounds he collected: "still owned by Nintendo and copyrighted". All of them go in `CREDITS.md`; whether to write to them is the owner's.

### Showdown, for what the fan project lacks

- Its table of move animations, `battle-animations-moves.ts` in `smogon/pokemon-showdown-client`, is marked "@license CC0-1.0"; the engine beside it, `battle-animations.ts`, "@license MIT". It has 826 of the 831 moves, the eight above among them, and is silent.
- It also draws what the fan project has not: hazards, screens, the rooms. And it serves a Gen 5 Substitute doll, front and back (`sprites/substitutes/gen5`, `gen5-back`), and pictures of five weathers, four terrains, three rooms and Gravity (`fx/weather-*`).

### Not a source

- The games' own Black and White animations are not published as pictures anywhere that was found: they are inside the game, as scripts and particle files.
- Black and White's own move sounds exist in BellBlitzKing's collection (4,500 sounds for Generations 1 to 7, 723 MB). The owner chose the fan project's sounds instead (438).

## 3. What a fight shows today

- A round is told step by step (decisions 91, 155): `roundScript()` in `src/features/battle/round-script.ts` reads the engine's log into steps, and `usePlayback()` in `use-playback.ts` plays them at the text's speed. A step has a sentence, who is on the scene, what changes for a Pokémon, and two motions: the one acting lunges, the one hit recoils.
- The log's own notes of an animation (`-anim`) are passed over, and nothing of a step says which move it is for the scene.
- The scene is `SceneWorld`, `SceneSpot` and `Battler` (`src/ui/battle-scene.tsx`, `battler.tsx`): one Pokémon of each line at a time, the near one seen from behind, each on its painted base.
- Weather, terrain and what holds over the field are told by the fight's view (`src/battle/contract.ts`) and written as words on the plan (`FieldPlan`, `FieldEffects` in `src/ui/field.tsx`). Substitute is a sentence.
- A fight's effects are presentation: the game master's device decides everything, and no animation may change, delay or reorder what the fight is.

## 4. To ask first

1. **Two places, any line.** The fan project's animations are made for two fixed places, the user's and the target's. Denborn shows one Pokémon of each line, and a move may aim at an ally, at several Pokémon, or at one that is not on the scene. What is shown in each case.
2. **How long a round may last.** A move's animation takes time on top of its sentence. How it sits with the three text speeds, and what the skip of decision 440 leaves.
3. **Substitute**, step by step, on the board: making it, acting from behind it, the doll hit, the doll breaking. The doll is Showdown's Gen 5 one unless the owner says otherwise.
4. **Weather and terrain on the scene**: what stays on screen while it lasts, for each of the eight weathers and four terrains, and what plays when it comes and goes.
5. **What the fan project has not**: hazards, screens, the rooms, the eight moves. Showdown's drawings, Denborn's own, or words as today.
6. **Reduced motion**: nothing moves there today. Whether a move's sound still plays.
7. **The sounds' rights**, with the stock sounds found among them.
8. **Where the build fetches what was converted**, and what a device keeps offline. A reading, by decisions 385 and 417: a release of the repository; a device keeps ahead what its own characters' moves need.

## 5. Design

Mine to make, to be recorded in `DECISIONS.md` section 3 with what each was chosen over once built.

- **An effect is told by the round's script, never by the fight.** A step says what is to be played (this move by this Pokémon on that one, this status taking hold, this weather coming); the scene plays it. Nothing goes back.
- **An animation is data, converted once.** When the artwork is pinned, the fan project's file becomes plain data the app reads, its sheets and sounds become files named by a lock with their source, checksum and credit. The app never reads Ruby's format, and fetches nothing from another site while it runs.
- **One player draws any animation** over the scene's two Pokémon, from that data: it knows nothing of a particular move. The foe's own version is used when the far side acts and one exists.
- **Its sounds go through the sound module**, as effects, at the moment the animation names.
- **What stands in** for a move the project lacks is the same kind of data, made from Showdown's table.
- **What lasts** (a weather, a terrain, a doll, a hazard) is drawn from the fight's view, so that a fight met in its course shows it too; what happens (it comes, it goes, it hits) is a step.
- **Weight.** 63 MB before conversion. Nothing of it is in the first download. Measure what one move needs and what a character's six need.

## 6. On the board before it is wired

Shown in Storybook, at a phone's width and at 320 pixels; the owner looks, and listens on a phone.

1. Five moves of different kinds played on the scene from each side: a contact move, a beam, a move on oneself, a move on the whole field, a move that hits several times.
2. Substitute, its four moments.
3. Each weather and each terrain: coming, lasting, going.
4. A status taking hold, a stat going up and down, a Pokémon healed.
5. A hazard, a screen, a room.
6. A round with animations at each text speed, and skipped.
7. The same with reduced motion.

## 7. Work, in increments that each end with `pnpm verify` green

1. **Ask first**: section 4. Record each answer as a decision.
2. **Read the fan project's file** into plain data, with a test on a small made-up file; report what it holds against section 2, and what was not understood.
3. **The player**, on made-up animations: places, frames, blending, flashes, sounds asked of the sound module. Then real ones on the board.
4. **The script tells effects**: a move, its target, a miss, several hits; nothing else of a round changes.
5. **Moves in a fight**, with the skip and the text speeds; the eight stand-ins.
6. **What takes hold and what changes**: statuses, stats, healing, items.
7. **Weather and terrain** on the scene.
8. **Substitute**; then hazards, screens and rooms as ruled.
9. **Files**: the lock, the conversion, where the build fetches them, what a device keeps, the credits.
10. **Measures and documents**: a round's length with and without animations, the weight a device keeps, frames on a slow phone; `DECISIONS.md`, `DESIGN.md`, `CREDITS.md`, the rule files.

## 8. Verification

- `pnpm verify` after each increment, the browser tests with nothing else running.
- Tests on made-up data for what is ours: the reader, the player's places and timing, which effect a step tells, what a device keeps. No test asserts a fact of the games or of the fan project's contents.
- A fight played with effects and the same fight skipped end in the same state, sentence for sentence.
- A kept fight resumed shows its weather, terrain and doll.
- By eye and ear on a real iPhone and a real Android phone: a whole fight, offline, with a long line on each side.
- Nothing is committed unless the owner asks; files are staged by name; no artwork and no sound is committed.
