# The campaigns rework — plan

**Status:** approved by the owner on 2026-12-08 (decisions 572 to 592 in [`DECISIONS.md`](../DECISIONS.md)); being built. The table of slices below says how far.
**Builds on:** the Pokédex of creation (decisions 286 to 309), the session remade (357 to 377), the 2.5D scene (484 to 558), the roles (310 to 320).
**Not in it:** the roles' own rework (one role a player), which comes later and apart. Its one seam is `startingItems` / `startingSets` in `src/domain/item-packs.ts`.

Nothing here is a ruling but what cites a decision. What is marked **to ask** is the owner's to decide on the board: ask, do not pick.

## What the owner ruled

| Decision | What |
|---|---|
| 572 | Campaigns keep the den, which rages; a carousel of campaigns (icon, name), "+ New" last; BACK, NEW, IMPORT, HOST |
| 573 | A campaign's look: icon (an item's, a Pokémon's icon or its sprite), cutscene, scene; the cutscene and the name come on preselect and on a player's choice of character, and go on approval |
| 574 | Cutscenes are the Pokéwood panels without people, cut into `public/campaign-cutscenes.png` (the fifth picture kept) |
| 575 | The Pokédex also holds a campaign's pages and an encounter's (widens 377) |
| 576 | A new campaign: Infos, Pokémon, Character, Objects; all but the name has a default |
| 577 | The playable Pokémon are what the filters leave; HANDPICK narrows (ALL, NONE, OK) |
| 578 | No common moves, move groups or item lots; objects given to everyone with the role's pack |
| 579 | Campaigns made before lose them at once, in every version |
| 580 | A new character may hold any holdable item it receives |
| 581 | A campaign's sheet: session keys (HOST, COPY THE LINK, SAVE, EDIT, DELETE), encounters, QR code on the bottom screen |
| 582 | An encounter: name, place and hour; Bag; Pokémon. An enemy is made through creation's steps |
| 583 | Hosting looks as the players' session; a join request is an event that asks yes or no |
| 584 | A campaign is imported on the den, in the campaigns' look |
| 585 | A cutscene sits at the edge or the corner of the screen it was drawn for (its sides without a black border), and slides in from that side |
| 586 | The nine borderline panels are cutscenes too: 35 in all |
| 587 | The den rages in its fury, its light wider and stronger, with swirls like a vortex |
| 588 | A key that goes through its options is a bar with pips |
| 589 | A campaign's name is in white on a slanted band of ink (replaced by 592) |
| 590 | The den rages as built |
| 591 | The raging den's bolts are heard: thunder at each |
| 592 | A campaign's title is in the manner of Persona 5 and of neo-brutalism: stacked slanted bars, the first red, shot in from either side |
| 593 | Checkpoint B: the screens as built on the board, their readings, their words and their icons ("go on continue it's all perfect") |
| 594 | A campaign may have several cutscenes, picked several at once ("could we add multi select on cutscenes to allow multiple ones") |
| 595 | Several cutscenes as built; a campaign's page keeps showing its place as it is built ("perfect, continue") |
| 596 | Creation's wheel of campaigns stays as it is, with no campaign's icon ("keep it as of today, i didn't say you should change character creation") |
| 597 | The den is seen turning to its rage when the campaigns are opened from the home ("there is no raging motion when comming from main menu to compaign") |
| 598 | The campaigns' keys are BACK, HOST in red, NEW and IMPORT ("bottom buttons in campaign should be like that: BACK, HOST in red, New, Import") |
| 599 | Ending a session leads back to the campaigns' carousel, not to the campaign's sheet ("it should take you back to session selection not section fiche") |
| 600 | A campaign with no icon shows the unknown Pokémon's question mark ("the question mark thing", "not the loading ball") |
| 601 | Removing a campaign is asked in the popup, YES or NO ("we should reuse the modal component with yes no") |
| 602 | The generations chosen for a campaign are open to its players, on a campaign made before too ("it only allows players to select gen 1 pokémons, even when i select myself all gens") |

The readings approved with the plan are in `DECISIONS.md` 2.2, "Raised by the campaigns rework".

## To ask, on the board

1. **Checkpoint A** (after pass 2), on the board under To decide / The campaigns' look: the panels kept, numbered (and the nine left out that are the owner's to say); how the name is drawn (three); how the den rages (three); the look of a key that goes through its options (two); the QR code's size on the bottom screen; the cutscenes' names in English and French. How a cutscene comes and goes was settled meanwhile (decision 585).
2. **Checkpoint B** (after pass 3, before anything is wired): every screen photographed at 320 and 412 px, in English and French; every new word, kept in the stories' `proposals.ts` until approved. Two are in the dictionaries already, for the Objects row the old page has meanwhile: "Objects" / "Objets" (`campaigns.rules.items`) and its hint (`campaigns.itemsHint`).

## Design

### Data

| File | Change |
|---|---|
| `src/shared/schema/look.ts` (new) | `campaignIcon`: `{kind:'item',item}`, `{kind:'pokemon',species}` or `{kind:'sprite',species}`; `campaignLook = { icon?, cutscene?, scene }`; `DEFAULT_LOOK = { scene: 'forest' }`. `assetName` moves from `encounter.ts` to `common.ts`. |
| `src/shared/schema/species-choice.ts` (new) | `choiceFilters = { generations, stage, legendary, statTotal?, types }`; `speciesChoice = { filters, handpick? }`. The editor's memory: the rules keep the species. |
| `src/shared/schema/rules.ts` | Without `commonMoves`, `moveGroups`, `itemPacks` and the refine. With `items` (100 kinds, 1 to 99 of each). `rulesUpToDate()` brings older rules up to date. |
| `src/shared/schema/campaign.ts` | Version 4: `look`, `speciesChoice?`. |
| `src/shared/schema/character.ts` | Version 8: the rules a character carries are brought up to date. |
| `src/shared/codec/codes.ts` | Creation codes of format 4: the items, the look. `invitation.look?`, `invitationOf()`. Formats 1 to 3 still read. |
| `src/shared/protocol/session.ts` | Version 12. |
| `src/domain/species-choice.ts` (new) | `speciesFiltered`, `speciesChosen`, `tidyChoice`, `speciesChoiceFor` (a campaign made before reopens on exactly its species). |
| `src/domain/item-packs.ts` | The packs offered are the roles', each with the campaign's objects; `startingItems`, `startingSets`. |
| `src/features/campaigns/campaign-draft.ts` (new) | Replaces `rules-draft.ts`: defaults for all but the name; gaps `name` and `species`. |
| `src/features/encounters/encounter-draft.ts` | `newEncounter(place)`; the reducers of an enemy made through creation's steps. |

What was made before is read and brought up to date in memory, and written anew at its next save: campaigns of versions 1 to 3, characters of versions 1 to 7, creation codes of formats 1 to 3. An app of before reading something of after says it is of a newer version. Two devices of different session versions both say to update.

### Kit

- Moved, behaving as before: `FilterWheel` into `src/ui/dex/`; `LookBar` out of `MovePicker`; `PickRow` and `FreshRow` out of `CampaignStep`; `KeyList` out of `ShareTab`; `chrome.tsx` out of `Creation.tsx`; `HeldItemWheel` out of `ItemsStep`; `EncounterRow.tsx`; `PAGE_WHEEL`.
- Added: `BarKey`, `CycleKey`, `StepperBox disabled`, `FilterWheel layout="beside"`, `WheelPage` (with `PlaceWheel` on it), a `fresh` tone on `OptionCarousel` and `PickStrip`.
- New: `CampaignCutIn` (`src/ui/campaign-cut-in.tsx`, its numbers in `cut-in.ts`), `CampaignIconPicture`, the den's light `'rage'` (`DenRage`, the storm's `RAGE`).
- `scripts/assets/cut-campaign-cutscenes.ts` cuts the panels kept; they are listed in `CAMPAIGN_CUTSCENES` (`src/data/cutscenes.ts`), each with the side of the screen it sits at and an id that is never reused.

No new selector: every choice is a `Wheel`, a `FilterWheel`, a `WheelPage`, a `Tray` or a `StepperBox`.

### Screens

| Screen | Top | Bottom |
|---|---|---|
| The campaigns, `/campaigns` | The den, raging; the cutscene and name of the one shown | The den's inside: `OptionCarousel`, `PickStrip`; BACK, HOST in red, NEW, IMPORT (decision 598) |
| Import, `/campaigns/import` | The same den; the campaign found comes in | FILE, then the campaign found with its verdict |
| New or changed, `/campaigns/new`, `/campaigns/:id/edit` | The campaign's scene, its cutscene and name | Tabs Infos, Pokémon, Character, Objects; FINISH or SAVE |
| A campaign's sheet, `/campaigns/:id` | The same | Tabs play, encounters, code |
| An encounter, `/campaigns/:id/encounters/…` | Its place, hour and weather; the enemy looked at | Tabs infos, bag, pokemon |
| An enemy, `?enemy=&step=` | Creation's recap | Creation's steps: species, identity (its level), combat, training, moves (PP Ups), fight |
| Hosting, `/campaigns/:id/session` | The den: the burst, then the party round it, the code over it | The flood, then the hub: events (who asks to come in, the fight under way), options (ENCOUNTERS, PARTY, MUSIC, INVITE, CAMPAIGN, END SESSION) |
| A player choosing a character | The campaign's cutscene and name on the den, gone when let in | As before |

## What exists today, and where it goes

Every line of today's screens, so that nothing is lost. Ticked as each was wired (pass 4, 2026-12-09): "yes", with what differs from the plan said beside it.

| Today | After | Done |
|---|---|---|
| **The list**: title, hint, empty text | The carousel | yes; the hint and the empty text are gone: with none, the green "+ New" is all the carousel has |
| A row: name, "Rules version N · M Pokémon", opens it | A carousel entry, with its hint | yes |
| An entry that cannot be read | A carousel entry that opens `CampaignUnavailable` | yes |
| BACK, IMPORT, NEW | The carousel's keys, with HOST | yes |
| **The editor**: name | Infos | yes; who sees it is behind the (i) |
| Species: search by name | The handpick's search | yes |
| Species: generation, stage, legendary, total, type | The Pokémon tab; generation and type take several | yes |
| Species: one Pokémon ticked; its types and total | The handpick's lamp and what it says | yes, with its types; its total is not said there |
| "X of Y playable · Z shown" | The Pokémon tab's line; the handpick's title | yes: how many are playable beside the keys, "N of M" on the handpick's foot |
| KEEP ONLY THE SHOWN, ADD THE SHOWN, REMOVE THE SHOWN | Gone (decision 577); ALL and NONE in the handpick | yes |
| Starting level, Pokédollars | Character | yes |
| Natures, where moves come from | Character, with defaults (decision 576) | yes |
| Roles, ALL ON / ALL OFF, each role's moves and pack | The ROLES tray, ALL / NONE, what each says | yes |
| Common moves, move groups, item packs | Gone (decision 578) | yes |
| The rule on forms | Character | yes |
| TO CHOOSE, TO ADD, TO FIX on rows | On the keys and the wheels' rows; gaps on the foot's line | what is still to set is said on the foot's line (a name, a Pokémon, TO FIX); on an encounter's line, for the enemy in the middle |
| "Changes not saved yet.", SAVE THE RULES, a write refused | The foot's line and its go key | yes: FINISH or SAVE; a write refused is said in a popup |
| A rule changed adds a version; the name alone does not | As before (`campaign-draft.ts`) | yes |
| BACK and "Leave without saving?" | The bar's arrow and a `Popup` | yes, and for the browser's own way back |
| `?rule=` closed by Back | `?pick=` closed by Back | no: tabs, wheels and trays are the page's own, as a sheet's are; the browser's Back leaves the page, asking first with changes |
| `?for=character` (creation's "+ New") | Kept | yes |
| Top: three Pokémon | The campaign's scene | yes |
| Top: the link's QR code | The sheet's code tab, on the bottom screen | yes, 134 DS pixels |
| HOST A SESSION, BACK TO THE SESSION (code) | The sheet's play tab; HOST on the carousel | yes |
| ENCOUNTERS and how many | The sheet's encounters tab | yes; `/campaigns/<id>/encounters` leads there |
| "Creation link · Rules version N", its hint, the link | The code tab | yes |
| COPY THE LINK, copied or not | The play tab | yes |
| SAVE ITS FILE, REMOVE FROM THIS DEVICE | The play tab (SAVE, DELETE) | yes: SAVE ITS FILE, REMOVE |
| "Too long for a QR code" | The code tab | yes |
| **Import**: the file, the verdicts, ADD IT, REPLACE, KEEP | On the den (decision 584) | yes |
| **Removal**: the warning, SAVE ITS FILE, KEEP IT, REMOVE | As before | yes, unchanged; since decision 601 a popup over the sheet (`RemoveCampaignPopup`): the warning, YES, NO; SAVE ITS FILE is the sheet's key above it |
| **A campaign that cannot be shown**: missing, unreadable, its file, its removal | As before, for `/edit` too | yes |
| **The encounters**: rows, empty text, NEW, BACK | The sheet's encounters tab; `EncounterRow` kept for the hub | yes; `EncounterWheel` is what the sheet and the hub share, `EncounterRow` is gone |
| **An encounter**: name, hint | infos | yes; the hint behind the (i) |
| "Enemies: n of 6", the rows and their tags | The pokemon tab's wheel and line | yes |
| ADD AN ENEMY, off at six | The "+ New" row | yes: the row is gone once six stand |
| Place, hour, the light said, weather and its asterisk | infos; `PlaceWheel`; a weather tray | yes; the weather on a wheel of its own, as the place |
| The Bag, "Empty / n kinds", TO FIX | bag | yes |
| Pokédollars for each participant; the EXP note | The pokemon tab | yes; the EXP note behind the (i) of infos |
| SAVE THE ENCOUNTER, a write refused, what `checkEncounter` finds | The foot | yes: SAVE; a write refused in a popup |
| REMOVE THIS ENCOUNTER and its question | A foot key and a `Popup` | yes: a red key of infos, and a popup |
| The leave guard; back to the session it was opened from | A `Popup`; `location.state.back` | yes |
| Top: the line-up, the scene, an enemy's build | The scene with the enemy looked at; creation's recap | yes |
| **An enemy**: species, search, generation, forms and fused forms | Creation's species step | yes |
| Level and its hint | The identity step | yes; the hint behind the (i) |
| Name, gender and its shares | The identity step | yes, as creation shows them: the shares of each sex are not said |
| Nature and the neutral note | The training step | yes |
| Ability, the hidden mark | The combat step | yes |
| TV and its budget | The training step | yes |
| Moves, up to six | The moves step | yes |
| PP Ups, a fixed PP | The moves step's tray | yes: a move's PP under its box; a move whose PP is fixed has its box off, its sentence gone |
| Held item, HOLD NOTHING, search | The fight step's tray | yes: NOTHING first on the wheel |
| Starts as, one that cannot be, its note | The fight step | yes; the note behind the (i) |
| Class and what it pays; at 0 HP | The fight step | yes |
| MOVE LEFT, MOVE RIGHT, REMOVE THIS ENEMY | The pokemon tab | yes |
| **Hosting**: the code, its QR code, the campaign's name | The code over the den; INVITE | yes |
| COPY THE LINK | INVITE | yes |
| Who asks to come in, LET IN, REFUSE, two copies, the party full | Events and their question | yes; two copies on the den |
| The party: present or away, resting; REST, GIVE OR TAKE, FORMS, REMOVE FROM THE SESSION | PARTY | yes |
| A fight kept that cannot go on: RESTART, END | An event and its question | yes |
| BACK TO THE FIGHT | An event | yes |
| The encounters: LAUNCH, PREPARE, NEW ENCOUNTER, launching, why not | ENCOUNTERS | yes |
| The line's state, what was not kept, what was just done | The hub's line | yes, where the events are: said only while no event is shown |
| BACK, MUSIC, END THE SESSION and its question | CAMPAIGN, MUSIC, END SESSION | yes |

## Slices

Each ends on `pnpm verify`. Nothing is committed until the owner asks; files are staged by name.

| # | Slice | State |
|---|---|---|
| 1.1 | The decisions written; this plan | done 2026-12-08 |
| 1.2 | Today pinned: a `dnr3` code, a v3 campaign, a v7 character, a `dnc6` code (`src/shared/compat.test.ts`) | done 2026-12-08 |
| 1.3 | The look and the species choice (schemas, `src/domain/species-choice.ts`) | done 2026-12-08 |
| 1.4 | The rules changed end to end: schemas, what is made before brought up to date, starting items, codes of format 4, session 12; `campaign-draft.ts` in place of `rules-draft.ts`; the old editor on it, without its three rows, with an Objects row meanwhile | done 2026-12-08; the old editor gone on 2026-12-09 (slice 4.2) |
| 1.5 | The encounter's reducers: moved to slice 3.4, where the enemy's steps use them | |
| 2.1 | The kit's moves: done with the screen that needs each, in pass 3 | |
| 2.2 | The kit's additions: `BarKey` and `CycleKey` built 2026-12-08; the rest with the screen that needs each | |
| 2.3 | The cutscenes cut (35 panels, decision 586); `CampaignCutIn`, each panel at its side of the screen (decision 585) | built 2026-12-08 |
| 2.4 | The den's rage (decisions 587, 590 and 591: the fury, a wider light, the vortex of `den-vortex.tsx`, thunder) | done 2026-12-08 |
| 2.5 | **Checkpoint A**: the panels (586), the rage (587, 590, 591), the cycling key (588), the name's lettering (589). Left to ask: whether the QR code reads on the bottom screen | done 2026-12-08 |
| 3.1 | The carousel and the import, on the board | the carousel built 2026-12-08 (`CampaignSelection`, `CampaignIconPicture`, `src/domain/campaign-look.ts`; Screens / Campaigns on the board); the import built 2026-12-08 (`CampaignImport`, the small sheet's `figures` face; photographed at 320 and 412 px in both languages, every case). Not wired |
| 3.2 | A campaign being made, on the board | built 2026-12-08: `CampaignSetup` (tabs `SetupInfos`, `SetupPokemon`, `SetupCharacter`, `SetupObjects`; `Handpick`, `IconWheel`, `CutsceneWheel`, `CampaignScene`), words in `setup-words.ts` with proposals in `campaign-proposals.ts`; kit: `WheelPage` (`PlaceWheel` refitted on it), `PickTray`, `FilterWheel` moved to `src/ui/dex`, `StepperBox disabled`, `src/features/pickers/StacksWheel`; domain: `isHandpicked`, `withHandpicked`, `withStatTotal`, `iconsOffered`, `lookOf`, `withCount`. Stories: Screens / Campaigns ("A new campaign", "A campaign being changed"), Components / Pokédex ("Choosing on a wheel"), Components / Pickers. Photographed at 412 px in both languages and 320 px in French. Not wired |
| 3.3 | A campaign's sheet, on the board | built 2026-12-08: `CampaignDex` (tabs play, encounters, code; `CAMPAIGN_SHEET_ICONS`), `FreshRow` in `src/ui/dex` (creation's campaign wheel refitted on it), words `CampaignDexWords` with proposals. Stories: Screens / Campaigns ("A campaign's sheet", "… with no encounter yet"). Photographed at 412 px in English and 320 px in French. `KeyList` was not needed: the first tab's keys are large keys two by two, what each does behind the (i). Not wired |
| 3.4 | An encounter and an enemy's steps, on the board | built 2026-12-08: `EncounterDex` (tabs infos, bag, line; `ENCOUNTER_TAB_ICONS`), `EnemySteps` (creation's `SpeciesStep`, `CombatStep`, `TrainingStep`, `MovesStep` with its seams `lead` and `covered`; its own identity step on `IdentityTop`, extracted from `IdentityStep`; `EnemyFightStep`), `enemy-recap.ts` (`Recap.enemy`: the recap screen says an enemy's class, start and 0 HP where a character has EXP and attributes), `encounter-draft.ts` (`encounterAfter`, `EncounterAction`, `ENEMY_STEPS`, `enemyStepStates`, `newEncounter`, `hasChanges` against what it began as), `.dn-dex-keys` in the kit. Stories: Screens / Encounters ("An encounter, in the Pokédex", "A new encounter, in the Pokédex"). Photographed at 412 px in English and 320 px in French. Not wired: the old `EncounterEditor` still runs the app |
| 3.5 | The game master's hub and the cutscene in the players' room, on the board. **Checkpoint B** | built 2026-12-08: `HostHub` (the den with the party and the join code; `SessionHub` with events for a fight under way, a fight left open and each player asking; pages ENCOUNTERS on `EncounterWheel`, PARTY, INVITE; a plain request in a `Popup`, two differing copies on the den as an import tells them; END THE SESSION asks), same props as `HostScreen` plus its words; `EncounterWheel` shared with the campaign's sheet. The cut-in is in `JoinSession`'s room, live already (it only shows). Stories: Screens / Session ("The game master's hub", "Join" on `choosing`). Photographed at 412 px in English. Not built: the burst and the red den while the relay is reached (the line is said in the events' place); to judge with the transitions in pass 5. The hub is not wired: `HostScreen` still runs the app. **Checkpoint B is the owner's now** |
| 4.1 | Encounters wired; their old files gone; browser tests | done 2026-12-09: `EncounterPage` on `EncounterDex` (the unsaved guard answered by its popup); `EncounterEditor`, `EncounterList`, `Enemy*.tsx`, `BuildPreview` deleted; `encounter.spec.ts` rewritten |
| 4.2 | Campaigns wired (`/edit` new, `/encounters` sent to the tab); their old files gone; browser tests | done 2026-12-09: `CampaignsPage`, `CampaignSetupPage` (`/campaigns/new`, `/campaigns/<id>/edit`), `CampaignPage` (`?tab=`); `CampaignEditor`, `CampaignList`, `SpeciesRule`, `GenerationFilter`, `RolesRule`, `FormsRule`, `species-ticks` deleted; the words moved to the dictionaries (decision 593), the proposals files gone, 48 dead words taken out; `campaign.spec.ts` rewritten, helpers in `tests/e2e/creating.ts` |
| 4.3 | The import wired | done 2026-12-09: `ImportCampaignPage` on `CampaignImport`; `ImportCampaign` deleted |
| 4.4 | Hosting wired; browser tests | done 2026-12-09: `HostSessionPage` on `HostHub`; `HostScreen` deleted; helpers in `tests/e2e/hosting.ts` (`letIn`, `openEncounters`, `newEncounter`…), the session, progress, entry, loading, giant boss and accessibility specs moved to the hub |
| 4.5 | The players' room; creation's campaign wheel with icons | the room done in 3.5. Added on the owner's word (decision 594, 2026-12-09): several cutscenes a campaign (`look.cutscenes`, up to four; `PickTray most`; the cut-in draws each at its place). **Not to be done** (decision 596, 2026-12-09): the campaign's icon on creation's wheel of campaigns. It was this plan's, not the owner's; two ways were shown on the board, refused, and taken off it. The wheel is as on commit `c65e07f`, to the byte |
| 5 | Transitions judged on video, reduced motion, the documents, the measures | done 2026-12-09, in the built app at 412 px, a game master's journey of 20 stops (home, campaigns, a new campaign with two cutscenes and its four tabs, FINISH, its sheet, a new encounter, back, HOST, the hub). **Filmed**: every change of screen moves as the app's others do (the den carries on from the home to the carousel and its keys fly; stripes sweep the top screen and the Pokédex opens and shuts on the bottom one between the den and a campaign's pages; the cutscenes and the title slide in). One thing to ask: a campaign's page shows the sky and the bare ground, then its place at once (`DECISIONS.md` 2.2). **Reduced motion**: the 20 stops reached and photographed, nothing lost, no CSS or Web animation running at any of them (the 3D canvas is not counted by that check). **Documents**: `DESIGN.md`, the DA skill, `.claude/rules/frontend/18-campaign-pages.md`, `README.md`, `CREDITS.md`, `DECISIONS.md` (2.2, 3, 4). **Measures** (`DECISIONS.md` 3): the install 15,472 → 15,784 KB (+312 KB, the cutscenes' picture 277 KB of it); a campaign's page fetches the scene the first time (55 kit files, 7,479 KB, and 672 KB of code), where only a fight and an encounter's page did; the fullest creation code 232 characters, QR 49 or 57 squares a side. **Not done**: real phones, screen readers |
| 6 | After the closing report (decision 595, "perfect, continue") | built 2026-12-09: the burst while the game master's session first reaches the relay (`HostHub`: `useBurst`, the den red in the rain under it, the bottom screen `kind="flood"`, the join code over it; after 2 s it draws back and the hub says the relay is being reached). On the board: Screens / Session / "The game master's hub", the buttons above the phone |
| 7 | After the commit `db4ec7f` (decision 597, "there is no raging motion when comming from main menu to compaign") | built 2026-12-09: a den already on the screen is seen turning to its rage, and back (`title-scene.tsx`: a bolt at once, the side shafts always there and sunk until it rages; `den-vortex.tsx` under `AnimatePresence`; `vortex.ts`: `rowsRisen`, `rowsLeft`, `VORTEX.rise` and `fall`; `--dn-rage-rise`). Watched frame by frame on the dev server, with motion and with reduced motion. On the board: Components / A campaign's look / "The den raging", its first screen |
| 8 | Asked on the app the same day (decisions 598 to 602) | built 2026-12-09: the campaigns' keys in their new order, HOST red (`OptionButton play`, `.dn-option--play`); a session ended leads to `/campaigns` on its campaign (`pages-campaigns.tsx`); no icon is the unknown Pokémon's (`CampaignIconPicture`); a campaign's removal is `RemoveCampaignPopup`, on the sheet and on a campaign that cannot be read, the screen and `/campaigns/<id>/remove` gone; Pokémon picked that are whole generations are those generations (`tidyChoice`, `speciesChoiceFor`), with `campaign-draft.test.ts` and a browser test of a campaign made with the first generation alone |

## Risks

- **A character that knows a former common move is refused** (decision 579): at join, on import, on opening its sheet. Pinned by a test in slice 1.4.
- **No way back for a device**: once it keeps a campaign of version 4 or a character of version 8, an app of before lists them as of a newer version. Passes 1 to 4 go out together, between sessions.
- **The 2.5D scene loads to open a campaign**, where it loaded only for a fight. Measured in pass 5; the carousel stays on the den.
- **The wheel's traps** (`.claude/skills/denborn-da/references/components.md`): act on the row in the middle, wait for the rest for what is heavy, never lose the first of two choices made in one press.
- **French words** on the keys that go through options and on the foot's keys, at 320 px.
