# Denborn — Training ground specification

**Status:** specified, **not built**. The owner asked for it on 2026-11-20 and set it aside as a spec the same day (decision 331).
**Rulings:** decisions 329, 330 and 331 in [`DECISIONS.md`](../DECISIONS.md).
**Builds on:** [`V0_SPEC.md`](V0_SPEC.md) and everything ruled since. Nothing here changes a rule of a real fight.

Each part says how sure it is:

- **CONFIRMED**: the owner ruled it.
- **RECOMMENDED**: an engineering or design choice, to show on the board and confirm before it ships.
- **OWNER_DECISION_REQUIRED**: still the owner's to rule. Never decide it in code.

---

## 1. Goal (CONFIRMED)

A training ground where a player tests a character against a training doll or real Pokémon: "like a real training to test things out", "a training ground like in Smash Bros". The owner's words are in decisions 329 and 330.

**Nothing of a training is kept.** No EXP, no Pokédollars, no item used up, no HP, PP or status lost, no level or point. The saved character, its file and its revision are exactly as before. A training's state lives only while it lasts.

## 2. Where it is reached (CONFIRMED, decision 331)

From the home menu, not from a character's sheet. The menu stays a grid of four rows of two:

| Row | Left | Right |
|---|---|---|
| 1 | CHARACTERS | CAMPAIGNS |
| 2 | JOIN | ACCOUNT |
| 3 | **???** | **TRAINING** |
| 4 | **OPTIONS** | **UPDATE** |

- **Today** (decisions 236 and 240), row 3 is OPTIONS and UPDATE, and row 4 is empty.
- UPDATE keeps its look: pointed at both ends, blue, Unown "?" then "!" (decisions 233, 235 and 237).
- **OWNER_DECISION_REQUIRED**:
  - TRAINING's Pokémon and colour. Every menu button has one (decisions 221 and 231). French word proposed: ENTRAÎNEMENT.
  - What "???" opens, its Pokémon and its colour. Until it is ruled it must not be built as a dead button: the product rules forbid placeholder behaviour.
- **RECOMMENDED**: the menu change ships with the training ground, not before. A TRAINING button with nothing behind it would be a placeholder.

## 3. Choosing who trains (RECOMMENDED, follows from section 2)

Reached from the home, the training first asks which character trains:

- A wheel of the characters kept on this device, as the list's strip shows them.
- Only characters whose sheet opens: readable, with known rules, with this app's game data.
- **OWNER_DECISION_REQUIRED**: whether a character made with other game data may train.

## 4. The trained character (CONFIRMED)

- **Fully healed**: full HP and PP, no status, whatever its saved state. A downed or dead character can train.
- Exactly as built: its moves, Ability, item, nature and TV are not edited in training.
- **RECOMMENDED**:
  - It keeps Agony as in a real fight (downed at 0 HP, stacks), so that a training plays out as a fight would.
  - It is always played by its player.
- **RECOMMENDED**: the Bag is a copy.
  - "You don't consume items" is read as: items can be used in training from a copy of its own Bag, which the training uses up.
  - The saved Bag never changes.
  - **OWNER_DECISION_REQUIRED** with the owner.

## 5. Line-ups (CONFIRMED)

- **Foes**: one Substitute doll by default. Up to six foes, as a line holds six (`LINE_MAX`); each is a doll or a real Pokémon.
- **Allies**: up to five beside the trained character. Each is either:
  - another character kept on this device, fully healed too, or
  - a Pokémon built from the Pokédex.
- **Who plays them**: every foe and every ally is played by the player or by the AI, one by one.
- **Positions**: line order is the order in which they were added. **RECOMMENDED**: they can be reordered on the setup screen.

## 6. The training doll (CONFIRMED, decision 330)

**CONFIRMED:**

- Drawn as the Substitute doll: Showdown's Gen 5 front and back pictures. They are fetched at build and credited, never committed.
- Its parameters, set by the player:
  - its level
  - its types, to test effectiveness
  - its bulk: HP, DEF and SP. DEF Training Value
  - HP refill on or off
- HP refill means its HP come back **right after every hit**, so it never faints.

**RECOMMENDED:** it never acts; it waits every round (the WAIT action, decision 144).

**OWNER_DECISION_REQUIRED:**

- Its base stats. 100 in each is proposed.
- Its name in English and French.
- Whether "after every hit" also covers damage that is no hit: poison, burn, recoil, weather.
- Whether, with refill off, it may faint and end the training.

## 7. Real Pokémon (CONFIRMED)

Any species of the game data, at any level.

**CONFIRMED:**

- By default it takes a Smogon build when one exists.
- The player may change everything, as a sandbox:
  - any move it can ever learn, up to six
  - any of its Abilities
  - any item
  - any nature
  - TV placed freely

**RECOMMENDED: where the builds come from.**

- Smogon's own Gen 9 sets (the pkmn/smogon data), pinned at a commit and read at build time into a generated file.
- Where a species has none: Pokémon Showdown's Random Battle sets at a pinned commit.
- Never fetched while the app runs.
- Mapped onto the game data:
  - moves, items and Abilities it lacks are dropped
  - EVs and IVs become TV
  - Terastallization is dropped
- The licence and the credit are checked before pinning.

**RECOMMENDED: the default build where no set exists.**

- its first Ability
- the last moves it learns by its level, up to six
- a neutral nature
- TV spread evenly

**OWNER_DECISION_REQUIRED:** when a species has several sets, which one is the default. The first is proposed, with a picker to change it.

## 8. The AI (CONFIRMED in principle, decision 329)

**CONFIRMED:**

- A video-game AI, not a language model.
- It plays Pokémon **in training only**. In a live fight the game master still chooses for every enemy (`.claude/rules/foundation/01-product-contract.md`).

**RECOMMENDED: how it chooses.** Like the games' trainer AI, among the legal actions only:

- **Damage**: power × same-type bonus × effectiveness × accuracy, with a finishing hit first.
- **Status and healing**:
  - a healing move when its HP are low
  - a status move on a foe that has none
- **Noise**: a little randomness, seeded and reproducible, never `Math.random()`.
- **Targets**: only foes in reach (DECISIONS 1.1, "Lines and reach").
- **Never**: items. It accepts a Run or a Switch asked of it.

**OWNER_DECISION_REQUIRED:**

- whether an AI ally accepts every Run and Switch, or may refuse
- whether the player can choose how hard the AI plays

## 9. Settings (CONFIRMED)

**CONFIRMED:**

- The hour of the day, which lights the scene (decision 275).
- The background, one of the fight's backdrops (decision 268).
- A weather and a terrain at the start.

**RECOMMENDED:** no timer.

**OWNER_DECISION_REQUIRED:** how long a weather or terrain set at the start lasts. The whole training, unless a move replaces it, is proposed.

## 10. The damage log (CONFIRMED, decision 330)

Smash-style.

**CONFIRMED content:**

- each hit's damage in HP and in percent of the target's maximum
- each round's damage
- the total dealt
- the HP healed

**RECOMMENDED:**

- It is shown in the fight behind a LOG key, and as a summary when the training ends.
- Each hit also says its move, its user and target, a critical hit, and its effectiveness.

**OWNER_DECISION_REQUIRED:** anything else the owner wants in it, such as damage taken or PP spent.

## 11. Screens (RECOMMENDED, each on the board before it is wired)

All on Denborn's two screens, with the games' motion (decisions 218 and 219: no fades).

**Setup**, in the Pokédex of creation and of the sheet:

- Top screen: the scene as the fight will draw it, at its hour, with the line-up.
- Bottom screen: a bar of tabs, FOES · ALLIES · FIELD, and START at the foot's right.
- A slot's tray holds either:
  - the doll's parameters (creation's `StepperBox`es, type chips, the refill switch), or
  - a species on the creation roulette, its level, and its build (set picker, `MovePicker`, the Ability strip, the item wheel, `NaturePicker`, TV boxes).
- Every piece is creation's own, reused (the owner's standing rule: one component per job).

**The fight**: the fight screen of decisions 245 onward.

- A third seat, the trainer's:
  - it sees the whole table
  - its own line in front
  - it plays every Pokémon it controls, picking among them as the game master does
- No enemy extra moves.
- Its tools: LOG, AGAIN (same settings), SETTINGS (back to setup), LEAVE.

**The end**: the outcome, the damage log's summary, then AGAIN, SETTINGS and LEAVE. Leaving needs no confirmation: nothing is lost that was kept.

## 12. Engine work and its proof gates (RECOMMENDED)

The engine's part is proven first, each gate a failing test before code (`docs/INTEGRATION_SPIKES.md`):

1. The doll is a species of the `denborn` mod (`src/battle/engine/mod.ts`).
2. Its types are set per training through the set's extras (`SetExtras`, `src/battle/engine/format.ts`).
3. **Refill after every hit, never fainting:**
   - It acts only on a combatant flagged for it.
   - It records each hit's true damage, before the refill, as an adapter event.
   - It covers multi-hit moves, critical hits, spread moves, recoil, and poison or burn damage.
4. A weather and a terrain at the start: an optional field of `BattleSetup`, set in the format's `onBegin`.
5. **No existing battle changes:**
   - `differential.test.ts`, `snapshot.test.ts` and the tripwires stay green.
   - `ADAPTER_VERSION` moves only if a saved battle could play out differently.

If a gate fails, the finding goes to the owner with options; nothing is worked around silently.

**Driving a fight with no session:**

- Run the fight on the device with `openFight` and `fightStep` (`src/features/battle/fight.ts`), as `Battle.stories.tsx` and `fight.test.ts` already do.
- The engine is loaded on demand.
- Nothing calls `afterFight`, `awarded` (`src/domain/after-fight.ts`) or the library.

## 13. Offline and budget (CONFIRMED constraints)

- It runs wholly on the device, offline after a first visit, like the rest of the app.
- The builds file is loaded only by the training's own chunk. Its size and the chunk's are measured, with before-and-after numbers in `DECISIONS.md` section 5.
- Adding the doll's pictures to the sprite lock renames the sprite cache: every device fetches its sprites once more.

## 14. Tests (RECOMMENDED)

Only logic that is Denborn's own, never fixed game data:

- **Engine gates**: section 12.
- **Unit tests:**
  - the AI's scoring, on made-up views
  - the training's setup: fully healed, Bag copies
  - the damage log
  - the builds mapper, on made-up sets
- **Browser tests:**
  - From the home: TRAINING, choose a character, hit the doll, it refills, the log shows the damage, LEAVE. The saved character is the same byte for byte.
  - A training against an AI-played Pokémon with an ally, played to its end.
- **Accessibility**: axe on every new screen, as `tests/e2e/accessibility.spec.ts` does.

## 15. Rulings to ask before it is built

The **OWNER_DECISION_REQUIRED** items above, in one list:

1. TRAINING's Pokémon and colour on the menu, and its French word.
2. What "???" opens, its Pokémon and its colour.
3. Whether a character made with other game data may train.
4. The Bag as a copy (section 4).
5. The doll's base stats and its name in English and French.
6. Whether its refill covers damage that is no hit.
7. Whether it may faint with refill off.
8. Which Smogon set is the default when there are several.
9. Whether an AI ally accepts every Run and Switch.
10. Whether the AI has levels of difficulty.
11. How long a starting weather or terrain lasts.
12. What else the damage log shows.
