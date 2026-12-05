---
paths:
  - "src/sound/**/*.{ts,tsx}"
  - "src/ui/**/*.{ts,tsx}"
  - "scripts/assets/*sound*.ts"
  - "scripts/assets/lib/{sound-lock,sound-tracks,loop-finder,ffmpeg}.ts"
  - "data-sources/sound*.json"
---
# Sound

- **Sound is presentation** (decision 440): nothing of the game waits on it or depends on it, and whatever a sound says is also shown. Nothing plays before the first tap or key.
- **One module owns it** (`src/sound/`): a screen says what happened (`sound.cue`) or where the player is (`useMusicPlace`); the table (`table.ts`) says which sound answers. A screen never names a file.
- A key is heard from one listener over the page: mark a key that goes back `data-sound="back"`, one that moves through choices `data-sound="cursor"`, one that plays its own `data-sound="none"`.
- **Sources are the owner's** (decisions 445 to 460), one kind at a time, with their weight and rights; each is credited in `CREDITS.md` and on the credits screen. A new source is asked before it is used.
- No sound is committed, and none is fetched from another site while the app runs. `scripts/assets/pin-sounds.ts` (this machine, ffmpeg) makes the lock and the release's archive; `scripts/assets/sync-sounds.ts` (the build) fetches them. Every loop is heard on the board before it ships.
- A fight's animation plays its sounds as ids (`{ cue: 'animation' }`), which the module resolves through the animations' list, never a path: heard at the effects volume, and only if already decoded, never late (`.claude/rules/frontend/16-battle-animations.md`).
- Tests check what was asked of the audio (a fake `AudioOut`), never what a game's file holds.
