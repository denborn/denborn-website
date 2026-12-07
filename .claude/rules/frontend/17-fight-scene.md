# A fight's 2.5D scene

- **One world, one camera** (decisions 484 to 486, 519): a fight's top screen is `src/ui/fight-scene.tsx`. Pokémon, shadows, the fan project's and Black and White's animations, the weather and Trick Room are drawn in it through the games' camera; nothing of a fight is drawn as DOM over it but the plates, the Ability band and the message band.
- **Presentation only**: the scene draws what the fight says (`Battle.tsx` → `FightScene`); it decides nothing. A camera move, timing or place is one of the games' scripts or rules (`src/scene3d/idle.ts`, `projection.ts`, the decompilation read for its figures, never copied).
- **The battle circles stay clear** in every place, weather and camera (decisions 516, 517): nothing stands on them (`offCircles`, its test); path stones are cut at their edge.
- **The kit** (Quaternius's MegaKit, CC0) is never committed: `scripts/assets/pin-scenes.ts` on the owner's machine, the release `scenes-1`, `scripts/assets/sync-scenes.ts` at build. The scene's code and the kit are cached when first shown, never part of the install.
- **Weather** (decisions 514, 521, 524): the engine's while it holds, else the encounter's; fog and hail only show; the game master's list marks with `*` those that change the fight.
- A device drawing without a graphics chip gets the lighter scene; test on real phones before judging the look.
- **One canvas a scene**: a canvas has one WebGL context, and a scene let go gives it back (`forceContextLoss`). React starts effects twice in development, so `FightScene` makes a fresh canvas for each scene it starts, named (`aria-label`) as it is made; never hand one canvas to two scenes.
