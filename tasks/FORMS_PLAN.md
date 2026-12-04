# Forms — plan

**Status (2026-12-04):** the game data's forms, forms for life and of looks through evolving, forms an item or a move gives, and forms in a fight are **built**; creation's silhouette, an enemy's forms and changing a form in a session are **on the board**, awaiting the owner's rulings before they are wired (`DECISIONS.md` section 4, "The forms"). The owner asked for it on 2026-12-03 (decisions 389 to 395 in [`DECISIONS.md`](../DECISIONS.md)); rulings 421 to 435 came while building.
**Assumes:** Generations 6 to 9 are in ([`GENERATIONS_6_9_PLAN.md`](GENERATIONS_6_9_PLAN.md), decision 387). If they are not, stop and say so.
**Figures:** measured on 2026-12-03 on `@pkmn/dex` 0.10.12 and on Showdown's sprite folders, exactly for the forms of the first 649 Pokémon and roughly for the others. Measure again, for all nine generations, before relying on one.

Nothing here is a ruling but what cites a decision. What is marked **to ask** is the owner's to decide: ask, do not pick.

> **2026-12-04, before building.** Generations 6 to 9 were built after this plan (commit `30f5922`, decisions 396 to 420); where they differ from it, they win. What changed:
> - **Already there.** The one place exists: `pokemonNow(pack, species, gender)` in `src/domain/pokemon-now.ts`; it is extended, not doubled.
> - **The forms in the pack today.** `DataPack.forms` is already a union by kind: 19 `'fight'` and the 4 `'gender'` of decision 409.
> - **Settled.** The Crowned forms (412) and HP after a form with more of it inside a fight (413). Every "to ask" and "to confirm" of this plan was answered on 2026-12-04: decisions 421 to 430, and the readings of `DECISIONS.md` 2.2 confirmed.
> - **Measured again** on `@pkmn/dex` 0.10.12 over the 1,025:
>   - with an entry of their own: 157 for life, 29 that can be changed, 44 given by an item, 1 by a move, 28 brought by a fight
>   - out: 97 Mega (the Legends: Z-A ones among them), 34 Gigantamax and 2 Primal
>   - 89 more listed only as looks (`cosmeticFormes`), some of which also have an entry
>   - Section 2's table is of 2026-12-03.
> - **Owed by earlier rulings:**
>   - the ten of decision 410 get their earlier stages
>   - Battle Bond comes with Greninja's Battle Bond form (411)
>   - the Scroll of Waters (406)
>   - Alcremie's 63 looks (404, 427)
> - **Found in the build:**
>   - nothing sorts forms by kind yet but those a fight brings
>   - learnsets do not follow the engine's `learnsetParent`
>   - Drives and Memories (394) are not in the game data
>   - PokéAPI's form tables and Showdown's icon index are not pinned
> - **Order of work.** The one place comes before the game data's forms: the first increment that touches the app routes every reading of "what this character's Pokémon is" through it, with no form anywhere. The build plan of that day is kept with the owner's approval; its increments are those of section 6, in that order.

## 1. What the owner decided

| Kind of form | How it is taken | Decision |
|---|---|---|
| A form a Pokémon is **for life** (regional forms, breeds, stripes, cloaks, caps, Totems; a season, a sea, a letter) | Chosen at creation, by a silhouette in the top right corner of the frame its picture stands in. Never changed afterwards, but by evolving. | 389, 393 |
| A form that **can be changed** (Rotom's, Deoxys's, Sky Shaymin, the Therian forms, Cosplay Pikachu's costumes) | Offered at creation too, to everyone (395). Later: by an option of the session's screen while the campaign lets forms change freely, a campaign's default. Otherwise the game master sets off an event for one player, offering one form or several, "stay as it is" among them. | 389, 395 |
| A **fusion** (Kyurem's two; Necrozma's and Calyrex's) | A form that can be changed, and only with its partner in the session's party, as Mantine needs a Remoraid. | 393 |
| A form **an item gives** (Origin forms, Arceus's 17, Genesect's 4, Silvally's, Ogerpon's) | Follows the item held. An item that exists only to give a form enters the game data, "past" or not. | 389, 394 |
| A form **a move gives** (Keldeo, Resolute while it knows Secret Sword) | Follows the move. | 393 |
| A form **a fight brings** (Zen Mode, Castform's, Aegislash's) | Inside the fight, as built for decision 383. | 389, 383 |

- **In**: everything but Mega, Primal and Gigantamax, "which are coming later", and the two Let's Go starters (390). Nothing built here may make those harder to add: a Mega is a form a fight brings by an item.
- **Moves when a form changes outside a fight** (391): a move the new form cannot know is forgotten at once; the new form's own move is offered at once, into a free place or in the place of a move the player picks; nothing else changes before a rest.
- **A regional form reached by evolving an ordinary Pokémon** (392): the player picks, EVOLVE offers both.
- **A frozen Sky Shaymin** goes back to Land Forme and stays so after the fight (393).

### Read while planning, to confirm with the owner before building on them

Listed in `DECISIONS.md` section 2.2. The ones that shape the build:

1. A fused form is not offered at a player's creation: there is no party there (393 meets 395). The game master's enemy editor offers it.
2. A fusion's partner stays in the party; it is not taken in, as the Remoraid stays.
3. The Ability follows the games: the same place (first, second, hidden) in the new form's list, its first when the form has no such place. The sheet keeps the Ability chosen for the form it is for life, so going there and back loses nothing.
4. A form for life follows its species in a campaign's rules: wherever Vulpix may be created, Alolan Vulpix may. Campaign lists and creation links stay as they are.
5. A form is changed outside a fight only, never by a dead character. The game master's offer is spent once, and a fight starting takes it back, as it does a rest.
6. A form an item or a move gives is never asked of the campaign's rule: the game master already gives the items.

## 2. What the game data says

The engine's own fields sort every form. No list is kept by hand but what is out and what the owner ruled.

| The data says | Kind | Forms of the first 649 | Of 650 to 1025 (rough) |
|---|---|---|---|
| `battleOnly` | a fight brings it | 7 | 26 |
| `requiredItem` or `requiredItems`, not `battleOnly` | an item gives it | 24 | 20 |
| `requiredMove`, not `battleOnly` | a move gives it | 1 | 0 |
| `changesFrom`, none of the above | can be changed | 19 | 10 |
| none of the above | for life | 69 | 69 |
| listed in the species' `cosmeticFormes` | for life, looks only | 37 | 22 |

157 forms of the first 649, Mega, Primal, Gigantamax and the Let's Go starters left out; about 125 of the others, to be counted by the build.

What the sort does not say, found on 2026-12-03:

- **Mega cannot be told by `isMega` alone.** The forms of Legends: Z-A slip through (Meowstic-M-Mega, Magearna-Original-Mega, Tatsugiri-Curly-Mega). What is out is named in `data-sources/rulings.json`, with its decision, and the build stops on a form that is neither in nor named out.
- **Some forms for life follow the gender** (Meowstic, Indeedee, Oinkologne, Basculegion): they are not chosen, they come from the character's gender.
- **A form's HP.** No form of the first 649 that can be changed, or that an item gives, has another base HP than the form it comes from. Zygarde's 10% Forme does. **To ask** what its HP does when it changes.
- **A form a fight brings by an item** (Zacian and Zamazenta Crowned, by a Rusted Sword or Shield): `fightForms()` leaves out forms an item brings. **To ask**, with Mega to come in mind.
- **Evolutions.** A regional form's own line comes from the data (Alolan Vulpix into Alolan Ninetales, by an Ice Stone). Some ask for items the game data may lack (Galarica Cuff and Wreath are in). A form that only looks different evolves into the form of the same name (Burmy's cloak into Wormadam's, a sea, a season): the data lists those only on the ordinary form, so this is a general rule of the build, with rulings for what it misses. Evolutions two forms share, or that ask for a condition, stop the build until ruled, as today.
- **Moves.** Regional forms, Kyurem's and Pikachu's have a learnset of their own. Rotom's five have one move each of their own (Overheat, Hydro Pump, Blizzard, Air Slash, Leaf Storm) on top of Rotom's. Black and White Kyurem gain two each and lose Glaciate. Deoxys's, Shaymin's, the Therian and Origin forms, Arceus's, Genesect's and Keldeo's have none: they learn as the ordinary form. Follow the engine's own chain of learnsets for a form (`learnsetParent`, `getFullLearnset` in `@pkmn/sim`), with a tripwire on it; do not write another.
- **Abilities** differ for the Therian forms, Sky Shaymin, Origin Giratina and Kyurem's, each of which has one Ability only.

### Found in the engine

- **The engine does not make a form from an item or a move.** Asked for Giratina holding a Griseous Core, it plays Giratina with Altered stats; asked for Keldeo knowing Secret Sword, plain Keldeo. Asked for the form by name, it plays the form. So Denborn works the form out and hands the engine its name.
- **Arceus's type follows its plate** whatever name it is given; its picture needs the form.
- **A form's item holds.** Knock Off does not take the Griseous Core from Origin Giratina, and Trick fails on Arceus's plate, when the engine was given the form's name.
- **Galarian Darmanitan** takes Zen Mode by `-formechange`, as the ordinary one: a form a fight brings has to be found from the form it comes from, not only from a species.
- **A frozen Sky Shaymin** was not reproduced by the probe (the freeze did not land): force the status in a test, and check what line the engine writes.

## 3. Artwork, icons and names

- **Battle sprites.** Of the 157 forms of the first 649, Showdown has an animated Gen 5 sprite from both sides of 115, its 3D-style one only of 38 (the Galarian, Hisuian and Paldean forms mostly; 14 of them have a Gen 5 front and no back), and only a still picture of 4 (Pikachu Libre, the World Cap, Spiky-eared Pichu, Palkia's Origin form). The pack of decision 388 has forms as `<NAME>_<number>` (607 fronts with a suffix, females among them). **To confirm**: the same order of sources as for a Pokémon of Generations 6 to 9 (Showdown's animated Gen 5 sprite, then the pack's, then a still).
- **The pack numbers forms as Pokémon Essentials does.** Which number is which form is in Essentials' own data, not in the pack: find that table, pin it, and stop the build on a form it does not have. Never guess a number.
- **A sprite's file** is told by the game data (`spriteFile`, decision 383). Showdown's name for a form's file is the species' id, a hyphen, the form's id (`tauros-paldeablaze`, `unown-exclamation`); the lock records what exists.
- **Icons.** `pokemonIconCell(num)` in `src/data/sprites.ts` finds a cell by Pokédex number. A form's cell is in Showdown's own table, `BattlePokemonIconIndexes` in `play.pokemonshowdown.com/js/battle-dex-data.js` (`vulpixalola: 1032+124`). Pin that file by checksum with the artwork, and write each form's cell into the game data; nothing is fetched while the app runs.
- **Names in French.** The pinned PokéAPI commit has `pokemon_forms.csv` and `pokemon_form_names.csv`, not yet among the tables the build pins: "Goupix d'Alola", "Motisma Lavage", "Boréas Totémique", "Kyurem Noir". PokéAPI's identifiers are not the engine's (`tauros-paldea-blaze-breed`, `darmanitan-galar-standard`): map them in the build with a short table of exceptions, and report a form left with its English name, as descriptions are today.

## 4. Design

Mine to make, to be recorded in `DECISIONS.md` section 3 with what each was chosen over once built.

- **Words.** A *species* is a Pokédex entry: a row of the wheel, a line of a campaign's list, a bit of a creation link. A *form* is one of the ways a Pokémon of that species can be. *The Pokémon as it is* is what every screen and the engine need: its types, stats, Abilities, moves, evolutions, picture.
- **A form is a field beside the species, not a species.** A creation link's mask is one bit a Pokédex number (`src/shared/codec/species-mask.ts`), and a campaign lists species: forms as species would break both, and every count of "the Pokémon of the game data". Chosen over giving each form an entry of `pack.species`.
- **Game data.** `pack.species` stays as it is. `DataPack.forms` (`src/data/types.ts`, today the six forms a fight brings) holds every form: its kind, the form or species it comes from, its names, types, base stats, Abilities, genders, learnset, evolutions, sprite, icon, and what it asks for (an item, a move, an Ability, a partner). Built by `scripts/data/lib/forms.ts` from the engine's fields, with `rulings.json` for what is out and what was ruled, checked both ways as evolutions are.
- **What a character keeps.** `form`, only for a form it is for life or was changed into. A form an item, a move or a fight gives is never kept: it is worked out. One more optional field of the character (`src/shared/schema/character.ts`, the next schema version), of its code (`src/shared/codec/codes.ts`, the next format, added as `sketched` was) and of an enemy (`src/shared/schema/encounter.ts`). Older ones open with no form.
- **One place answers "what is this Pokémon now".** A module of the domain takes the game data and a character (its species, form, held item, moves) and gives a record shaped as `SpeciesData`, and its Ability in that form. About 63 places read `pack.species[…]` outside tests and stories (`src/features/session` 11, `creation` 8, `sheet` 7, `encounters` 7, `battle` 6, the domain 14, ten elsewhere): each one that means "this character's Pokémon" asks the module instead. Do it first, with no form anywhere yet and every test unchanged; then make the direct reading hard to write (a lint rule).
- **Evolving.** An evolution names the form it gives beside the species (`Evolution` in `src/data/types.ts`), and `evolved()` in `src/domain/evolution.ts` sets both.
- **The engine.** `src/battle/denborn-battle.ts` hands the engine the form's own name where it builds a Pokémon's set (line 128 today). `src/features/battle/fighters.ts` finds a form a fight brings from the form it comes from. A form lost for good inside a fight comes back onto the sheet with what else a fight leaves (`src/domain/after-fight.ts`).
- **Changing a form** is one operation of the domain: it checks the form can be changed, the campaign's rule or the game master's offer, the partner of a fusion in the party; it applies decision 391 to the moves. It travels as one more `sheetChange` (`src/shared/protocol/session.ts`), judged by the game master's device like the others (`sheetChanged()` in `src/features/session/host.ts`).
- **The game master's offer** is kept and told as a rest is: `resting` in the host's session and on a party member today, the forms offered beside it; one more event of the game master's (`on: 'rest'` today), one more of the hub's (`HUB_EVENTS` in `src/features/session/hub.ts`). The free way is one more of `HUB_OPTIONS`, shown only to a Pokémon that has a form to change into.
- **The campaign's rule**: whether forms change freely, yes for a new campaign and for every older one. One more rule of `src/shared/schema/rules.ts`, read from older versions as the last one added was.
- **Creation.** `src/features/creation/SpeciesStep.tsx` draws the Pokémon in `.dn-dex-showcase__stage`; the silhouette goes in its top right corner. The form joins the draft (`src/features/creation/draft.ts`) with the species; what it changes follows by itself once the draft is read through the module: the types under the picture, the Abilities, the moves offered. The enemy editor (`src/features/encounters/EnemySpecies.tsx`) gets the same.
- **Sprites kept** (decision 385): a character's forms it may take are among what its device keeps (`src/pwa/sprite-needs.ts`).

## 5. On the board before it is wired

Each is a new piece or a new state: shown in Storybook, at a phone's width and at 320 pixels, in both languages, and ruled by the owner before it ships. Every change of screen moves as a game's does; a plain fade is not one.

1. The silhouette on the frame: at rest, pressed, for a Pokémon with one other form, with three (Tauros), with 27 (Unown, where a press a form will not do), and for a Pokémon with none.
2. What a form changes under the picture as it is picked: name, types, and its number of the Pokédex staying.
3. The hub's option to change form, and the screen it opens: the forms offered, the one it has, a fusion whose partner is missing.
4. The game master's side: choosing a player, ticking the forms offered; and the player's event.
5. The moment a form changes: its motion, as an evolution has one (decision 375).
6. The move forgotten and the move offered (decision 391).
7. The campaign's rule in the rules editor.
8. A fight with a regional form, a form an item gives, and a form a fight brings of a regional form.

## 6. Work, in increments that each end with `pnpm verify` green

1. **Ask first**: the readings of section 1; Zygarde's HP; the Crowned forms; the order of sprite sources for a form; any evolution or form the build stops on.
2. **The game data's forms**: the sort, the rulings, names, icons, sprites pinned, the report's section, the fingerprint. Nothing of the app reads them yet.
3. **The one place that answers**, with no form anywhere: every reading goes through it, every test unchanged.
4. **A form for life**: the character's field and its versions; what is legal for it; sheet, lists, plain, fights; evolving with forms; sprites kept.
5. **Creation's silhouette** and the enemy editor, after the board.
6. **Forms an item or a move gives**: worked out, drawn, handed to the engine; the items of decision 394 into the game data.
7. **Fights**: forms on the real engine, the forms a fight brings of a form, what a fight leaves for good.
8. **Changing a form in a session**: the operation, the protocol and the game master's device, the hub's option, the campaign's rule, the game master's event, after the board.
9. **Measures and documents**: the game data's size and parse time, the sprites' weight, a character's code and QR code against decision 99; `DECISIONS.md`, `DESIGN.md`, `CREDITS.md`, the rule files, dated notes in the specifications.

## 7. Verification

- `pnpm verify` after each increment, the browser tests with nothing else running.
- Tests on made-up game data for what is ours: the sort of a form by its fields, a ruling checked both ways, what a character is in each kind of form, the Ability by its place there and back, the moves forgotten and offered, a fusion with and without its partner, the campaign's rule and the game master's offer, an older character and an older campaign opening. No test asserts a fact of the games.
- On the real engine: one fight for each kind of form, compared with the unmodified engine where Denborn's rules do not differ (`src/battle/differential.test.ts`), and the engine code relied on in `src/battle/tripwires.test.ts`.
- By hand, two browsers: create an Alolan Vulpix and evolve it; evolve a Pikachu both ways; a Rotom changing form in a free campaign, then by the game master's event in one that is not; a Kyurem with and without a Zekrom beside it; a Giratina given and taken its Griseous Core; a Darmanitan of Galar in Zen Mode.
- A character file, a campaign file and a creation link made before still open.
- Nothing is committed unless the owner asks; files are staged by name.

## 8. Not in this plan

Mega, Primal and Gigantamax; Terastallization; shiny Pokémon.
