/**
 * PROPOSALS, none ruled (decision 664): the names of the classes' features
 * and what a fight says when one acts, in English and French.
 *
 * They are for the owner to rule on the board, and move to the app's
 * dictionaries (src/i18n) once approved. Until then no character has a class,
 * so the app says none of them.
 *
 * The English names are the owner's own (decisions 613 to 617 and 651), two
 * of them set right for the board to confirm: "Grand Oppening" is written
 * Grand Opening, "Présence of Mind" Presence of Mind. In French, Screener and
 * Training season are the same by the owner's word, On va se castagner is
 * theirs; every other French name, and every sentence, is proposed here.
 *
 * A feature with no sentence either says nothing (it only changes a number)
 * or is only named, the games' own sentence saying what it did.
 */
import type { FeatureId } from '../../game-rules/class-features'
import type { Language } from '../../i18n'

export interface FeatureWords {
  name: string
  /**
   * What the fight says when the feature acts: its holder, the Pokémon it acted on, its number, the type of move it is
   * about. What it has none of is empty. A feature that says two things tells them apart by its number: Look at me has
   * the HP it gained, Run for his life+ the 0 it took of the attack it ran clear of.
   */
  acts?: (holder: string, target: string, amount: string, type: string) => string
}

/** French "de" before a name: elided before a vowel or an h. */
const de = (name: string): string => (/^[aeiouyhàâäéèêëîïôöùûüœ]/i.test(name) ? `d’${name}` : `de ${name}`)

export const FEATURE_PROPOSALS: Readonly<Record<Language, Readonly<Record<FeatureId, FeatureWords>>>> = {
  en: {
    lifeline: { name: 'Lifeline', acts: (_holder, target, amount) => `The lifeline gave ${target} ${amount} HP more!` },
    liferemnants: { name: 'Life remnants' },
    lifelineplus: { name: 'Lifeline+', acts: (_holder, target, amount) => `The lifeline gave ${target} ${amount} HP more!` },
    sacrifice: { name: 'Sacrifice', acts: (holder, target, amount) => `${holder} gave ${amount} HP to bring ${target} back!` },
    fountainoflife: { name: 'Fountain of life', acts: (_holder, target, amount) => `The fountain of life gave ${target} ${amount} HP!` },
    lookatme: { name: 'Look at me', acts: (holder, _target, amount) => (amount ? `${holder} took nothing of the attack it drew, and gained strength!` : `${holder} took half the blow it drew!`) },
    naturaladaptation: { name: 'Natural Adaptation', acts: (holder, _target, _amount, type) => `${holder} adapted to the ${type} type!` },
    prideandpenance: { name: 'Pride and penance' },
    lookatmeplus: { name: 'Look at me+', acts: (holder, _target, amount) => (amount ? `${holder} took nothing of the attack it drew, and gained strength!` : `${holder} took half the blow it drew!`) },
    walloftranquility: { name: 'Wall of tranquility', acts: (holder) => `${holder} stayed calm!` },
    screener: { name: 'Screener' },
    mirroredarena: { name: 'Mirrored arena' },
    runforhislife: { name: 'Run for his life', acts: (holder) => `${holder}’s run softened the blow!` },
    runforhislifeplus: { name: 'Run for his life+', acts: (holder, _target, amount) => (amount ? `${holder} ran clear of the attack, and its screens hold!` : `${holder}’s run softened the blow!`) },
    magicalhouse: { name: 'Magical house', acts: (holder) => `${holder}’s screen is twice as strong this round!` },
    revealflaw: { name: 'Reveal flaw', acts: (holder, target) => `${holder} found ${target}’s flaw!` },
    grandoppening: { name: 'Grand Opening', acts: (_holder, target, amount) => (amount ? `The opening cost ${target} ${amount} HP more!` : `${target} is left wide open!`) },
    precisionstrike: { name: 'Precision strike' },
    toofastforyou: { name: 'Too fast for you' },
    revealflawplus: { name: 'Reveal flaw+', acts: (holder, target) => `${holder} found ${target}’s flaw!` },
    letsbrawl: { name: "Let's brawl" },
    enraged: { name: 'Enraged' },
    kata: { name: 'Kata' },
    championspride: { name: "Champion's Pride" },
    championsfury: { name: "Champion's fury" },
    trainingseason: { name: 'Training season' },
    secondwind: { name: 'Second Wind', acts: (holder) => `${holder} caught its second wind!` },
    presenceofmind: { name: 'Presence of Mind', acts: (holder) => `${holder} kept its presence of mind!` },
    secondwindplus: { name: 'Second Wind+', acts: (holder) => `${holder} caught its second wind!` },
    limitlessstruggle: { name: 'Limitless struggle', acts: (holder, _target, amount) => `${holder} pushed on without PP, for ${amount} HP!` },
    mysticalenergy: { name: 'Mystical energy' },
    ripplingenergy: { name: 'Rippling energy' },
    mysticalenergyplus: { name: 'Mystical energy+' },
    mysticalbarrier: { name: 'Mystical barrier', acts: (holder) => `${holder}’s barrier took the move!` },
  },
  fr: {
    lifeline: { name: 'Ligne de vie', acts: (_holder, target, amount) => `La ligne de vie rend ${amount} PV de plus à ${target} !` },
    liferemnants: { name: 'Restes de vie' },
    lifelineplus: { name: 'Ligne de vie+', acts: (_holder, target, amount) => `La ligne de vie rend ${amount} PV de plus à ${target} !` },
    sacrifice: { name: 'Sacrifice', acts: (holder, target, amount) => `${holder} donne ${amount} PV pour relever ${target} !` },
    fountainoflife: { name: 'Fontaine de vie', acts: (_holder, target, amount) => `La fontaine de vie rend ${amount} PV à ${target} !` },
    lookatme: { name: 'Regarde-moi', acts: (holder, _target, amount) => (amount ? `${holder} ne subit rien de l’attaque qu’il a attirée, et reprend des forces !` : `${holder} ne subit que la moitié du coup qu’il a attiré !`) },
    naturaladaptation: { name: 'Adaptation naturelle', acts: (holder, _target, _amount, type) => `${holder} s’adapte au type ${type} !` },
    prideandpenance: { name: 'Orgueil et pénitence' },
    lookatmeplus: { name: 'Regarde-moi+', acts: (holder, _target, amount) => (amount ? `${holder} ne subit rien de l’attaque qu’il a attirée, et reprend des forces !` : `${holder} ne subit que la moitié du coup qu’il a attiré !`) },
    walloftranquility: { name: 'Mur de sérénité', acts: (holder) => `${holder} garde son calme !` },
    screener: { name: 'Screener' },
    mirroredarena: { name: 'Arène miroir' },
    runforhislife: { name: 'Cours pour sa vie', acts: (holder) => `La course ${de(holder)} amortit le coup !` },
    runforhislifeplus: { name: 'Cours pour sa vie+', acts: (holder, _target, amount) => (amount ? `${holder} esquive l’attaque, et ses écrans tiennent !` : `La course ${de(holder)} amortit le coup !`) },
    magicalhouse: { name: 'Maison magique', acts: (holder) => `L’écran ${de(holder)} est deux fois plus fort ce tour !` },
    revealflaw: { name: 'Faille révélée', acts: (holder, target) => `${holder} a trouvé la faille ${de(target)} !` },
    grandoppening: { name: 'Grande ouverture', acts: (_holder, target, amount) => (amount ? `L’ouverture coûte ${amount} PV de plus à ${target} !` : `${target} est à découvert !`) },
    precisionstrike: { name: 'Frappe de précision' },
    toofastforyou: { name: 'Trop rapide pour toi' },
    revealflawplus: { name: 'Faille révélée+', acts: (holder, target) => `${holder} a trouvé la faille ${de(target)} !` },
    letsbrawl: { name: 'On va se castagner' },
    enraged: { name: 'Enragé' },
    kata: { name: 'Kata' },
    championspride: { name: 'Fierté du champion' },
    championsfury: { name: 'Fureur du champion' },
    trainingseason: { name: 'Training season' },
    secondwind: { name: 'Second souffle', acts: (holder) => `${holder} retrouve un second souffle !` },
    presenceofmind: { name: 'Présence d’esprit', acts: (holder) => `${holder} garde sa présence d’esprit !` },
    secondwindplus: { name: 'Second souffle+', acts: (holder) => `${holder} retrouve un second souffle !` },
    limitlessstruggle: { name: 'Lutte sans limite', acts: (holder, _target, amount) => `${holder} continue sans PP, au prix de ${amount} PV !` },
    mysticalenergy: { name: 'Énergie mystique' },
    ripplingenergy: { name: 'Énergie ondulante' },
    mysticalenergyplus: { name: 'Énergie mystique+' },
    mysticalbarrier: { name: 'Barrière mystique', acts: (holder) => `La barrière ${de(holder)} encaisse la capacité !` },
  },
}

/**
 * RIP, the status an Arcanist's Rippling energy gives (decisions 634 and 659): its badge's letters and its name, and
 * what a fight says of it, written as the games' own sentences are (`{pokemon0}`, `{item}`), after those of a burn.
 * "RIP" and "rippled" are the owner's words; the rest is proposed.
 */
export const RIP_PROPOSALS: Readonly<Record<Language, { status: { badge: string; name: string }; messages: Readonly<Record<string, string>> }>> = {
  en: {
    status: { badge: 'RIP', name: 'Rippled' },
    messages: {
      'start.rip': '{pokemon0} was rippled!',
      'alreadyStarted.rip': '{pokemon0} is already rippled!',
      'damage.rip': '{pokemon0} was hurt by the ripples!',
      'end.rip': '{pokemon0} is no longer rippled!',
      'endFromItem.rip': '{pokemon0}’s {item} stilled the ripples!',
    },
  },
  fr: {
    status: { badge: 'RIP', name: 'Ondulé' },
    messages: {
      'start.rip': '{pokemon0} est ondulé !',
      'alreadyStarted.rip': '{pokemon0} est déjà ondulé.',
      'damage.rip': '{pokemon0} souffre des ondulations !',
      'end.rip': '{pokemon0} n’est plus ondulé !',
      'endFromItem.rip': '{Le}{item} {de}{pokemon0} calme{item:||nt|nt} les ondulations !',
    },
  },
}

/**
 * Sacrifice's question (decisions 613 and 632), as the pop-up asks it and as those who wait are told: the Lifekeeper,
 * the HP it would give, the ally it would bring back.
 */
export const SACRIFICE_PROPOSALS: Readonly<Record<Language, { asks: (holder: string, cost: number, ally: string) => string; yes: string; no: string; waits: (holder: string) => string }>> = {
  en: {
    asks: (holder, cost, ally) => `Will ${holder} sacrifice ${cost} HP to bring ${ally} back?`,
    yes: 'YES',
    no: 'NO',
    waits: (holder) => `${holder} is deciding…`,
  },
  fr: {
    asks: (holder, cost, ally) => `${holder} sacrifie ${cost} PV pour relever ${ally} ?`,
    yes: 'OUI',
    no: 'NON',
    waits: (holder) => `${holder} hésite…`,
  },
}
