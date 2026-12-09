# Pokémon TTRPG Companion — Claude Code project instructions

This repository is a Pokémon-only cooperative tabletop companion PWA, **not** a new combat system. The human project owner alone approves game rules and product scope.

## Source of truth / precedence
1. Owner's latest explicit decision in the conversation or a subsequent signed-off change. Every decision is recorded with its date in `DECISIONS.md`, which also lists unconfirmed interpretations and the rulings still to ask before each milestone.
2. `tasks/V0_SPEC.md` for the first playable version; `V1_SPEC.md` adds Gen 2–9 species (all of them are in: Gen 2–5 since decision 378, Gen 6–9 since decision 387), `V2_SPEC.md` adds boss balancing.
3. `docs/RESEARCH_DECISIONS.md` distinguishes engineering recommendations, constraints and unverified integrations.
4. `.claude/rules/` gives implementation practice. **Never promote a recommendation or TBD to a confirmed game rule.**

## Non-negotiables
- Pokémon are the characters; there are **no trainers**.
- D100 is **only for out-of-combat roleplay**, using six independent attributes; Pokémon battle math stays in the simulator.
- Generation **9 combat rules** are the baseline even in V0. The playable species are those of **Generations 1 to 9** (National Pokédex 1 to 1025), in their base forms (decisions 378 and 387, 2026-12-02 and 2026-12-03), with the four female forms that follow a female's gender (decision 409). Every other form is in the game data but those a decision leaves out (Mega Evolution, Primal Reversion, Ultra Burst, Dynamax and Gigantamax came in with decisions 559 to 567; Terastallization and Z-Moves later); the app shows each kind as `tasks/FORMS_PLAN.md` wires it, after its board is ruled (decisions 389 to 395 and 421 to 435). A form is a field beside the species, its kind told by the game data, never guessed. V2 is for boss balancing.
- Six equipped moves; Gen 5-inspired animated visuals and actual item icons, Showdown `ani` fallback for missing `gen5ani` (Generations 1 to 5; for 6 to 9 the fan pack's sprites converted to GIF, decision 388); no generic-icon substitution for existing Pokémon assets. A battle sprite that is not there (not fetched yet, or missing) shows MissingNo. in its place (decisions 181 and 185).
- **A video game, never a website** (decisions 218 and 219): motion, animations and transitions are always there and give the feel of a video game. The two screens stay while what they show changes; nothing feels like going from one page to another. A change of screen moves (pieces fly, stripes sweep): a plain fade is not a transition. Reduced motion is the one exception.
- GM-controlled campaigns/encounters, live room and shareable *offline* character-creation link; GM authoritative in live battles.
- Only JSON files + `localStorage` copies for canonical saves. **No application database**, paid Cloudflare service, server-canonical saves or silent storage changes.
- PWA installable on iOS/Android; offline UI, character creation and cached data/engine after first successful visit. Live multiplayer still needs connectivity.
- The top platform requirement is **deployable on Cloudflare Free**. Measure bundle size and request consumption; don't claim cost will always be zero under any usage.

## Workflow
- Read relevant spec and rule file before editing code. For an unresolved rule: isolate behind an interface, flag `OWNER_DECISION_REQUIRED`, and ask rather than guessing. For independent engineering work, proceed with a testable minimal implementation.
- Preserve Gen 9 move priorities, targeting, accuracy/damage/status logic, except the user's explicit overrides.
- Run relevant type checks, tests and production build *when scripts exist*; report what ran and what did not. Never invent passing tests.
- Keep client-side simulation, game rules, transport, persistence and rendering separate.
- No secrets or personal data in URLs, logs, service worker caches or sprite filenames.
- Do not fetch simulator scripts or Pokémon API resources from CDNs at application runtime.
- Use pnpm. `pnpm verify` runs the type check, lint, every test project, the production build and the end-to-end tests; run it after each change.
- Test only logic that is ours and can vary. Never write a test that asserts fixed game data; real data is checked by the data-pack generator.
- Pokémon artwork and the reference sheets in `tmp/` are never committed, with five exceptions the owner made, each cut from something the owner supplied: `public/missingno.gif` (decisions 181 and 187), `public/battle-bases.png` (decision 242), the pieces of Black and White's battle screens a fight is drawn with, `public/battle-touch.png` and `public/battle-hud.png` (decision 255), the Poké Transfer's rings of the import screen, `public/transfer-rings.png` (decision 338), and the Pokéwood panels a campaign has as its cutscene, `public/campaign-cutscenes.png` (decisions 574 and 586). Credit every source in `CREDITS.md`. Stage files by name, never with `git add -A`: the owner drops files at the root.

## Rules organization
Detailed topic/path-scoped rules are in `.claude/rules/`. See `README.md` for layout and `docs/INTEGRATION_SPIKES.md` for proof-of-concept gates. Claude Code reads unscoped rules at startup and path-scoped rules when matching files are worked on. Run `/doctor prompt-audit` when supported to check instruction conflicts.
