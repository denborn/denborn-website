# Roles become classes — plan

**Status:** approved by the owner on 2026-12-09 (decision 665). Slice 0 done; nothing built.

**Builds on:** the roles of 2026-11-20 (decisions 310 to 320), the campaigns rework (decisions 572 to 602, `tasks/CAMPAIGNS_REWORK_PLAN.md`), the fight engine as it is (`src/battle/`). The brief it was planned from is `tasks/CLASS_PLAN.md`, which quotes the owner.

**Not in it:** Berserker, Saboteur, Trickster, Gambler and a Vampiric class (decision 618); a class or a feature for an enemy (decision 624); changing a class (decision 626); creation's wheel of campaigns (decision 596); any screen not named under "Screens".

Nothing here is a ruling but what cites a decision. What is marked **to ask** is the owner's to decide on the board: ask, do not pick. What was read without asking is in `DECISIONS.md` 2.2, "Raised by the classes".

## The seven classes

| Class | Opened by (whole learnset; an Ability by the species) | Species | Opens | Starts with | Decisions |
|---|---|---|---|---|---|
| Lifekeeper | Heal Pulse, Life Dew, Floral Healing, Jungle Healing, Lunar Blessing, Pollen Puff, Present, Wish, Pain Split, Grassy Terrain, Heal Bell, Aromatherapy, Purify; Hospitality, Healer | 361 | Heal Pulse | Sitrus Berry; 3 Potions, 2 Oran Berries, 1 Revive | 613, 636, 662 |
| Bastion | Follow Me, Rage Powder; Lightning Rod, Storm Drain | 69 | Follow Me, the games' (620) | Rocky Helmet; 3 Potions, 2 Oran Berries | 614, 619, 641, 662 |
| Warden | Reflect, Light Screen, Aurora Veil | 360 | Reflect, Light Screen | Light Clay; 3 Potions, 2 Leppa Berries | 615, 619, 647, 662 |
| Striker | the 17 moves of priority above 0 that are not Status moves, Bide left out | 477 | Quick Attack | Expert Belt; 3 Potions, 1 Ether, 1 X Attack | 616, 650, 662 |
| Brawler (Castagneur) | the games' 24 punches and Sucker Punch | 443 | Mega Punch | Punching Glove; 3 Potions, 1 Ether, 1 X Attack | 651, 652, 655 |
| Fighter (Combattant) | anyone | 1025 | nothing | Muscle Band; 3 Potions, 1 Ether, 1 X Attack | 617, 658 |
| Arcanist | anyone | 1025 | nothing | Wise Glasses; 3 Potions, 1 Ether, 1 X Sp. Atk | 617, 662 |

Measured on the real game data on 2026-12-09 (`scripts/measure/class-unlocks.ts`), base species: of the five with a condition, 186 species unlock none, 283 one, 307 two, 188 three, 56 four, 5 all five (Pichu, Pikachu, Raichu, Plusle, Togekiss).

## The thirty-five features, as ruled

The owner's own words are in decisions 613 to 617 and 651; this table is how they read once their open points were answered. A character has every feature up to its level (621); a downed Pokémon's features stop, a once-a-fight one used stays used (662); a feature acting shows its name in a band, then a sentence (628).

| Class | Lv | Feature | What it does | Decisions |
|---|---|---|---|---|
| Lifekeeper | 5 | Lifeline | When a listed move it uses restores an ally's HP or cures its status, that ally regains 1/8 of its maximum HP more. Each ally the move heals; never the Lifekeeper, never a foe. | 613, 637, 640 |
| | 25 | Life remnants | Those heals may pass the ally's maximum, up to the maximum plus 1/8 in all; what is above lasts until lost or the fight ends. | 613, 633, 637 |
| | 50 | Lifeline+ | 1/4 where Lifeline gives 1/8. | 613, 637 |
| | 75 | Sacrifice | When an ally drops to 0 HP, or its Agony reaches 0 stacks, right after the blow: the fastest Lifekeeper with half its HP or more is asked YES or NO. YES: it loses 50% of its maximum HP, the ally comes back healed by that much and sits out the round. At exactly half, the Lifekeeper is downed with 3 stacks. No limit a fight. The fight waits; the game master answers for a player away. | 613, 632, 638, 663 |
| | 100 | Fountain of life | When a listed move it uses heals or cures an ally, the standing ally with the lowest share of its HP (not the Lifekeeper; possibly the move's target) is healed 1/8 of its maximum. | 613, 639, 640 |
| Bastion | 5 | Look at me | The first damaging attack of a round that was aimed at an ally and came to it by its move or Ability deals half damage to it; if it deals none (immunity, its Ability), it is healed 1/16. Status moves do not count. | 614, 641, 646 |
| | 25 | Natural Adaptation | After three super-effective damaging hits of one type in a row (the last three it took; a move counts once), that type's damage on it is halved, until three in a row of another type. Ends with the fight. | 614, 642, 643 |
| | 50 | Pride and penance | Once a fight, when its HP goes from half or more to under half, by any damage: +1 Attack, Sp. Atk, Defense, Sp. Def. | 614, 643 |
| | 75 | Look at me+ | The first two attacks; the heal is 1/8. | 614, 641 |
| | 100 | Wall of tranquility | Half the chance of being given a status (RIP included), confusion, a flinch or a lowered stat. Not Agony. | 614, 644, 645 |
| Warden | 5 | Screener | Its screens last one turn more for each screen move it has equipped when it sets them, on top of a Light Clay. | 615, 647 |
| | 25 | Mirrored arena | While Reflect and Light Screen both, or Aurora Veil, are on its side, whoever set them, and it stands: its team's moves have 10 points of accuracy more. | 615, 647 |
| | 50 | Run for his life | After it Runs to a teammate's spot (a standing ally's or a dead one's), the first damaging attack it takes in the round then played is halved, all its hits. | 615, 648 |
| | 75 | Run for his life+ | If that attack is Brick Break, Psychic Fangs, Raging Bull or G-Max Wind Rage, it takes no damage and its screens stay. | 615, 648 |
| | 100 | Magical house | The first screen it sets in a fight takes off 2/3 where it takes off 1/3, until that round ends. | 615, 619, 648 |
| Striker | 5 | Reveal flaw | The first time in a fight it damages a Pokémon with a super-effective move, its next damaging priority move against that Pokémon is a critical hit (one hit of it), however late. | 616, 649, 653 |
| | 25 | Grand Oppening | A Pokémon it damages with a priority move takes 1/16 of its maximum HP more from the next damaging attack, anyone's. One mark; marked again once spent. | 616, 649 |
| | 50 | Precision strike | Its damaging priority moves have one stage more of critical chance. | 616 |
| | 75 | Too fast for you | Its damaging priority moves have one more priority (Quick Attack goes before the Bag). | 616, 649 |
| | 100 | Reveal flaw+ | Once for each Pokémon, not once a fight. | 616 |
| Brawler | 5 | Let's brawl | Each punch move it uses in a row adds a point of accuracy to its punch moves, up to 100. | 651, 653 |
| | 25 | Enraged | Its base Attack is 5 higher for each punch move among its moves, in fights and on its sheet. | 651, 653 |
| | 50 | Kata | In a row of punches, each punch of a type new to the row adds 5 to its punches' power; a type gives it once; a broken row resets it. | 651, 653, 654 |
| | 75 | Champion's Pride | +1 Attack when a damaging punch move lands a critical hit, once a move. | 651, 653 |
| | 100 | Champion's fury | A punch move of one of its own types has one more priority. | 651, 653 |
| Fighter | 5 | Training season | 15 TV and 15 roleplay points of the levels' kind, once. | 617, 656, 663 |
| | 25 | Second Wind | Healed 1/16 of its maximum HP as each fight starts. | 617, 656 |
| | 50 | Présence of Mind | Once a fight, the first status (RIP included) or stat drop it should get, whatever its source, is ignored; a double drop of one source goes whole. | 617, 657, 663 |
| | 75 | Second Wind+ | 1/8. | 617 |
| | 100 | Limitless struggle | It may use a move with no PP: 1/8 of its maximum HP on use, hit or miss, even down to 0 HP. Outside a fight too, from the hub's MOVES (decision 682, the MOVES session's row): its case goes in `withMoveUsed` (`src/domain/move-use.ts`) at slice 11. | 617, 657, 682 |
| Arcanist | 5 | Training season | As the Fighter's. | 617, 656, 663 |
| | 25 | Mystical energy | After a Special or Status move of its that worked: 5% of +1 Sp. Atk. | 617, 661 |
| | 50 | Rippling energy | A Pokémon it hits critically with a special move gets RIP, if it has no status: 10 points of accuracy less, 1/16 of its maximum HP lost a round, until cured. | 617, 634, 659 |
| | 75 | Mystical energy+ | 10%. | 617 |
| | 100 | Mystical barrier | The first foe's move, or ally's attack, that would hit it in a fight deals 1 a hit and does nothing else; a non-damaging one does nothing and spends it; a miss does not. | 617, 660 |

Row of punches (Let's brawl, Kata): broken by a move that is not a punch, a Bag use or a wait, and by the fight's end; not by a round where it could not act (653).

## What the owner ruled besides

| Decision | What |
|---|---|
| 610, 611, 612 | One class a character, by what its Pokémon can learn on its whole learnset; a Pokémon with several open chooses |
| 618 | The four other roles and a Vampiric class wait |
| 619 | An enemy's "Class" is its "Rank"; the class is chosen right after the Pokémon, its tab showing each class's objects (the campaign's included) and features |
| 620 | Follow Me stays the games' move |
| 621 | The class is kept on the character; creation is Pokémon, Class, Identity, Combat, Training, Moves, Review; the spec's two lines amended |
| 622 | The word is Class, Classe |
| 623 | Everything is built at once |
| 624 | No class for an enemy |
| 625, 662 | The game master turns classes on and off; with one on, only the Pokémon that can take a class that is on are offered; a class must be picked |
| 626 | A class never changes |
| 627, 628 | Shown on the sheet, and in the session's den at the left of the name; in a fight, a band and a sentence when a feature acts |
| 629, 630, 631 | A character made before has no class; a campaign made before keeps its switches and gets Fighter; an enemy's old role move is flagged on its page |
| 635 | Closed classes shown on the wheel; a filter by class in creation's Pokédex and on the campaign's Pokémon tab |
| 664 | French names, sentences and "Rang" are proposals on the board |

## To ask, on the board

One checkpoint, slice 13, every candidate under "To decide" at 412 px in English and 320 px in French, moving where it moves; every new word kept in the stories' `proposals.ts` until approved:

1. The seven classes' marks (five are the roles', still unjudged; Fighter's and the Brawler's to draw) and their order on a wheel.
2. A French name for each class and feature; each feature's sentence in a fight, in both languages; "Rang".
3. RIP's badge ("rippled, dark blue, kind of arcany") and its sentences.
4. HP above the maximum on a bar.
5. The Class step: an open class, a closed one with what it lacks, its objects, moves and features; the "i".
6. The class on the sheet with the features to come; its mark at the left of a name in the session's den.
7. Sacrifice's pop-up.
8. The readings of `DECISIONS.md` 2.2, "Raised by the classes".

## Design

### Language

A player's choice is a **class** (`ClassId`, `CLASS_IDS`). An enemy's MINION, ELITE or BOSS is its **rank** (`Rank`, `RANKS`; the stored `class` of an enemy becomes `rank`). A class's **marks** are what opens it; the moves it **opens** are those its characters may choose whatever their learnsets; a **feature** comes with a level.

### Rules as data (`src/game-rules/`, pure)

- `classes.ts`, in the place of `roles.ts`: per class its marks (moves, Abilities, or everyone), the moves it opens, the item it holds, its Bag, its five features. `unlocks(pokemon, class)`, `classesOpenTo(pokemon, classesOn)`, `featuresAt(class, level)`.
- `class-lists.ts`: heal-another moves and Abilities, redirecting moves and Abilities, screens, priority attacks, screen-removing attacks, punch moves. One owner each; the conditions and the engine read the same list.
- `class-features.ts`: `FEATURE_IDS`, `FEATURE_LEVELS`, and each feature's numbers as named constants.
- `training.ts`, `attributes.ts`: the budgets take Training season's 15 and 15.
- The generator (`scripts/data/lib/build.ts`, where it checks the roles) refuses game data that lacks an id of a list, an opened move, an item.

### Domain (`src/domain/`)

- `campaign-moves.ts`: `movesOpenFor` takes the character's class and adds that class's opened moves, nobody else's. An enemy passes none.
- `item-packs.ts`: a new character starts with its class's items and the campaign's objects; `PackId` goes.
- `species-search.ts`: the Pokémon offered are those that unlock a class the campaign has on; a filter "can be a <class>"; a role's move no longer counts as learnable.
- `character-check.ts`, `build-check.ts`: at creation the class is on, unlocked and picked when one is open; afterwards it stands. Enraged's base Attack has one function, used by `sheet.ts`, the check and the engine.

### Stored shapes

Pinned first in `src/shared/compat.test.ts`, then changed once.

| Shape | From | To | What changes |
|---|---|---|---|
| Rules | `roles` | `classes` | read without the four that wait; Fighter and the Brawler on unless every role was off (630); no new version of a campaign's rules |
| Campaign file | 4 | 5 | its rules; an enemy's `class` → `rank` |
| Character file | 8 | 9 | `class`, optional; `status` may be `rip` |
| Creation code | `dnr4` | `dnr5` | the classes' mask |
| Character code | `dnc6` | `dnc7` | the class; `rip` |
| Session | 13 | 14 | the character's file, the `feature` event, Sacrifice's question and answer (13 is the MOVES session's, decision 680) |
| Engine adapter | 5 | 6 | a fight kept under 5 is stale (decision 139) |

### Screens

- **Creation** (`src/features/creation/`): `STEPS` gains `class` after `species` and loses `items`. `ClassStep.tsx` grows out of `ItemsStep.tsx`: a wheel of the classes that are on, SELECT, INSPECT with HOLD and PUT BACK (decision 580 stands). `RolePicker.tsx` and the ROLES key of `MovesStep.tsx` go; the enemy's `lead` seam stays. `SpeciesStep.tsx` gets the class filter.
- **Game master** (`src/features/campaigns/SetupCharacter.tsx`, the Pokémon tab, `src/features/encounters/EnemySteps.tsx`): CLASSES in the place of ROLES, the filter, Rank.
- **Sheet** (`src/features/sheet/`), **session den** (`src/features/session/JoinSession.tsx`'s strip), **fight** (`src/features/battle/`): as ruled in 627 and 628.
- The kit: `ClassBadge` in the place of `RoleBadge`; no selector of a page's own.

### Fight engine (`src/battle/`)

- `CombatantSetup.features?`, plain data from `featuresAt`; state on `pokemon.m.denborn`; `engine/events.ts` the one owner of the format's handlers, each at priority −0.5; `engine/features/` one file a class; one `feature` event down Agony's path to the band and the sentence.
- HP above the maximum: a pool beside the HP, spent first by damage.
- RIP: an engine status; the places that list the six (`bag-effects.ts`, the character's schema, `after-fight.ts`, `ui/battle.tsx`, `FighterSheet.tsx`, `round-script.ts`, the dictionaries, `kit.css`, `scripts/data/lib/bag-table.ts`).
- Sacrifice: `RoundInput.answers`, `RoundResult.ask`; the round played from a snapshot, put back at the question, played again with the answer; `fight.ts` an asking phase; playback keyed by round and part.
- Each engine function wrapped or relied on gets its entry in `tripwires.test.ts`.

## What exists today, and where it goes

| Today | After | Done |
|---|---|---|
| `src/game-rules/roles.ts`: nine roles, two moves and a pack each | `classes.ts`, `class-lists.ts`, `class-features.ts` | |
| `campaignMovesFor`, `movesOpenFor`, `movesEveryoneHas` open every role's moves to everyone | `movesOpenFor` by the character's class | |
| `item-packs.ts`: `packsOffered`, `startingItems`, `startingSets`, `PackId` | what the class gives, with the campaign's objects | |
| `draft.ts`: `STEPS` …, `items`; `pack`; `rolePick`, `roleInPlace` | `class` second; `class` in the draft | |
| `RolePicker.tsx`, the ROLES key and its "i" in `MovesStep.tsx`; `ItemsStep.tsx` | `ClassStep.tsx` with the "i" | |
| `rules.roles`, the mask of `codes.ts` in `ROLE_IDS` order | `rules.classes`, a mask in `CLASS_IDS` order | |
| A character has no role | `character.class` | |
| `SetupCharacter.tsx`: ROLES row and tray; `campaign-draft.ts` | CLASSES | |
| `MOB_CLASSES`, `MobClass`, an enemy's `class`, the word "Class" | `RANKS`, `Rank`, `rank`, "Rank" | |
| `role-badge.tsx`, `--dn-role-<id>` | `ClassBadge`, `--dn-class-<id>` | |
| `roles.<id>` in `en.ts` and `fr.ts` | `classes.<id>`, `features.<id>` | |
| The generator's block on the roles | on the classes and the lists | |
| `tests/e2e/creating.ts`: `role:lifekeeper`, every role off in `saveNewCampaign` | a class picked | |

## Slices

Each ends on `pnpm verify`. Built asleep (decision 623): the features sleep until slice 11 gives characters a class. Nothing is committed until the owner asks; files are staged by name.

| # | Slice | State |
|---|---|---|
| 0 | The decisions written (610 to 665), the readings in 2.2, section 4, the two lines of `V0_SPEC.md`; this plan; `scripts/measure/class-unlocks.ts` | done 2026-12-09 |
| 1 | Today pinned: a v4 campaign, a v8 character, `dnr4`, `dnc6` (`src/shared/compat.test.ts`); recorded fights that must not change; the handlers' disjoint-keys test; the lint boundary of `src/battle/**` | built 2026-12-09: the pins (a v4 campaign with three versions of its rules, a character and an encounter of three enemies, a `dnr4` code; the `dnc6` code pinned before is today's too); `src/battle/dormant.test.ts` (ten scripted fights and the snapshot test's 24 random ones, by fingerprint; the random fights' helpers moved to `src/battle/random-play.ts`); `together` (`src/battle/engine/together.ts`) puts the format's groups together and refuses a name two define, at registration; `no-restricted-imports` on `src/battle/**` in `eslint.config.js`, proven on a throwaway file |
| 2 | `classes.ts`, `class-lists.ts`, `class-features.ts` and their tests on the made-up game data; the generator's checks; `roles.ts` still in use | built 2026-12-09: the three files, `classes.test.ts`; the generator refuses a class's move, Ability or item the game data lacks and a priority attack the list does not rule on (`PRIORITY_ATTACKS_LEFT_OUT`, `PUNCH_MOVES_ADDED` name the rulings); `src/battle/class-lists.test.ts` holds the lists against the engine's own marks. The game data is unchanged |
| 3 | Engine plumbing: `features` on a combatant, state, the dispatcher, the `feature` event to band and sentence (proposal words), adapter 6, session 13 | built 2026-12-09, with Second Wind and Second Wind+ as the first feature through it: `CombatantSetup.features` (an unknown one refused), `FeatureState` on the Pokémon's own state only when it has features (`src/battle/engine/features/state.ts`: `hasFeature`, `tierOf`, `shareOf`, `tell`, `restore`), `startFeatures` after the Pokémon enter, the `feature` event in the contract and the protocol, told as a band (the games' own Ability wording, with the feature's name) then a sentence (`round-script.ts`, `isBand`; `words.ts`), the words being proposals (`src/features/battle/feature-proposals.ts`). **Moved to slice 11**: the engine adapter's version (6) and the session's (14: 13 is the MOVES session's), since no fight has a feature before a character has a class. **Moved to the first feature that needs a handler** (slice 4): the dispatcher `engine/events.ts` |
| 4 | Passives: Too fast for you, Precision strike, Screener, Mirrored arena, Second Wind and +, Mystical energy and +, Enraged, Champion's Pride, Champion's fury | built 2026-12-09: `src/battle/engine/events.ts` (the format's handlers for the features, each at priority −0.5; no handler of the engine has a fractional priority) and a file a class under `engine/features/`; one test file a class against the real engine (`src/battle/features-*.test.ts`). Too fast for you and Champion's fury on `ModifyPriority`, Precision strike on `ModifyCritRatio`, Screener on `SideConditionStart` (after a Light Clay is counted), Mirrored arena on `ModifyAccuracy` (points added before the stages), Enraged on `ModifySpecies` as the engine's own rules change a species' stats (kept through a Mega Evolution), Champion's Pride and Mystical energy after the move, named in the band, the games' sentence saying the stat rose. The fights without a feature are unchanged (`dormant.test.ts`). The features' names in both languages are in `feature-proposals.ts`. Not tested: a Dynamaxed Striker's or Brawler's Max Move (read as no priority attack and no punch) |
| 5 | Marks and once-a-fight: Reveal flaw and +, Grand Oppening, Pride and penance, Présence of Mind, Magical house, Natural Adaptation, Wall of tranquility, Let's brawl, Kata | built 2026-12-09, each proven on the real engine, most by playing the same fight with and without the feature. Reveal flaw and Grand Oppening as a hit lands and on `ModifyCritRatio` and `Damage`; Natural Adaptation counted as a hit lands, halved on `Damage`; Pride and penance on `Update`; Wall of tranquility and Présence of Mind on `SetStatus`, `TryAddVolatile` and `TryBoost`, a stopped status reported with nothing but the feature's sentence; Magical house on `SideConditionStart` and `ModifyDamage`; the row of punches kept after each move and broken by a Bag use or a wait (`engine/turn.ts`), Let's brawl on `ModifyAccuracy`, Kata on `BasePower`. The `feature` event may name a move type (`moveType`); a mark on any Pokémon is on its state (`opened`). What a feature notes on a move while it is used is on the move (`noteOnMove`). The fights without a feature are unchanged. Not tested: a Pokémon that falls with a mark, an adaptation or a row |
| 6 | RIP, the seventh status, and Rippling energy | built 2026-12-09. The statuses have one list (`MAJOR_STATUSES`, `src/game-rules/bag-effects.ts`), read by the character's schema, `after-fight.ts`, the round's telling, the fighter's sheet and the Bag table's check, where the six were written out. RIP is a status of the engine's mod (`ripCondition`, `engine/features/arcanist.ts`): 1/16 at each round's end, 10 points of accuracy less, one status at a time, carried into the next fight, cured by what cures any (a Bag item that cures all, Lum Berry, Heal Bell, a rest), stopped by what stops any (Safeguard, Misty Terrain, Présence of Mind, the Wall). Rippling energy is named as its status takes. Points of accuracy (Mirrored arena, Let's brawl, RIP) are counted together on the move's own accuracy, before Gravity and the stages (`accuracyWithPoints`; the accuracy handler alone stands at priority +0.5). RIP's badge letters, name and sentences are proposals (`RIP_PROPOSALS`), reached through `statusWords` and `officialText`; its badge has the kit's plain look until the board rules one. **Left for slice 11**: a character's file and code take `rip` without a new version until a character can be an Arcanist |
| 7 | Move flow: Look at me and +, Run for his life and +, Mystical barrier | built 2026-12-09. Look at me: an attack drawn is noted as the move's target is settled (`engine/lines.ts`, after the engine's redirection), halved on `Damage`, and gives HP after the move when the steps that find an immunity or an Ability taking the move said so (`featureActionOverrides` in `engine/events.ts` wrap `hitStepTryHitEvent` and `hitStepTypeImmunity`). Run for his life starts in the Run's own event (`engine/run.ts`), halves on `Damage`; its "+" and the Mystical barrier keep a target from a move in the hit loop, with the downed (`keptFromMove`, called by `engine/agony.ts`), so that Brick Break's own breaking of screens never runs. The barrier's move deals 1 a hit (`Damage`) and its other effects are stopped where the engine asks (`ModifySecondaries`, `SetStatus`, `TryAddVolatile`, `TryBoost`, `TakeItem`). Not tested: an attack drawn that misses or meets Protect (no HP given); Psychic Fangs, Raging Bull, G-Max Wind Rage (the same path as Brick Break) |
| 8 | Heals: Lifeline and +, Life remnants, Fountain of life | built 2026-12-09 (`engine/features/lifekeeper.ts`, `src/battle/features-lifekeeper.test.ts`). How the Lifekeeper's allies stand is noted as it is about to use a listed move (`ModifyMove`) and read once the move is over: an ally whose HP rose or whose status went has Lifeline's share, then Fountain of life acts once. That covers every listed move by what it leaves, Pain Split, Heal Bell and Purify included. Life remnants: the engine's `heal` is wrapped, and what it could not give an ally at its maximum goes above it, the amount being the engine's own (read on `TryHeal`); Life Dew and Present, which heal by a figure the engine refuses at the maximum, go through that heal instead for a Lifekeeper that has it. HP above the maximum are on the Pokémon's state (`overHp`), come off first in a wrapped `Pokemon.damage`, are told by an `overhp` event and shown with its HP (`hpShown`: 135/120, the bar full) until the board rules a look. Proven on the engine: a Wish heals the ally that took its wisher's place by Run, and Lifeline and Fountain of life act then. A Pokémon that falls loses what the features put on it in the one faint handler (`fallenWithFeatures`). Known: for a Wish, Lifeline is said before the Wish's own line. Not tested: Floral Healing, Jungle Healing, Lunar Blessing, Pollen Puff, Present, Aromatherapy, Purify (each takes a path tested through another move) |
| 9 | Limitless struggle | built 2026-12-09. A wrapped `Pokemon.getMoves` asks the engine for its moves as if each had a PP left, so that only what else holds a move back does (Disable, Taunt, a Choice item), and still says the PP they have; a wrapped `Pokemon.deductPP` lets the use of a move with none go on, and the use is paid for once the move is over (`AfterMove`): 1/8 of its maximum HP, as HP it spends (nothing waives it), down to 0. Not while Dynamaxed. Outside a fight: slice 11 (decision 682) |
| 10 | Sacrifice: contract, replay, `fight.ts`, protocol, host, playback, pop-up | built 2026-12-09. **Engine** (`engine/features/sacrifice.ts`, `questions.ts`; `src/battle/sacrifice.test.ts`): a Pokémon that falls or dies is noted in the faint handler and looked at once the action that felled it is over (the wrapped `runAction`); the Lifekeepers that may sacrifice are asked the fastest first; with no answer the round stops (`SacrificeQuestion`), `resolveRound` returns what was played up to there with `ask` and `paused`, and puts the engine's fight back as it stood before the round (a copy taken only when a fight has a Sacrifice); resolved again with `answers`, the round is played from its start and hands out only what was not told. Each answer is held to its question and to its place in the round. Proven: over 24 seeded fights with three Lifekeepers, stopped-and-replayed equals played in one go, in everything a save holds but the engine's clock lines. **Table** (`fight.ts`): `Fight.asking` keeps the question and how everyone stood; everything but the answer is refused (`asking`); no timer runs; the views show the question's moment and no choice; the answer is the Lifekeeper's player's, or the game master's for a player away; a round is told in parts (`PlayedRound.part`), and the playback is keyed by round and part. **Protocol**: the intent `sacrifice`, `playerFight.asking`, `playedRound.part` (the session's version rises at slice 11). **Screen**: the kit's `Popup` over the bottom screen of the seat that answers, YES and NO with NO put forward, once the part is told; the others read that the Lifekeeper is deciding. Words are proposals (`SACRIFICE_PROPOSALS`). Not tested in a browser: the pop-up itself (no character has a class before slice 11); not on the board yet |
| 11 | The switch in the domain: `rules.classes`, `character.class`, moves and items by class, Training season's budgets, the Pokémon offered, checks, versions and migrations, Rank; `roles.ts` and its users deleted | **Built 2026-12-09.** Rules have `classes` (`src/shared/schema/rules.ts`: `rulesUpToDate(rules, age)`, `classesAfterRoles`, `ROLES_BEFORE`); a character has `class?` (schema 9), a campaign is of schema 5 and its enemies have a `rank` (`campaignFromOlder`); codes `dnr5` (class mask, one more field) and `dnc7` (class, one more field); session 14, adapter 6. Budgets are a Pokémon's by level and class (`Grown`, `featuresOf`, `trainingSeasonOf`, `baseStatsWith` in `src/game-rules/classes.ts`; `tvBudget(grown)`, `gainedPoints(grown)` and their users). `src/domain/open-moves.ts` (was `campaign-moves.ts`: `movesOpenFor(species, level, rules, { class, sketched })`), `starting-items.ts` (was `item-packs.ts`), `class-choice.ts` (`classesOpenFor`, `classProblem`, `isOfferedByClasses`, `speciesOfferedByClasses`), `formsToMake` in `pokemon-now.ts`; `checkCreation` judges the class and the items; `statsOf` has Enraged's Attack; `move-use.ts` has Limitless struggle outside a fight, a use that would take the last HP refused until ruled. Creation's steps are Pokémon, Class, Identity, Combat, Training, Moves, Review (`draft.ts`: `class`, `classesOffered`, `fitted`, `draftGrown`); `ClassStep.tsx` in the Items step's place, working, without the features and the "i" yet; the ROLES key, `RolePicker.tsx`, `ItemsStep.tsx` and `src/game-rules/roles.ts` deleted; `ClassBadge` in `RoleBadge`'s place; the game master's row picks classes; an enemy's key says Rank; a character's features go to its fights (`fight-setup.ts`). The classes' words outside a fight are proposals in `src/features/classes/proposals.ts`, reached through `classWords` (`class-text.ts`): `src/i18n` is untouched. Browser tests: `takeClass` in `tests/e2e/creating.ts`, two new tests in `creation.spec.ts`. |
| 12 | Screens: the Class step, the Moves step, CLASSES and the filters, Rank, the sheet, the session's den; the browser tests rewritten (`tests/e2e/creating.ts`, `creation.spec.ts`) | **Begun 2026-12-09.** Done: the Class step (closed classes dimmed with what they lack; INSPECT is the class's page, its five features with their level and what each does, the moves it opens, its items; the "i"); the Moves step without ROLES, a class's opened moves marked with its badge in the list; the game master's CLASSES row; Rank on the enemy's page; the browser tests of creation. What each feature does, in words, is proposed in `FEATURE_ABOUT` (`src/features/classes/proposals.ts`). The sheet has a Class tab after its profile (`src/features/sheet/ClassTab.tsx`: its class's five features, lit once had, with their level and what each does). `tests/e2e/classes.spec.ts` plays a Sacrifice through the screens: a level-75 Lifekeeper is asked, answers YES, the ally is back. **Shipped from here by decision 666.** Left for later: the class's mark at the left of a name in the session's den, the filter "can be a <class>" in creation's Pokédex and on the campaign's Pokémon tab, the stories for the board. |
| 13 | **Checkpoint on the board**, the owner's. Then the words into the dictionaries, `DESIGN.md`, the rule files, the last `pnpm verify` | |

## Verification

- `pnpm verify` after each slice, nothing else running, the other sessions told first.
- A test against the real engine for each feature (`src/battle/test-kit.ts`), on exact HP and log lines; the features of chance over a fixed list of seeds; snapshot and restore with each feature's state. A point not ruled is an `it.todo`, never an invented assertion.
- Asleep: the recorded fights of slice 1 never change; a combatant with no feature has today's state, key for key.
- Sacrifice: seeded fights where the round stopped, asked and played again equals one call given every answer, in log, views and random state.
- Old files: the pins of slice 1 read as decisions 629 to 631 say.
- Screens: stories at 412 px and 320 px, both languages, reduced motion; the browser tests make a character with a class, join, and see a feature act; creation's wheel of campaigns photographed in both builds and compared byte for byte (decision 596).
- Proven on the engine before relied on: Wish healing an ally after a Run; Hospitality at a fight's start.

## Risks

1. A handler of the same priority as an engine's, or a wrapper that leaks, moves the random numbers of fights without features. Held by priority −0.5, wrappers that pass through, slice 1's recorded fights.
2. Sacrifice plays again differently from what was shown. Held by the sweep, a check of each answer's place in the round, every other command refused while asking.
3. About thirty more engine functions relied on. Held by tripwires.
4. Three sessions on one tree: `DECISIONS.md`, `en.ts`, `fr.ts`, `kit.css`, `tokens.css` and the git index are shared. Decision numbers 610 to 669 are this work's; `git diff --cached` before any commit; own hunks only.
5. Thirty-five features in one go. Held by slices that each end green, and by telling the owner what the engine cannot do as ruled instead of working around it.
