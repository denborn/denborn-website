/**
 * PROPOSALS, none ruled (decision 664): the words the classes bring outside
 * a fight, in English and French. What a fight says of a feature is in
 * `src/features/battle/feature-proposals.ts`.
 *
 * They are for the owner to rule on the board, and move to the app's
 * dictionaries (src/i18n) once approved. The owner's own so far: Class and
 * Classe (decision 622), the seven classes' English names, Castagneur and
 * Combattant (decisions 617 and 651), and Rank for an enemy's MINION, ELITE
 * or BOSS (decision 622). The five classes that were roles keep the French
 * names their roles had (decision 320). Everything else is proposed here.
 */
import type { Localized } from '../../data/types.ts'
import type { FeatureId } from '../../game-rules/class-features.ts'
import type { ClassId } from '../../game-rules/classes.ts'

/** The app's languages, as the game data names them: this file is read where the app's own dictionaries are not. */
type Language = keyof Localized

export interface ClassWords {
  /** The word for what a player picks, and for several of them. */
  word: string
  plural: string
  names: Readonly<Record<ClassId, string>>
  /**
   * What opens a class, said in a few words, for a Pokémon that lacks it and for a game master: of a class opened by
   * many moves, what they have in common; one opened by a few is told by their names, the last after `or`.
   */
  conditions: Readonly<Partial<Record<ClassId, string>>>
  or: string
  /** An enemy's MINION, ELITE or BOSS. */
  rank: { word: string; hint: string }
  /** Creation's Class step. */
  step: {
    title: string
    /** The wheel's name. */
    list: string
    /** Where the campaign has no class on: there is none to take. */
    none: string
    /** Under the wheel, of the class in the middle: what opens it for this Pokémon, or what the Pokémon lacks. */
    openedBy: (marks: string) => string
    lacks: (condition: string) => string
    forAll: string
    /** What a class opens and brings, as the lines of its page. */
    opens: (moves: string) => string
    features: string
    /** A feature's line: the level it comes at, and its name. */
    feature: (level: number, name: string) => string
    aboutLabel: string
    about: readonly string[]
  }
  /** The game master's Character tab. */
  campaign: {
    hint: string
    everyOn: string
    noneOn: string
    /** What a class gives and opens, under its name on the wheel. */
    opens: (moves: string) => string
  }
  /** A move used outside a fight by Limitless struggle (decision 682). */
  struggle: {
    costs: (move: string, hp: number) => string
    wouldFall: (name: string, move: string) => string
  }
}

export const CLASS_PROPOSALS: Readonly<Record<Language, ClassWords>> = {
  en: {
    word: 'Class',
    plural: 'Classes',
    names: { lifekeeper: 'Lifekeeper', bastion: 'Bastion', warden: 'Warden', striker: 'Striker', brawler: 'Brawler', fighter: 'Fighter', arcanist: 'Arcanist' },
    conditions: { lifekeeper: 'a move or an Ability that heals or cures an ally', striker: 'an attack that strikes first', brawler: 'a punch move' },
    or: 'or',
    rank: { word: 'Rank', hint: 'Only you see its rank. It sets what the enemy pays.' },
    step: {
      title: 'Choose its class',
      list: 'Classes',
      none: 'This campaign has no class.',
      openedBy: (marks) => `Open: ${marks}`,
      lacks: (condition) => `Closed: it needs ${condition}.`,
      forAll: 'Open to every Pokémon.',
      opens: (moves) => `It may learn ${moves}.`,
      features: 'Features',
      feature: (level, name) => `Lv. ${level} · ${name}`,
      aboutLabel: 'What classes are',
      about: [
        'A class is chosen once, when a Pokémon is made, and kept for good.',
        'A Pokémon may take a class when it can learn one of the moves, or can have one of the Abilities, the class asks for. Fighter and Arcanist are open to every Pokémon.',
        'A class gives the items a Pokémon starts with, may open a move to it, and brings a feature at levels 5, 25, 50, 75 and 100.',
      ],
    },
    campaign: {
      hint: 'A new character takes one of the classes that are on, among those its Pokémon unlocks. With a class on, a Pokémon that unlocks none of them is not offered to the players. With none on, characters have no class.',
      everyOn: 'Every class on',
      noneOn: 'Every class off',
      opens: (moves) => `Opens ${moves}`,
    },
    struggle: {
      costs: (move, hp) => `${move} has no PP left: a use costs ${hp} HP.`,
      wouldFall: (name, move) => `${name} has too few HP left to use ${move}.`,
    },
  },
  fr: {
    word: 'Classe',
    plural: 'Classes',
    names: { lifekeeper: 'Soigneur', bastion: 'Bastion', warden: 'Warden', striker: 'Frappeur', brawler: 'Castagneur', fighter: 'Combattant', arcanist: 'Arcaniste' },
    conditions: { lifekeeper: 'une capacité ou un talent qui soigne un allié', striker: 'une attaque qui frappe en premier', brawler: 'une capacité de poing' },
    or: 'ou',
    rank: { word: 'Rang', hint: 'Vous seul voyez son rang. Il fixe ce que l’ennemi rapporte.' },
    step: {
      title: 'Choisir sa classe',
      list: 'Classes',
      none: 'Cette campagne n’a pas de classe.',
      openedBy: (marks) => `Ouverte\u00a0: ${marks}`,
      lacks: (condition) => `Fermée\u00a0: il lui faut ${condition}.`,
      forAll: 'Ouverte à tous les Pokémon.',
      opens: (moves) => `Il peut apprendre ${moves}.`,
      features: 'Aptitudes',
      feature: (level, name) => `N. ${level} · ${name}`,
      aboutLabel: 'Ce que sont les classes',
      about: [
        'Une classe se choisit une fois, à la création d’un Pokémon, et se garde pour toujours.',
        'Un Pokémon peut prendre une classe s’il peut apprendre l’une des capacités, ou avoir l’un des talents, que la classe demande. Combattant et Arcaniste sont ouvertes à tous les Pokémon.',
        'Une classe donne les objets de départ d’un Pokémon, peut lui ouvrir une capacité, et apporte une aptitude aux niveaux 5, 25, 50, 75 et 100.',
      ],
    },
    campaign: {
      hint: 'Un nouveau personnage prend l’une des classes actives, parmi celles que son Pokémon débloque. Avec une classe active, un Pokémon qui n’en débloque aucune n’est pas proposé aux joueurs. Sans classe active, les personnages n’ont pas de classe.',
      everyOn: 'Toutes les classes actives',
      noneOn: 'Aucune classe active',
      opens: (moves) => `Ouvre ${moves}`,
    },
    struggle: {
      costs: (move, hp) => `${move} n’a plus de PP\u00a0: l’utiliser coûte ${hp} PV.`,
      wouldFall: (name, move) => `${name} a trop peu de PV pour utiliser ${move}.`,
    },
  },
}

/**
 * PROPOSALS, none ruled: what each feature does, told to a player in a sentence or two, on the Class step and on the
 * sheet. Written from the owner's words (decisions 613 to 617 and 651) as their rulings left them (decisions 632 to
 * 663): each says what was ruled, no more. A feature's name and what a fight says when it acts are in
 * `src/features/battle/feature-proposals.ts`.
 */
export const FEATURE_ABOUT: Readonly<Record<Language, Readonly<Record<FeatureId, string>>>> = {
  en: {
    lifeline: 'When one of its healing moves heals or cures an ally, that ally regains 1/8 of its maximum HP more.',
    liferemnants: 'Its healing moves and Lifeline may leave an ally above its maximum HP, by up to 1/8 of it, until the fight ends.',
    lifelineplus: 'Lifeline restores 1/4 of the ally’s maximum HP instead of 1/8.',
    sacrifice: 'When an ally drops to 0 HP, or dies, it may give half of its own maximum HP to bring that ally back with as many. It must have that many HP left, and falls if it has no more.',
    fountainoflife: 'When one of its healing moves heals or cures an ally, the ally with the least HP left for its size regains 1/8 of its maximum HP.',
    lookatme: 'Each round, the first attack it draws away from an ally deals it half damage. If that attack would deal it none, it regains 1/16 of its maximum HP instead.',
    naturaladaptation: 'After three super-effective hits of one type in a row, that type deals it half damage, until it adapts to another type or the fight ends.',
    prideandpenance: 'Once a fight, when its HP fall under half, its Attack, Sp. Atk, Defense and Sp. Def each rise by one stage.',
    lookatmeplus: 'Look at me covers the first two attacks it draws each round, and restores 1/8 of its maximum HP instead of 1/16.',
    walloftranquility: 'It is half as likely to be given a status, to be confused, to flinch or to have its stats lowered.',
    screener: 'The screens it sets last one more turn for each screen move it knows.',
    mirroredarena: 'While Reflect and Light Screen, or Aurora Veil, shield its side, its team’s moves gain 10 points of accuracy.',
    runforhislife: 'When it runs to an ally’s place, the next damaging attack it takes that round deals half damage.',
    runforhislifeplus: 'If the attack Run for his life softens is one that breaks screens, it takes no damage and its screens stay.',
    magicalhouse: 'The first screen it sets in a fight is twice as strong until that round ends.',
    revealflaw: 'The first time in a fight it lands a super-effective attack, its next priority attack on that Pokémon is a critical hit.',
    grandoppening: 'A Pokémon it hits with a priority attack takes 1/16 of its own maximum HP more from the next attack that hits it.',
    precisionstrike: 'Its priority attacks are more likely to be critical hits.',
    toofastforyou: 'Its priority attacks have one more priority.',
    revealflawplus: 'Reveal flaw works once on each Pokémon, not only on the first.',
    letsbrawl: 'Each punch move it uses in a row adds 1 point of accuracy to its punch moves.',
    enraged: 'Its base Attack is 5 higher for each punch move it knows.',
    kata: 'In a row of punch moves, each punch of a type new to the row adds 5 to the power of its punches.',
    championspride: 'A punch move of its that lands a critical hit raises its Attack by one stage.',
    championsfury: 'Its punch moves of one of its own types have one more priority.',
    trainingseason: 'It gains 15 TV and 15 roleplay points to place, once.',
    secondwind: 'As a fight starts, it regains 1/16 of its maximum HP.',
    presenceofmind: 'Once a fight, it ignores the first status it should be given, or the first time its stats should be lowered.',
    secondwindplus: 'Second Wind restores 1/8 of its maximum HP instead of 1/16.',
    limitlessstruggle: 'It can use a move that has no PP left, for 1/8 of its maximum HP each time.',
    mysticalenergy: 'After a special or status move of its that worked, it has a 5% chance to raise its Sp. Atk by one stage.',
    ripplingenergy: 'A special move of its that lands a critical hit ripples its target (RIP): 10 points of accuracy less, and 1/16 of its maximum HP lost each round.',
    mysticalenergyplus: 'Mystical energy’s chance is 10% instead of 5%.',
    mysticalbarrier: 'Once a fight, the first move that hits it deals 1 damage a hit, and does nothing else to it.',
  },
  fr: {
    lifeline: 'Quand l’une de ses capacités de soin soigne ou guérit un allié, cet allié récupère en plus 1/8 de ses PV max.',
    liferemnants: 'Ses capacités de soin et Ligne de vie peuvent laisser un allié au-dessus de ses PV max, de 1/8 au plus, jusqu’à la fin du combat.',
    lifelineplus: 'Ligne de vie rend 1/4 des PV max de l’allié au lieu de 1/8.',
    sacrifice: 'Quand un allié tombe à 0 PV, ou meurt, il peut donner la moitié de ses propres PV max pour le relever avec autant de PV. Il doit lui rester ces PV, et il tombe s’il n’en a pas plus.',
    fountainoflife: 'Quand l’une de ses capacités de soin soigne ou guérit un allié, l’allié à qui il reste la plus petite part de ses PV récupère 1/8 de ses PV max.',
    lookatme: 'À chaque tour, la première attaque qu’il détourne d’un allié lui inflige la moitié des dégâts. Si elle ne devait rien lui infliger, il récupère 1/16 de ses PV max.',
    naturaladaptation: 'Après trois coups super efficaces d’un même type à la suite, ce type lui inflige la moitié des dégâts, jusqu’à ce qu’il s’adapte à un autre type ou que le combat finisse.',
    prideandpenance: 'Une fois par combat, quand ses PV passent sous la moitié, son Attaque, son Attaque Spéciale, sa Défense et sa Défense Spéciale montent d’un cran.',
    lookatmeplus: 'Regarde-moi vaut pour les deux premières attaques qu’il détourne à chaque tour, et rend 1/8 de ses PV max au lieu de 1/16.',
    walloftranquility: 'Il a deux fois moins de chances de recevoir un statut, d’être confus, d’avoir peur ou de voir ses stats baisser.',
    screener: 'Les écrans qu’il pose durent un tour de plus pour chaque capacité d’écran qu’il connaît.',
    mirroredarena: 'Tant que Protection et Mur Lumière, ou Voile Aurore, couvrent son camp, les capacités de son équipe gagnent 10 points de précision.',
    runforhislife: 'Quand il court à la place d’un allié, la prochaine attaque qu’il subit ce tour lui inflige la moitié des dégâts.',
    runforhislifeplus: 'Si l’attaque que Cours pour sa vie amortit est de celles qui brisent les écrans, il ne subit rien et ses écrans restent.',
    magicalhouse: 'Le premier écran qu’il pose dans un combat est deux fois plus fort jusqu’à la fin de ce tour.',
    revealflaw: 'La première fois dans un combat qu’il place une attaque super efficace, sa prochaine attaque prioritaire sur ce Pokémon est un coup critique.',
    grandoppening: 'Un Pokémon qu’il touche avec une attaque prioritaire perd 1/16 de ses propres PV max de plus à la prochaine attaque qui le touche.',
    precisionstrike: 'Ses attaques prioritaires ont plus de chances d’être des coups critiques.',
    toofastforyou: 'Ses attaques prioritaires ont un cran de priorité de plus.',
    revealflawplus: 'Faille révélée vaut une fois pour chaque Pokémon, et plus seulement pour le premier.',
    letsbrawl: 'Chaque capacité de poing qu’il utilise à la suite ajoute 1 point de précision à ses capacités de poing.',
    enraged: 'Son Attaque de base augmente de 5 pour chaque capacité de poing qu’il connaît.',
    kata: 'Dans une suite de capacités de poing, chaque poing d’un type nouveau dans la suite ajoute 5 à la puissance de ses poings.',
    championspride: 'Une de ses capacités de poing qui place un coup critique monte son Attaque d’un cran.',
    championsfury: 'Ses capacités de poing de l’un de ses propres types ont un cran de priorité de plus.',
    trainingseason: 'Il gagne 15 TV et 15 points de jeu de rôle à placer, une seule fois.',
    secondwind: 'Au début d’un combat, il récupère 1/16 de ses PV max.',
    presenceofmind: 'Une fois par combat, il ignore le premier statut qu’il devrait recevoir, ou la première baisse de ses stats.',
    secondwindplus: 'Second souffle rend 1/8 de ses PV max au lieu de 1/16.',
    limitlessstruggle: 'Il peut utiliser une capacité qui n’a plus de PP, pour 1/8 de ses PV max à chaque fois.',
    mysticalenergy: 'Après une de ses capacités spéciales ou de statut qui a réussi, il a 5\u00a0% de chances de monter son Attaque Spéciale d’un cran.',
    ripplingenergy: 'Une de ses capacités spéciales qui place un coup critique rend sa cible ondulée (RIP)\u00a0: 10 points de précision en moins, et 1/16 de ses PV max perdus à chaque tour.',
    mysticalenergyplus: 'La chance d’Énergie mystique passe à 10\u00a0% au lieu de 5\u00a0%.',
    mysticalbarrier: 'Une fois par combat, la première capacité qui le touche lui inflige 1 dégât par coup, et ne lui fait rien d’autre.',
  },
}
