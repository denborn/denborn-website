# Roles become classes

You are picking up a new piece of work on Denborn. The roles of character creation become classes: a player picks one for their Pokémon among those it unlocks by what it can learn, the class gives its starting items, and it brings a feature at levels 5, 25, 50, 75 and 100. The owner has written six classes, their conditions and their thirty features.

Your job: record the owner's words, measure, ask what the words leave open, write a plan the owner approves, then build. The owner alone decides game rules. Where the words below do not settle a point, ask; do not fill it in.

This brief replaces the one of 2026-12-08, whose first questions the owner has answered since.

## The owner's words

Quoted as written, typos included. None of the words of 2026-12-09 is a row of `DECISIONS.md` yet: writing them there, as they are, is your first step.

**2026-12-08, the request:**

> "the gal [goal] is to remake the role systems, no more given abilities, now instead of choosing objects, player choose a role, each role is available for a mon depending of what he can learn, like if he have a physical priority move and something else then he can select striker, if he have healing pulse and something else then he can pick healer, ect... ect... each class having something to be unlocked, and player can choose within this range, and that give their starting item so we can make it a real ttrpg class system, you are allowed to make other propositions."

**2026-12-08, in decision 578:** "assume from now on that a player can only select one role, this will go live with role rework" and "each player will pick a role and only one, giving him his base items and maybe offer moves".

**2026-12-09, on what "can learn" counts and on the healer.** The owner had been shown that Heal Pulse is open to 3 species at level 5 with level-up moves, and to 38 on the whole learnset:

> "Let's do whole learnset anyway, and it should be any healing move, except moves that heal yourself (like drain and such) since it's a healer, but we can add a Vampiric Class. relist me all the classes i'll come up with features for each please"

**2026-12-09, the classes.** The owner had been told that a class open to many Pokémon overlaps the others (a Vampiric class: 480 species, 89 of the 98 healers among them):

> "It's no problem the goal is for players to be able to choose a class, if a mon has multiple availlable class then so be it, that's why the clasds features come in, they push you into a direction to help you play a certain way. you didn't gave me the prerequistes for each class you came up with so let's do that :"

```text
Lifekeeper : Given to any Mon that can learn at least one move that can heal someone else than himself (whole learnset). They also gain acces to Healing Pulse if they don't know it (don't count toward the prerequisite ofc it's just a way to allow mons that learn healing moves to not be dependant on tms or extra objects ect...)
lvl 5 Lifeline : When using a healing move on someone other than you he regain additionnal HP equal to 1/8 of his HP) - lvl 25 Life remnants : The healing of lifeline or of any healing move you use on someone other than you can now exceed their maximum hp, up to 1/8 of the max hp.
Lvl 50 Lifeline+ : Lifeline now restores 1/4 HP instead of 1/8.
Lvl 75 Sacrifice : When an ally dies or receive a fatal blow you can decide to sacrifice 50% of your max HP to revive him imediatly if he died, in any case he is healed of all the HP you sacrificed (It's exactly 50% this means it doesn't activate if below 50%, and can kill you if you are at exaclty 50%, in game it shows as a pop-up will you sacrifice yes no (in combat))
Lvl 100 Fountain of life : When using a healing move on someone other than you, the ally with the lowest health is healed for 1/8 of his Max HP.
```

```text
Bastion : Given to any Mon that can learn at least one move that can redirect damage from someone else to him self (or ability, like lavabo and shit, whole learnset ofc).
Lvl 5 Look at me : The first time each turn you redirect an attack from an ally to yourself using your Ability or a Move, this attack deals half daamge to you, if the attack's damage to you was already 0 (eitehr because of neturalizing ability or immunity) you are instead healed for 1/16 of your Maximum HP.
Lvl 25  Natural Adaptation : After getting damaged at least 3 times  in a row by a move that's type you are vulerable to (we need to better that sentence but you see what i mean), that type's damage is halved until Natural Adaptation is retriggered by another type.
Lvl 50 Pride and penance : The first time in a combat your HP drops below 50% (only triggered when current hp goes past the 50% bar, not first time receiving a blow and your final hp is below 50%, see the diff ? one sees the 50% treshold while the other one procs every combat you start below 50%) you gain buff Att, Att Spe, Def and Def Sp.
Lvl 75 Look at me+: Look at me now affect the first two attacks you redirect each turn instead of one, and the heal you may receive is now 1/8 instead of 1/16
Lvl 100 Wall of tranquility: You have double the chance to not be affected by effects such as poison, burn, paralisys ect... (do not affect agony as agony is an automatic status when getting downd)
```

```text
Warden : Given to anyone that can learn a screen (whole learnset).
Lvl 5 Screener (in both french and english) : for each screen move in your moveset (not learnset) your screen moves last one additional turn.
Lvl 25 Mirrored arena : If both Reflect and Light screen are applied on the field, or that Aurora Veil or G-Max Resonance are in effect on the field, your team gain 10% accuracy
Lvl 50 Run for his life: If you run to a teammates spot, the next damaging attack you take this turn is halved.
Lvl 75 Run for his life+ : If the halved damaging attack is a screen-removing attack, you do not take any damage, and your screens stay in place.
Lvl 100 Magical house: La premiere fois chaque combat que vous posez un écran, son effet est doublé pendant le tour de son activation.
```

```text
Striker : Have access to at least one priorty damaging attack move (whole learnset). also gain access to quick attack in all cases just like healers and heal pulse)
Lvl 5 Reveal flaw : The first time during a combat you damage a pokémon with an effective or super-effective damaging attack move, your next priority damagin move against this mon is a crtical hit
Lvl 25 Grand Oppening: When damaging someone with a priority move, the next attack this pokémon takes deals additionnal damage equal to 1/16 of his Max HP.
Lvl 50 Precision strike: Your damaging priorty mvoes have increasded critical chance (+1)
Lvl 75 Too fast for you : All your priority damaging moves have one more priority
Level 100: Reveal flaw+: Reveal flaw now triggers the first time during a combat but for each pokémon not only the first one.
```

```text
Fighter (combattant) AND Arcanist : Open to anyone
Lvl 5 (Both) Training season (in english and french) : You gain 15 TV and 15 RP Points to use.
Lvl 25 (Fighter) Second Wind : When entering a fight you are healed 1/16 of your Max HP
Lvl 50 (Fighter) Présence of Mind : Once per combat, the first time you should be affected by a status (except agony) or a stat debuff, you ignore it (works even if it should be a double stat debuf as long as it has only one source, like one move)
Lvl 75 (Fighter) Second Wind+ : Second Wind now heald 1/8 of your max HP instead of 1/16
Lvl 100 (Fighter) Limitless struggle : You can still use moves without PP but it cost 1/8 HP each time you use a move without PP.
Lvl 25 (Arcanist) Mystical energy : After using a Special or Status move you have a 5% chance to buff Att Spe by +1/
Lvl 50 (Arcanist) Rippling energy: When damagin someone doing a critical hit using a special move the pokémon gains a special status : RIP (rippled, dark blue, kind of arcany). when rippled a pokémon loses 10% accuracy and loses 1/16 health per turn
Lvl 75 (Arcanist) Mystical energy+: Chance goes up to 10% instead of 5%.
Lvl 100 (Arcanist) Mystical barrier : The first move you receive each combat see his damage reduced to 1 and doesn't give you any status, even if it's a non-damaging move (in which case you receive 0 damage but mystical barrier does disapear.
```

> "i think that's far from enough for a playtest, let's do those first and leave berserk vampire, saboteur tricketr and gambler for another time, after the class rework, they will be reintroduced later."

Two of their words: "lavabo" is Storm Drain's French name, and "Healing Pulse" is Heal Pulse.

**2026-12-09, later.** Five points had been put to them: (1) Bastion and Warden are opened no move, and few of them can use their mark at level 5; (2) "Class" is already an enemy's MINION, ELITE or BOSS; (3) the class adds TV, roleplay points and a move, and those steps come before the Items step; (4) a screen cuts about a third of the damage here, so "son effet est doublé" needs a number; (5) Sacrifice is an exception to Agony's rules and the first question asked in the middle of a round. Their answer:

```text
let's give par ici, but par ici should respect the fact it doesn't affect people not in porté, meaning if par ici is done by A it wont affect opponent C / D ect... but the thing is i find it way too powerful to just take up to 3 peoples damage, it feels like there are no strategy in that, he will just spam it with no consequences should it be a targeted move so it only takes one pkmn off creating more strategy and communications ? and let's give warden reflector and light screen. let's change enemy "Class" to Rank. let's have role be chosen right after pokémon then in any case since objects is not a choice anymore, it's tab can be changed into roles, with a preview of each role, the objects it gives (showing the additional objects of the campaign included) and the features ect...
Magical house is 2/3 instead of 1/3, is that a problem ?
5. It's fine
```

"par ici" is Follow Me's French name, "porté" is reach, and "reflector" is Reflect (decision 311 read their "Protection" the same way). On Magical house they were answered that 2/3 is no problem.

**2026-12-09, later still, on Follow Me.** They had been advised to make it targeted in this shape: the Bastion names one ally, and a foe's single-target move aimed at that ally hits the Bastion instead. They ruled another shape:

> "let's do targeted but targets one pokémon and it forces that pokémon only to target the user,"

The message ends on that comma. They were then told two things this brings: against one foe alone the aimed Follow Me is what it was, used on that foe every round; and a second attack redirected in a round, which Look at me+ counts, becomes rare.

They asked "is there a move that already does this ?", were told that none does (Spotlight is the nearest), and said:

> "so maybe it's smarter to keep move as is"

A thought, not a ruling. They were advised to keep the games' Follow Me for the playtest and judge it there. Which of the two it is was not settled when this was written.

## What the words settle

- One class a character, picked at creation; picking objects goes. The class gives the starting items.
- The role is chosen right after the Pokémon. The objects' tab becomes the roles', with a preview of each role: the objects it gives, the campaign's own among them, and its features.
- Six classes in this work: Lifekeeper, Bastion, Warden, Striker, Fighter and Arcanist. Fighter is new. Berserker, Saboteur, Trickster, Gambler and the Vampiric idea wait: "they will be reintroduced later".
- A condition counts the whole learnset, and is one mark. The "something else" of 2026-12-08 is in none of the conditions written since.
- A Pokémon that unlocks several classes chooses among them. Fighter and Arcanist are open to every Pokémon, so none is left without a class.
- A class opens moves to its characters, whatever their learnsets: Heal Pulse to a Lifekeeper, Quick Attack to a Striker, Follow Me to a Bastion, Reflect and Light Screen to a Warden. A move opened does not count toward the condition. Fighter and Arcanist open none.
- Follow Me keeps to reach: "if par ici is done by A it wont affect opponent C / D". It does already. Whether it stays the games' move or is aimed at one Pokémon is not settled: the Bastion's open point 2.
- Each class has five features, at levels 5, 25, 50, 75 and 100, as worded above. Magical house's number is ruled: a screen takes off 2/3 where it takes off 1/3. Sacrifice stands as written ("5. It's fine").
- An enemy's "Class" becomes its "Rank".

## Readings to confirm

Mine, from the words. A reading is not a ruling: put each to the owner.

- The class is kept on the character and shown. Features that come with levels need it, but the owner has not said it, and it replaces decision 310 ("it is not a class per saay", "Nothing of a role is kept on a character").
- "abilities" in the first request meant moves (French *capacités*): a role never touched an Ability, and what it gave besides items was two moves.
- "far from enough for a playtest" means these six classes are enough for a playtest.
- A character made above a feature's level has that feature from the start, as it has its level's roleplay points.
- A feature marked "+" replaces the one it names.
- Creation's steps become species, role, identity, combat, training, moves, review: the Items step is the one that becomes the role's, and it moves up.
- "2/3 instead of 1/3" is the share of the damage a screen takes off in the round it is set: the hit is a third of what it would be without the screen.
- "5. It's fine" accepts Sacrifice with its exception to Agony's rules 5 and 8 and its question in the middle of a round.
- If Follow Me is aimed: "targets one pokémon" is one foe of the user's, named as an attack's target is, and it holds for the round in which Follow Me is used, at its priority of +2.
- The features replace two lines of `tasks/V0_SPEC.md` for classes: "No invented combat stats, custom damage formulas, new Ability system, or custom co-op mechanics" and "Do not invent a cooperative skill tree in V0". The owner wrote the features, so the intent is plain; the spec is edited only on their word.

## Read first

- `DECISIONS.md`: section 1.1 ("Agony", "Actions", "Lines and reach"), rows 310 to 320 (the roles), 576 to 582 (roles, objects and enemies in the campaigns rework), the blocks "Raised by the roles" and "Raised by the campaigns rework" in section 2.2, and section 4. Row 597 was the last when this was written.
- `tasks/V0_SPEC.md`, sections 1, 3 and 5.
- Your memory: `denborn-roles-rework`, `denborn-roles` (partly out of date), `denborn-campaigns-rework`, `denborn-combat-rework`, `parallel-sessions-on-denborn`, `ask-before-rules-decisions`, `a-question-is-not-a-ruling`, `stay-in-asked-scope`, `denborn-visual-feedback`.
- The `denborn-da` skill before any screen.

## What a role is today

Checked on the tree on 2026-12-09, after commit `db4ec7f`. I name symbols, not lines; check each again before you rely on it.

- **Catalogue**: `src/game-rules/roles.ts`. Nine roles (`ROLE_IDS`: lifekeeper, bastion, berserker, warden, striker, arcanist, saboteur, trickster, gambler), each with two moves, an item to hold and a Bag. Its header sets a rule: an id is never given to other content, so that rules saved with it go on meaning what they meant.
- **Moves**: `campaignMovesFor` and `movesOpenFor` in `src/domain/campaign-moves.ts` open the two moves of every role that is on to every Pokémon. `movesOffered` in `src/features/creation/draft.ts`, `src/domain/build-check.ts`, `rest.ts` and `form-change.ts` call `movesOpenFor`.
- **Items**: `src/domain/item-packs.ts` (`packsOffered`, `startingItems`, `startingSets`) owns what a new character starts with. It takes the rules alone, no Pokémon and no class.
- **Creation**: `STEPS` in `draft.ts` is species, identity, combat, training, moves, items, review. The ROLES key of `MovesStep.tsx` opens `RolePicker.tsx`, with an "i" key (decision 318). `ItemsStep.tsx` is a wheel of the roles' packs. The draft keeps `pack`, never a role.
- **Stored**: a character has no role field (`src/shared/schema/character.ts`). A campaign's rules keep the ids of the roles that are on (`src/shared/schema/rules.ts`; every role on by default, decision 576). A creation code carries them as a bit mask in `ROLE_IDS` order (`src/shared/codec/codes.ts`).
- **The game master's screen**: the ROLES row and tray of `src/features/campaigns/SetupCharacter.tsx`, with `campaign-draft.ts`. An enemy is made through creation's steps (`src/features/encounters/EnemySteps.tsx`, decision 582).
- **Checked against the real data** by the generator (`scripts/data/lib/build.ts`, its block on the roles).
- **Shown**: `src/ui/role-badge.tsx` and the `--dn-role-<id>` tokens; the marks are still to decide on the board (`Creation.stories.tsx`). Words under `roles` in `src/i18n/en.ts` and `fr.ts`.
- **Every file that imports the roles, their moves or their packs** (grep of 2026-12-09): in `src/domain`, `build-check`, `character-check`, `form-change`, `rest`, `rules-check`, `samples`, `species-search`; in `src/features`, `campaigns/SetupCharacter`, `campaigns/campaign-draft`, `creation/ItemsStep`, `ReviewStep`, `RolePicker`, `draft`, `recap`, `Creation.stories`; `src/shared/codec/codes`, `src/shared/schema/rules`, `src/ui/role-badge`, `scripts/data/lib/build`.
- **Tested**, among others: `item-packs.test.ts`, `campaign-moves.test.ts`, `character-check.test.ts`, `draft.test.ts`, `codes.test.ts`, `src/shared/compat.test.ts`; in the browser, `tests/e2e/creation.spec.ts` and `creating.ts` (which takes the pack `role:lifekeeper`, and whose `saveNewCampaign` turns every role off).
- **Live**: the roles are on `origin/main` since November. Characters, and the enemies of saved encounters, may know a role's move their learnset does not have.

## Who unlocks what

Counted on `src/data/generated/pack.json` on 2026-12-09: base species, of 1025, whole learnset. The 477 forms are not counted. Measure again, and keep the script (see the propositions).

| Class | The mark, read as these ids | Species | Of those, the mark is usable at level 5 with level-up moves (a new campaign's defaults) |
|---|---|---|---|
| Lifekeeper | Heal Pulse, Life Dew, Floral Healing, Jungle Healing, Lunar Blessing, Pollen Puff | 98 | 13; Heal Pulse is opened to all 98 |
| Bastion | Follow Me, Rage Powder; the Abilities Lightning Rod, Storm Drain | 69 (44 by a move, 25 by an Ability, none by both) | 4 by a move, 29 counting the Ability; Follow Me is opened to all 69 |
| Warden | Reflect, Light Screen, Aurora Veil | 360 | 12; Reflect and Light Screen are opened to all 360 |
| Striker | the 18 moves of priority above 0 that are not Status moves | 520 | 171; Quick Attack is opened to all 520 |
| Fighter, Arcanist | none | 1025 | |

Of the four classes with a condition, 277 species unlock none, 496 one, 206 two, 45 three and 1 all four.

Each list is a reading. What moves each count:

- **Lifekeeper**: the six restore another Pokémon's HP when used. With Wish, Healing Wish and Lunar Dance: 155. With Present too: 164. With Heal Bell and Aromatherapy, which cure a status and restore no HP: 197. Without Pollen Puff: 68. Revival Blessing always fails in Denborn (`src/battle/engine/mod.ts`). Showdown's `heal` flag cannot make the list: it marks the moves that heal their user, Purify and Strength Sap among them, and neither Pollen Puff nor Present.
- **Bastion**: Spotlight (7 species) draws attacks to the Pokémon it is used on, not to its user. Ally Switch (167) trades places, and here targets follow the Pokémon. A species that can have the Ability counts in the 69 whether or not the character chose it.
- **Warden**: with Safeguard and Mist, 467.
- **Striker**: the 18 are Accelerock, Aqua Jet, Bide, Bullet Punch, Extreme Speed, Fake Out, Feint, First Impression, Ice Shard, Jet Punch, Mach Punch, Quick Attack, Shadow Sneak, Sucker Punch, Thunderclap, Upper Hand, Vacuum Wave, Water Shuriken. Bide has priority +1, no power, and is aimed at its user; 43 species have no other, so 477 without it. A priority that an Ability or a terrain gives (Prankster, Gale Wings, Triage, Grassy Glide) is not in the move's data.

## Facts that shape the build

1. **The pack knows little about a move.** `MoveData` (`src/data/types.ts`) has type, category, power, accuracy, PP, priority, target and a text: no flag, no effect. A species has its Abilities. So "heals another", "redirects" and "a screen" are lists of ids, each list a game rule, which the generator can check against the real data as it checks the roles' moves today.
2. **A class's move is open to that class's characters only.** Today `movesOpenFor` takes the campaign's rules and opens every role's moves to everyone. It will need the character's class, and so will everything that calls it. Taking the old roles' moves away changes what every saved character and enemy may know; decision 579 is the precedent (a character knowing a removed common move is refused at join, import and sheet).
3. **The class changes steps that come before the Items step.** Training season adds TV (the training step) and roleplay points (the identity step); Heal Pulse and Quick Attack are picked at the moves step. The pack is picked after all three today; the owner has ruled the role's step right after the Pokémon.
4. **An enemy's "Class" becomes its "Rank".** Today an enemy has a class, MINION, ELITE or BOSS (`MOB_CLASSES` in `src/game-rules/rewards.ts`, decision 133; the field `class` of `src/shared/schema/encounter.ts`; the word "Class" on the enemy's page). The owner ruled the word on screen. Its French is theirs to say. Whether the code's names and the stored field follow is yours: a saved encounter names `class`.
5. **Stored versions.** Campaign 4, character 8, session 12, creation code `dnr4`, character code `dnc6`: all in commit `db4ec7f`, which was not pushed on 2026-12-09 (`origin/main` has 3, 7, 11 and `dnr3`). A class kept on a character touches the character file, its code and the session. A role id added touches the bit mask. `compat.test.ts` pins what was written before.
6. **Budgets.** `tvBudget(level)` in `src/game-rules/training.ts` is 15 at level 5, 77 at 25, 156 at 50, 313 at 100. At level 100 the IVs are full, so 15 more TV are 60 EVs above the games' 510. Roleplay points (`src/game-rules/attributes.ts`): 265 at creation, 5 to 75 an attribute, then one a level, up to 95. `checkTraining` and `checkAttributes` take the level alone. Enemies follow the same budget.
7. **A fight today**, each of which a feature meets:
   - The engine is Showdown under the `denborn` mod (`src/battle/engine/`); `denborn-battle.ts` is the only door into it. `CombatantSetup` (`src/battle/contract.ts`) carries a level and no class.
   - A round is played whole: every action is locked, then the round resolves (`RoundInput`, `RoundResult`). Nothing asks a player a question in the middle of one (`assertChoosing`). Sacrifice's pop-up is the first.
   - Agony (section 1.1): at 0 HP a character is downed with 3 stacks; at 0 stacks it dies, for good (rule 8). "Only revival items heal it" (rule 5). A Pokémon revived mid-round sits out the rest of the round (rule 6).
   - Run is free and happens while actions are chosen; a trade with a living ally needs its consent; a dead ally's slot is taken without asking.
   - The Bag is used at priority +1, "after +2 moves like Extreme Speed".
   - Redirection goes through the engine's `RedirectTarget` event, which `lines.ts` runs. Lightning Rod and Storm Drain also make their holder immune to the move and raise its Sp. Atk.
   - Follow Me today is used on its user (`target: 'self'` in the pack, priority +2, 20 PP, as Rage Powder) and draws the single-target moves of every foe that can reach its user; spread moves still hit everyone (decision 311, proven in `src/battle/lines.test.ts`). If the owner settles on the aimed Follow Me, that row's reading and that test change with it.
   - No move of the games does what the aimed Follow Me does; the owner asked and was told so. The engine's redirections (`@pkmn/sim` 0.10.12, read 2026-12-09): Follow Me, Rage Powder and Spotlight draw the foes of the Pokémon that has the effect (`onFoeRedirectTarget`); Lightning Rod and Storm Drain draw by type (`onAnyRedirectTarget`); Counter, Mirror Coat and Sky Drop turn their own user's move (`onRedirectTarget`), which is the shape of handler an effect put on the named foe would take. Spotlight is the nearest in what it asks of a player: aimed at one Pokémon, which then draws its own foes' moves. It is in the pack (7 species) and marked as a past move by the engine.
   - Two foes are in reach of each other both ways (`src/game-rules/reach.ts`: `|x₁ − x₂| ≤ 1`), but a move of target `any` reaches every foe.
   - The game master may give an enemy extra moves in a round (`extraMoves` of `RoundInput`).
   - A screen lasts 5 turns, 8 with Light Clay (the item the Warden's pack holds today). It takes off a third of the damage in every Denborn fight, one against one included: the format is `doubles` (`format.ts`), where the engine's screens bring damage to 2732/4096. Probed on 2026-12-09 through the test kit: a hit of 76 became 51 behind Reflect, one against one and three against three. A critical hit goes through a screen.
   - Brick Break, Psychic Fangs, Raging Bull and G-Max Wind Rage are the damaging moves that remove screens. Defog removes them and is a Status move.
   - The engine never heals above maximum HP. A character keeps one of six statuses (`status` in the character file, `MajorStatus`).
   - A move comes back from the engine `disabled` or not (`MoveOption`), and one without PP is disabled as in the games: check it in a fight. Struggle is the action of a timeout (`RoundAction`).
   - A chance in a fight goes through the engine's seeded random numbers, never `Math.random()`.
8. **The kickoff rule on proof** (section 1.1): "Prove every rule with automated tests against the real battle engine, never by assumption." Each feature is such a rule.
9. **The header rule of `roles.ts`** says a changed role takes a new id. Every class here is changed content under an old id (but Fighter), and four ids go quiet. What saved rules and codes that name them mean afterwards is to settle with the owner where it shows, and yours where it does not.

## What the features leave open

Ask these, one class at a time, a few points at once, the reading you recommend first, so that a "yes" settles it.

**Lifekeeper**
1. Which moves "can heal someone else than himself": the six, or also the borderline ones counted above.
2. Lifeline: "1/8 of his HP" is of the healed Pokémon's maximum HP? What counts as "a healing move" (the condition's list?), and whether a move that heals several allies gives it to each.
3. Life remnants: how long HP above the maximum lasts (the round, the fight, after it), whether 1/8 is the most in all, and how it shows on the HP bar (a look, for the board).
4. Sacrifice stands as written, its exception to rules 5 and 8 included. Still open, in Agony's words: "receive a fatal blow" is being downed at 0 HP, "dies" is reaching 0 stacks? Whether the Pokémon brought back sits out the rest of the round (rule 6). How many times a fight. "can kill you": the Lifekeeper is downed, or dead. Who answers the pop-up and by when (the timer, an absent player). The rounding of 50% on an odd maximum.
5. Fountain of life: lowest by HP or by share of its maximum; whether it may be the move's target or the Lifekeeper itself. A downed ally cannot be healed (rule 5).

**Bastion**
1. The list: Follow Me, Rage Powder, Lightning Rod, Storm Drain; Spotlight and Ally Switch out? Whether a character that did not choose the Ability is a Bastion by its species.
2. Follow Me: the games' move, or aimed. The owner found the games' move "way too powerful to just take up to 3 peoples damage" and ruled it aimed (it names one Pokémon, which may "only" target the user); then, told that no move does this, said "so maybe it's smarter to keep move as is". Ask which first. If it stays the games', ask whether anything limits its use round after round (failing more often when repeated, as Protect), or whether the playtest judges it. If it is aimed, still open:
   - Whether the Pokémon named must be in the user's reach, as an attack's target is. A foe's move of target `any` reaches a Bastion that could not name that foe.
   - What "only to target the user" covers: the foe's single-target moves aimed across the field, as the games' Follow Me draws; its spread moves, which hit everyone today; its moves on itself and on its own allies.
   - An enemy's extra moves in that round: all drawn? Against one foe alone the aimed Follow Me is what it was, used on that foe every round. The owner was told so; ask whether that is wanted, or whether something limits it (the first move only; failing more often when repeated, as Protect).
   - Whether the game master still picks any target and the move turns to the Bastion when used, as redirection does today, or cannot pick another.
   - Rage Powder: the same, or as in the games; its immunities (Grass types, Overcoat, Safety Goggles). Every Pokémon's Follow Me, an enemy's included, or the Bastion's alone. What ignores redirection in the games (Stalwart, Propeller Tail, Snipe Shot): as there?
3. Look at me: Lightning Rod and Storm Drain also take the moves aimed at their holder; the words say "from an ally to yourself", so those do not count? Is a move of the named foe that was aimed at the Bastion already "redirected"? With one foe named, a second attack redirected in a round (Look at me+) comes only from an enemy's extra moves, or from the Ability beside the move: the owner was told so.
4. Natural Adaptation, which the owner asks to word better: what breaks "in a row" (a hit of another type, a round without a hit, the fight's end), whether each hit of a move that hits several times counts, whether it carries over to the next fight.
5. Pride and penance: how many stages each. Wall of tranquility: the arithmetic of "double the chance to not be affected" (a 30% burn; a status move that always works when it hits), and which effects ("ect...": sleep, freeze, confusion, flinching, lowered stats).

**Warden**
1. The list: Reflect, Light Screen, Aurora Veil; Safeguard and Mist out?
2. Screener: whether Aurora Veil counts and gains; on top of Light Clay (8 turns, then 10 with two screens known)?
3. Mirrored arena: "on the field" is on the Warden's own side, whoever set the screens? "10% accuracy" is the chance to hit times 1.1?
4. Run for his life: "run to a teammates spot" is a trade with a living ally; does taking a dead ally's slot count? "this turn" is the round that follows the Run. Run for his life+: the list of screen-removing attacks above.
5. Magical house: 2/3 is ruled. Whether Aurora Veil is a screen for it. A screen set after the foes have moved protects from nothing that round, which is as worded: say it to the owner once, with the number.

**Striker**
1. Whether Bide counts (43 species turn on it).
2. Reveal flaw: is a hit of normal effectiveness "effective", or only what is not resisted or better? Does the critical hit wait for the next priority move however late in the fight?
3. Grand Oppening: "the next attack this pokémon takes" from anyone; once, or once more for each priority hit before it. 1/16 of a boss's maximum HP is a large number: show it on the playtest's boss.
4. Too fast for you: Quick Attack at +2 goes before the Bag. Confirm.

**Fighter and Arcanist**
1. Training season: the 15 TV at level 100 go past the games' EVs (fact 6); which layer the 15 roleplay points join (creation's, up to 75; the levels', up to 95). The owner wants its name the same in English and French, as Screener's.
2. Second Wind heals at each fight's start; a downed Pokémon is not healed (rule 5).
3. Présence of Mind: "a status" is the six, or confusion and the like too; "a stat debuff" from a foe only, or the user's own move's (Close Combat) as well.
4. Limitless struggle: "1/8 HP" of the maximum; what happens when it has less than that.
5. Mystical energy: after a move that missed or failed too? Rippling energy: RIP beside a Pokémon's status or in its place, how long, what cures it, whether it is kept after the fight; "loses 10% accuracy" as a number; its look is for the board. Mystical barrier: "the first move you receive" from a foe only, or an ally's too (an ally's Heal Pulse would spend it); what "any status" covers; a move that hits several times.

**Every class**
- The French name of each feature (two are given as the same in both languages), and of Fighter ("combattant").
- The message the fight shows when a feature acts.
- Whether an enemy has a class and its features, a boss among them.

## Rulings to ask besides

1. The readings above.
2. The word on screen for the players' choice: "Role" as today, which the owner's last words use for its tab, or "Class", free now that an enemy's is its Rank. The French of "Rank".
3. What each class gives. Five have today's packs (decision 311); Fighter has none.
4. What becomes of the ROLES key and its "i" in the Moves step, now that the role has a step of its own right after the Pokémon. What that step shows of a role the Pokémon does not unlock.
5. Whether a class can change later: at a rest, or on a form change that loses its condition.
6. What the game master sets: classes on and off as today? With Fighter and Arcanist off, a Pokémon may have none. May they give a class a Pokémon does not unlock?
7. Characters and enemies made before: which class they have; one that knows an old role's move outside its learnset.
8. Campaigns saved with Berserker, Saboteur, Trickster or Gambler on: what they show while those wait.
9. Where the class and its features show: sheet, session, fight.

## Propositions to offer

The owner allowed propositions. Offer each as an option, never as done; add yours.

- Build by level: the six classes with their conditions, items and level-5 features first, which is what a new campaign at level 5 plays; then 25, 50, 75, 100.
- The wheel shows every class: an open one with what opens it, a closed one with what it lacks.
- The sheet shows the features to come with their level.
- The Pokédex of creation and the game master's filters keep "can be a Lifekeeper", so a player who wants a class finds the Pokémon for it.
- The count of who unlocks what kept as a script under `scripts/measure/`, run again whenever a list changes.

## Others share this tree

The campaigns rework is committed (`db4ec7f`, 2026-12-09, not pushed), and its session was still at work when this was written: the den's vortex (`src/ui/den-vortex.tsx`, `vortex.ts`, `title-scene.tsx`, `kit.css`, `tokens.css`, decision 597), uncommitted. Also uncommitted and not yours: some lines of `DECISIONS.md` (the training rows among them), `tasks/TRAINING_SPEC.md`, the owner's files at the root. This brief is `tasks/CLASS_PLAN.md`, untracked, the owner's. Ask the owner whether another session is running before your first edit. Read `DECISIONS.md` again before you take a number, and `git diff --cached` before any commit: the index is shared.

## How to work

1. Write the owner's words of 2026-12-09 in `DECISIONS.md`, as they are, with the date. Put the readings in section 2.2.
2. Measure on the real pack with a script that changes nothing.
3. Put the readings, the open points and the propositions to the owner. Write each answer as a decision.
4. Write the plan (`tasks/CLASS_REWORK_PLAN.md`, with a table of slices as `tasks/CAMPAIGNS_REWORK_PLAN.md` has) and have it approved before you edit code.
5. Build in slices, each verified. A class's condition, items, opened move and features are data, read by pure functions in `src/game-rules/` that the generator and the app share, so that no screen names a class. A feature's effect in a fight is the mod's, keyed by the feature, each proven by tests against the real engine.
6. A look is the owner's: candidates on the board, moving if they move, their words in a proposals file until ruled.
7. Test our logic on the made-up pack (`src/domain/test-pack.ts`); the generator checks the real data. Run `pnpm verify` after each slice, the browser tests with nothing else running, and report what ran and what did not.

## Done

- A player creates a character by picking one class among those its Pokémon unlocks. It starts with the class's items and the campaign's objects, and keeps its class.
- A class opens its moves to its own characters and to no one else: Heal Pulse, Quick Attack, Follow Me, Reflect and Light Screen. No role opens any other move.
- An enemy's class is shown as its Rank.
- Follow Me is what the owner settled: the games' move, or aimed at one Pokémon with its open points ruled.
- Each feature of the slices the owner approved acts in a fight or on the sheet as ruled, with its message, in English and French, proven against the real engine.
- Every rule of it is a dated decision with the owner's words. Nothing is a rule by your judgement.
- Characters, campaigns, codes and encounters written before are read as the owner ruled, with tests that pin it.
- `pnpm verify` passes. Nothing is committed until the owner asks, and then staged by name.
