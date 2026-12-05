# Sound — plan

**Status:** built and switched on (decision 463, 2026-12-04); the moves' own sounds come with `tasks/BATTLE_EFFECTS_PLAN.md`. The owner asked for it on 2026-12-04 (decision 440 in [`DECISIONS.md`](../DECISIONS.md), which replaces decision 22, "Sound: None in V0"; decision 439 for a fight's sounds). Section 4's questions were settled the same day as decisions 442 to 459; where this note and a decision differ, the decision wins.
**Comes before:** a fight's effects ([`BATTLE_EFFECTS_PLAN.md`](BATTLE_EFFECTS_PLAN.md)), which play their sounds through what is built here.
**Figures:** measured on 2026-12-04. Measure again before relying on one.

Nothing here is a ruling but what cites a decision. What is marked **to ask** is the owner's to decide: ask, do not pick.

## 1. What the owner decided (decision 440, in their words)

"on, and is this the call to add sound to the game ? […] sound should ofc be in options, with a mute all, and then per categories sound control, like music, effects ect... (there should also be a skip animation thing) the denborn menu should feel like a pixalated souls-like music, and then the rest can use retro (up to b&w) music, with the dm being able to change music for players mood (he can choose trhough his own wheel), music and volume are displayed in the status bar (ping, pokédollars and such) but it is centered with a rolling text effect if it's too long. we should replicate the same sound system as in the games, on button click, on attacks, ect... ect... everything."

| What | Decided |
|---|---|
| Sound for someone new | On. A browser plays nothing before a first tap; after it, sound plays. |
| The Options | One control mutes everything. Then a volume for each kind of sound, "like music, effects". |
| Animations | They can be skipped. |
| The menu's music | Its own: pixelated, in the manner of a Souls game. |
| Music everywhere else | The games', up to Black and White. |
| The game master | Changes the music for the players' mood, from a wheel of their own. |
| The status bar | Shows the music's name and the volume, in its middle; a name too long goes by. |
| Everything else | "The same sound system as in the games": a sound on a button's press, on an attack, and so on. |
| A fight (decision 439) | Pokémon cries; hits, falls and stat changes; battle music. The moves' own sounds come with their animations, in the next plan. |

## 2. What there is today

- **No sound anywhere in the app**: no audio file, no audio code.
- **The status bar** is `TopStrip` (`src/ui/top-strip.tsx`): the time and the Pokédollars on the left, the ping and the battery on the right, its middle free. `ScrollingText` (`src/ui/scrolling-text.tsx`, decision 254) is the line that goes by when it is too long.
- **A wheel** is the kit's `Wheel` (`src/ui/dex/wheel.tsx`).
- **A choice of the device** is kept as the text speed and the sprites kept are (`src/features/options/text-speed.ts`, `sprites-kept.ts`), and shown in `src/features/options/Options.tsx`.
- **What the game master sets off for players** travels as a message of the session (`src/shared/protocol/session.ts`), judged and sent by `src/features/session/host.ts`.
- **What a device keeps offline** of the artwork is decided in `src/pwa/sprite-needs.ts` and fetched by `src/pwa/sprite-keeper.ts` (decision 385). The build fetches artwork at pinned checksums (`scripts/assets/sync-sprites.ts`, `data-sources/sprites.lock.json`); nothing is fetched from another site while the app runs.

## 3. What was found, and what was not

| Kind of sound | Found on 2026-12-04 | Not found, or to check |
|---|---|---|
| Battle music | Showdown serves 19 battle themes with the two points each loops between, in thousandths of a second (its `battle-animations.ts`, MIT). Twelve are from games up to Black 2 and White 2: `bw-trainer` (14629 to 110109), `bw-rival` (19180 to 57373), `bw-subway-trainer` (15503 to 110984), `bw2-rival` (7152 to 68708), `bw2-kanto-gym-leader` (14626 to 58986), `bw2-homika-dogars` (1661 to 68131), `dpp-trainer`, `dpp-rival`, `hgss-johto-trainer`, `hgss-kanto-trainer`, `colosseum-miror-b`, `xd-miror-b`. | Their weight; whether twelve are enough. |
| Music for a mood, outside a fight | Nothing. | Where the games' other music up to Black and White can be had, as files a build can pin; its weight. |
| The menu's music | Nothing chosen. A first search found free-licensed dark chiptune loops on OpenGameArt (for one, "Haunting Chiptune Loop [Void Estate]", said to be CC0). | Every candidate's licence, read on its own page; the owner hears them before one is chosen. |
| Pokémon cries | Showdown serves 1,244, as MP3 of about 8 KB each. | Which file is which Pokémon's and form's, told by pinned data, never guessed. |
| Hits, falls, stat changes, jingles (healed, level up, evolved, item received) | Nothing published was found for Black and White. Pokémon Essentials has stock sounds of this kind, not opened that day. | Where they come from and whose they are. |
| The interface (a button, a wheel turning, a popup, a refusal) | Nothing published was found for Black and White. | The same. |

**Rights are the owner's call, and music is where the games' owners act most.** Every sound of the games is theirs, as the sprites are. Each source goes in `CREDITS.md` and on the credits screen. Nothing ships before the owner has said yes to its source.

## 4. To ask first

1. **The kinds of sound** the Options set apart, and their names in English and French. A reading: music, effects, cries, interface.
2. **Where each kind comes from**, one kind at a time, with what was found, its weight and its rights.
3. **The menu's music**: three to five candidates the owner hears, each with its licence. "Souls-like" and "pixelated" are the owner's words for the feeling, not a specification.
4. **Which music a screen plays by itself**: the title and menu, the list of characters, creation, a session's hub, a fight, a rest, an evolution. And which music a fight starts with.
5. **The game master's wheel**: what is on it (tracks by name, by mood, silence), whether its choice holds inside a fight, and until when.
6. **The skip**: where it sits (the Options, a fight, both) and what it leaves out. The next plan builds what it skips.
7. **What a device keeps offline**: music is heavy. A reading: as the sprites, what the device plays is kept ahead, the rest when first played.
8. **Where the build fetches sounds from** that Showdown does not serve.

## 5. Design

Mine to make, to be recorded in `DECISIONS.md` section 3 with what each was chosen over once built.

- **Sound is presentation.** No rule of the game, no state of a fight, no message's meaning depends on it. A device with sound off loses nothing it needs: whatever a sound says is also shown.
- **One module owns sound.** The screens tell it what happened, in the app's own words (a button was pressed, a popup opened, a Pokémon went down); a table says which sound answers what. No screen names a file. So "the same sound system as in the games" is one table to fill and to read, and a new screen gets its sounds by telling what happens on it.
- **Kinds and volumes.** One audio context, one volume for each kind and one over all; the mute is over all. Unlocked by the first tap, since the browser allows nothing before. The choices are kept on the device, as the text speed is.
- **Music** loops between its two points and changes without a click or a gap. One music plays at a time. Who asked for it last is explicit: the screen, a fight, the game master.
- **The game master's music** is one more message of the session, sent to everyone; each device plays its own copy at its own volume. The session's version goes up by one.
- **Files.** A lock for sounds beside the sprites' lock: each file's source, checksum and credit. Fetched by the build into a git-ignored folder, served by the site itself, kept offline by a keeper like the sprites'. No sound is committed unless the owner makes it an exception.
- **The status bar** gets the music's name and the volume in its middle, the name through `ScrollingText`.

## 6. To hear and to see before it is wired

Shown on the Storybook board, in both languages, at a phone's width and at 320 pixels; heard by the owner on a phone.

1. The Options: the mute, the volumes, the skip.
2. The status bar with a short name, a long one going by, the volume, and muted.
3. The game master's wheel of music, and what a player sees when it changes.
4. Each candidate for the menu's music, over the title screen.
5. The interface's sounds on a real screen: a press, a wheel, a popup, a refusal.

## 7. Work, in increments that each end with `pnpm verify` green

1. **Ask first**: section 4. Record each answer as a decision.
2. **The module with no file yet**: what happened in, which sound out; kinds, volumes, mute; the first tap. Tested with a pretend audio context.
3. **The Options and the status bar**, after the board.
4. **The files**: the lock, the build's fetching, the keeper, the credits.
5. **The interface's sounds**, screen by screen, through the table.
6. **Music**: the loop, the change from one to the next, a screen's own music.
7. **The game master's music**: the message, the host, the wheel, after the board.
8. **A fight's sounds of decision 439**: cries, hits, falls, stat changes, the battle theme. The moves' sounds wait for the next plan, which must find here a way to play a sound at a given moment of an animation.
9. **Measures and documents**: what the first download and a session weigh with sound; `DECISIONS.md`, `DESIGN.md`, `CREDITS.md`, the rule files, a dated note in the specifications.

## 8. Verification

- `pnpm verify` after each increment, the browser tests with nothing else running.
- Tests on what is ours: which sound answers what, the volumes and the mute, who the music belongs to, the game master's message with an older and a newer session, what a device keeps. A test cannot hear: it checks what was asked of the audio, not what came out.
- By ear, on a real iPhone and a real Android phone, in the browser and installed: the first tap, the mute, the phone's own silent switch, a call coming in, the app left and come back to, a fight offline.
- Nothing is committed unless the owner asks; files are staged by name.
