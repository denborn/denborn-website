---
paths:
  - "src/animations/**/*.{ts,tsx}"
  - "src/ui/{animation-slots,lasting-field,battler}.tsx"
  - "src/features/battle/{round-script,use-step-animation,use-playback,Battle}.{ts,tsx}"
  - "src/pwa/animation-*.ts"
  - "src/pwa/use-animation-keeper.ts"
  - "scripts/assets/*animation*.ts"
  - "scripts/assets/lib/{marshal,essentials-animations,animation-convert,animation-lock,hue,showdown-scene,showdown-stand-ins,fan-project}.ts"
  - "data-sources/animation*.json"
---

# A fight's animations

- **Presentation only** (decisions 438, 440): a fight played with animations and the same fight skipped end the same, sentence for sentence. `roundScript` says what happens; `src/animations/` says which animation answers it and where it is drawn; nothing of a fight's state, order or outcome reads them.
- Named *animations*, never "effects": that word is already the fight's things in effect and a sound volume.
- **An animation is data converted once** on the owner's machine (`scripts/assets/pin-animations.ts`). The app reads no Ruby or RPG Maker format and fetches nothing from another site while it runs. The fan project's archive is untrusted: read with `marshal.ts`, which runs nothing; a class or field the reader does not know stops the pin.
- **A move of Generations 1 to 5 plays Black and White 2's own animation** (decision 483): the games' script and particles from the B2W2 decompilation (`src/animations/bw/`, pinned by `scripts/assets/lib/bw-pin.ts`), the fan project's sound for the move starting where the games start theirs, the games' camera moving the scene. A move the games lack plays the fan project's.
- **Sources and rights** (decisions 466, 475, 478, 480): for the rest, the Gen 9 fan project first, files named as RPG Maker's own left out with a stand-in named in `data-sources/animation-stand-ins.json`. Essentials (CC BY-NC-SA) and the B2W2 decompilation (GPL-3.0) are read for their rules and figures only: no code of theirs is copied. Showdown's table and `fx/` are CC0. Every source is in `CREDITS.md` and on the credits screen.
- **Files** (decision 467): nothing under `public/animations/` is committed. The pin writes the archive and `data-sources/animations.lock.json`; `scripts/assets/sync-animations.ts` puts them in place at build time; the release is published by the owner only (decision 477).
- Off in the Options (Battle Scene) or with reduced motion, no animation plays; reduced motion keeps the sounds; a doll, a weather and a terrain still show, standing still (decisions 468, 476). No whole-screen flash more than three times a second (decision 479).
- A step's length is fixed as it begins: the longer of its animation and its text (decision 470); NEXT and SKIP never wait on an animation.
- **Max Moves** (decisions 559 to 571): a Max Move plays the move its list's `aliases` name (Showdown's table followed by the pin, `scripts/assets/lib/showdown-max-moves.ts`); Showdown's own drawings are taken as written and run on `showdown-scene.ts`. Never draw a Max Move by hand.
- Substitute's doll moves as Black and White move it (`doll.ts`, decisions 471, 472). Hazards, screens and rooms wait on the owner's references (decision 474): show nothing invented.
- Every new animation, stand-in or lasting picture goes on the board (Screens/Animations) before a fight plays it. Tests use made-up animations; none asserts what the fan project or a game holds.
