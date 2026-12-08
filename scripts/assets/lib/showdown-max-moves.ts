/**
 * The Max Moves as Pokémon Showdown draws them (decisions 559 to 571), from its client's table of move animations
 * (`battle-animations-moves.ts`, commit ce010f8d, CC0-1.0): a Max Move is drawn as its type's Z-Move, a Z-Move as its
 * own drawing or another move's. The pin follows the table to what the app plays (`drawnAs`): a move the fan project or
 * Black and White 2 draw, or one of Showdown's own drawings, which are here as Showdown wrote them, only typed, indented
 * as Denborn's code is, and two of their `let` made `const`; they run on the scene recorded (showdown-scene.ts). Each
 * carries the fan project's sounds of a move drawn alike, proposed on the board (decision 475). What Denborn adds to
 * the table, and why, is in `drawnAs`.
 */
import type { ScenePos, SceneSprite, SpriteCopy } from './showdown-scene.ts'
import type { ShowdownFx } from './showdown-stand-ins.ts'

/** Showdown's table as it is: what each Max Move, G-Max Move and Z-Move is drawn as. */
export const SHOWDOWN_DRAWN_AS: Readonly<Record<string, string>> = {
  maxflutterby: 'savagespinout',
  gmaxbefuddle: 'savagespinout',
  maxdarkness: 'maliciousmoonsault',
  gmaxsnooze: 'maliciousmoonsault',
  maxwyrmwind: 'devastatingdrake',
  gmaxdepletion: 'devastatingdrake',
  maxlightning: 'gigavolthavoc',
  maxstarfall: 'twinkletackle',
  gmaxfinale: 'twinkletackle',
  gmaxsmite: 'twinkletackle',
  maxknuckle: 'alloutpummeling',
  gmaxoneblow: 'alloutpummeling',
  gmaxrapidflow: 'alloutpummeling',
  maxflare: 'infernooverdrive',
  gmaxcentiferno: 'infernooverdrive',
  gmaxfireball: 'infernooverdrive',
  maxairstream: 'supersonicskystrike',
  maxphantasm: 'neverendingnightmare',
  maxovergrowth: 'bloomdoom',
  gmaxvinelash: 'bloomdoom',
  gmaxdrumsolo: 'bloomdoom',
  maxquake: 'tectonicrage',
  gmaxsandblast: 'tectonicrage',
  maxhailstorm: 'subzeroslammer',
  gmaxresonance: 'subzeroslammer',
  maxstrike: 'breakneckblitz',
  gmaxcuddle: 'breakneckblitz',
  gmaxreplenish: 'breakneckblitz',
  maxooze: 'aciddownpour',
  gmaxmalodor: 'aciddownpour',
  maxmindstorm: 'shatteredpsyche',
  gmaxgravitas: 'shatteredpsyche',
  maxrockfall: 'continentalcrush',
  maxsteelspike: 'corkscrewcrash',
  maxgeyser: 'hydrovortex',
  gmaxcannonade: 'hydrovortex',
  gmaxhydrosnipe: 'hydrovortex',
  bloomdoom: 'petaldance',
  hydrovortex: 'originpulse',
  breakneckblitz: 'gigaimpact',
  savagespinout: 'electroweb',
  maliciousmoonsault: 'pulverizingpancake',
  devastatingdrake: 'dragonpulse',
  tectonicrage: 'precipiceblades',
  subzeroslammer: 'sheercold',
  shatteredpsyche: 'psychic',
  maxguard: 'banefulbunker',
}

/** What a Max Move or G-Max Move is, as the game data has it: its type, whether it is a G-Max Move, whether it only protects (Max Guard). */
export interface MaxMove {
  id: string
  type: string
  gmax: boolean
  status: boolean
}

/** What Denborn's owner ruled a move plays, where no source draws it. */
const RULED: Readonly<Record<string, string>> = {
  // Decision 571.
  gmaxgoldrush: 'payday',
}

/**
 * The move each Max Move and G-Max Move plays the animation of, by its id: Showdown's table followed until a move the
 * app has (`has`), the moves that play their own left out. A G-Max Move the table leaves out plays its type's Max Move,
 * as the table does for the twenty it has; G-Max Gold Rush plays Pay Day's (decision 571). Gives what it could not find.
 */
export function drawnAs(maxMoves: readonly MaxMove[], has: (move: string) => boolean, table: Readonly<Record<string, string>> = SHOWDOWN_DRAWN_AS): { aliases: Record<string, string>; missing: string[] } {
  const ofType = (type: string): string | undefined => maxMoves.find((move) => !move.gmax && !move.status && move.type === type)?.id
  const aliases: Record<string, string> = {}
  const missing: string[] = []
  for (const move of maxMoves) {
    let played = RULED[move.id] ?? (move.gmax && table[move.id] === undefined && !has(move.id) ? ofType(move.type) : move.id)
    const seen = new Set<string>()
    while (played !== undefined && !has(played) && !seen.has(played)) {
      seen.add(played)
      played = table[played]
    }
    if (played === undefined || !has(played)) missing.push(move.id)
    else if (played !== move.id) aliases[move.id] = played
  }
  return { aliases, missing }
}

/** Showdown's scene as its animations call it: an effect by its name, or a Pokémon's own picture. */
export interface ShowdownCalls {
  showEffect: (effect: ShowdownFx | SpriteCopy, start: ScenePos, end: ScenePos, transition: string, after?: string) => unknown
  backgroundEffect: (css: string, duration: number, opacity?: number, delay?: number) => void
}

/** One of Showdown's own drawings, as its table writes one: `anim(scene, [attacker, defender])`. */
type Drawing = (scene: ShowdownCalls, sprites: readonly [SceneSprite, SceneSprite]) => void

/** The fan project's move whose sounds each drawing carries, from the drawing's start (proposed, decision 475). */
export const DRAWING_SOUNDS: Readonly<Record<string, string>> = {
  alloutpummeling: 'CLOSECOMBAT',
  supersonicskystrike: 'BRAVEBIRD',
  aciddownpour: 'GUNKSHOT',
  continentalcrush: 'STONEEDGE',
  neverendingnightmare: 'SHADOWBALL',
  corkscrewcrash: 'IRONHEAD',
  infernooverdrive: 'FIREBLAST',
  gigavolthavoc: 'THUNDER',
  twinkletackle: 'MOONBLAST',
  pulverizingpancake: 'BODYSLAM',
  gmaxsteelsurge: 'IRONHEAD',
}

/** Showdown's own drawings the Max Moves come to, as its table has them. */
export const SHOWDOWN_DRAWINGS: Readonly<Record<string, Drawing>> = {
  alloutpummeling(scene, [attacker, defender]) {
    scene.backgroundEffect('linear-gradient(#390000 30%, #B84038)', 2000, 0.8);
    scene.showEffect('flareball', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 1,
      opacity: 1,
    }, {
      scale: 6,
      opacity: 0,
    }, 'linear');
    scene.showEffect('fist', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 0.6,
      opacity: 0.6,
    }, {
      x: defender.x + 30,
      y: defender.y + 30,
      z: defender.z,
      scale: 1,
      opacity: 1,
      time: 200,
    }, 'ballistic', 'explode');
    scene.showEffect('fist', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 0.6,
      opacity: 0.6,
      time: 75,
    }, {
      x: defender.x + 20,
      y: defender.y - 30,
      z: defender.z,
      scale: 1,
      opacity: 1,
      time: 275,
    }, 'ballistic2', 'explode');
    scene.showEffect('fist', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 0.6,
      opacity: 0.6,
      time: 150,
    }, {
      x: defender.x - 30,
      y: defender.y,
      z: defender.z,
      scale: 1,
      opacity: 1,
      time: 350,
    }, 'ballistic2Under', 'explode');
    scene.showEffect('fist', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 0.6,
      opacity: 0.6,
      time: 225,
    }, {
      x: defender.x - 10,
      y: defender.y + 10,
      z: defender.z,
      scale: 1,
      opacity: 1,
      time: 425,
    }, 'ballistic', 'explode');
    scene.showEffect('fist', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 0.6,
      opacity: 0.6,
      time: 300,
    }, {
      x: defender.x + 10,
      y: defender.y - 10,
      z: defender.z,
      scale: 1,
      opacity: 1,
      time: 500,
    }, 'ballistic2', 'explode');
    scene.showEffect('fist', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 0.6,
      opacity: 0.6,
      time: 375,
    }, {
      x: defender.x - 20,
      y: defender.y,
      z: defender.z,
      scale: 1,
      opacity: 1,
      time: 575,
    }, 'ballistic2Under', 'explode');
    scene.showEffect('flareball', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.behind(-5),
      scale: 1.5,
      opacity: 0,
      time: 800,
    }, {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 1,
      time: 1150,
    }, 'accel', 'explode');
    scene.showEffect('wisp', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      opacity: 1,
      time: 800,
    }, {
      x: defender.x,
      y: defender.y,
      z: defender.behind(-5),
      time: 1100,
    }, 'accel', 'fade');
    scene.showEffect('wisp', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      opacity: 1,
      time: 800,
    }, {
      x: defender.x,
      y: defender.y,
      z: defender.behind(-5),
      time: 1125,
    }, 'accel', 'fade');
    scene.showEffect('wisp', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      opacity: 1,
      time: 800,
    }, {
      x: defender.x,
      y: defender.y,
      z: defender.behind(-5),
      time: 1150,
    }, 'accel', 'fade');

    scene.showEffect('iceball', {
      x: defender.x,
      y: defender.y - 60,
      z: defender.z,
      scale: 1,
      xscale: 2,
      opacity: 0.8,
      time: 1150,
    }, {
      scale: 1,
      xscale: 12,
      opacity: 0,
      time: 1450,
    }, 'decel', 'fade');
    scene.showEffect('iceball', {
      x: defender.x,
      y: defender.y - 30,
      z: defender.z,
      opacity: 0.7,
      scale: 0.5,
      time: 1150,
    }, {
      scale: 3,
      opacity: 0,
      time: 1650,
    }, 'decel');
    scene.showEffect('flareball', {
      x: defender.x,
      y: defender.y - 30,
      z: defender.z,
      opacity: 1,
      scale: 0.5,
      time: 1150,
    }, {
      scale: 6,
      opacity: 0,
      time: 1650,
    }, 'decel');
    scene.showEffect('wisp', {
      x: defender.x,
      y: defender.y + 350,
      z: defender.z,
      opacity: 1,
      scale: 5,
      yscale: 13,
      time: 1150,
    }, {
      opacity: 0.5,
      xscale: 0,
      time: 2000,
    }, 'accel', 'fade');
    scene.showEffect('wisp', {
      x: defender.x,
      y: defender.y - 30,
      z: defender.z,
      opacity: 1,
      scale: 2,
      time: 1150,
    }, {
      opacity: 0.5,
      scale: 6,
      time: 2000,
    }, 'decel', 'explode');

    attacker.delay(600);
    attacker.anim({
      z: attacker.behind(15),
      time: 200,
    }, 'decel');
    attacker.anim({
      z: defender.behind(-170),
      opacity: 0,
      time: 100,
    }, 'accel');
    attacker.delay(1000);
    attacker.anim({
      z: attacker.behind(70),
      opacity: 0,
      time: 1,
    }, 'linear');
    attacker.anim({
      z: attacker.z,
      time: 300,
    }, 'swing');
    defender.delay(200);
    defender.anim({
      z: defender.behind(5),
      time: 75,
    }, 'swing');
    defender.anim({
      time: 75,
    }, 'swing');
    defender.anim({
      z: defender.behind(5),
      time: 75,
    }, 'swing');
    defender.anim({
      time: 75,
    }, 'swing');
    defender.anim({
      z: defender.behind(5),
      time: 75,
    }, 'swing');
    defender.anim({
      time: 75,
    }, 'swing');
    defender.anim({
      z: defender.behind(5),
      time: 75,
    }, 'swing');
    defender.anim({
      time: 75,
    }, 'swing');
    defender.delay(300);
    defender.anim({
      z: defender.behind(5),
      opacity: 0,
      time: 75,
    }, 'swing');
    defender.delay(750);
    defender.anim({
      time: 150,
    }, 'swing');
  },
  supersonicskystrike(scene, [attacker, defender]) {
    scene.backgroundEffect('linear-gradient(#46BFFF 20%, #241714)', 1300, 0.5);
    scene.showEffect(attacker.sp, {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      opacity: 0.3,
      time: 25,
    }, {
      y: attacker.y + 250,
      opacity: 0,
      time: 325,
    }, 'decel');
    scene.showEffect(attacker.sp, {
      x: attacker.x,
      y: attacker.y + 250,
      z: attacker.z,
      opacity: 0.3,
      time: 625,
    }, {
      x: defender.leftof(-10),
      y: defender.y + 5,
      z: defender.behind(10),
      opacity: 0,
      time: 825,
    }, 'decel');
    scene.showEffect('iceball', {
      x: attacker.x,
      y: attacker.y + 250,
      z: attacker.z,
      scale: 1,
      opacity: 0.6,
      time: 600,
    }, {
      x: defender.leftof(-10),
      y: defender.y + 5,
      z: defender.behind(10),
      opacity: 0.3,
      time: 800,
    }, 'accel', 'explode');
    scene.showEffect('wisp', {
      x: attacker.x,
      y: attacker.y + 250,
      z: attacker.behind(-50),
      scale: 1,
      opacity: 0.5,
      time: 600,
    }, {
      x: defender.leftof(-10),
      y: defender.y + 5,
      z: defender.behind(10),
      opacity: 0.6,
      time: 800,
    }, 'accel', 'explode');

    scene.showEffect('iceball', {
      x: defender.x,
      y: defender.y - 60,
      z: defender.z,
      scale: 1,
      xscale: 3,
      opacity: 1,
      time: 850,
    }, {
      scale: 2,
      xscale: 12,
      opacity: 0,
      time: 1250,
    }, 'linear', 'fade');
    scene.showEffect('iceball', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 0.7,
      scale: 1,
      time: 850,
    }, {
      scale: 6,
      opacity: 0,
      time: 1400,
    }, 'linear');
    scene.showEffect('wisp', {
      x: defender.x,
      y: defender.y + 350,
      z: defender.z,
      opacity: 1,
      scale: 3,
      yscale: 10,
      time: 850,
    }, {
      xscale: 0,
      time: 1500,
    }, 'accel', 'fade');
    scene.showEffect('wisp', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 1,
      scale: 3,
      time: 850,
    }, {
      scale: 9,
      time: 1400,
    }, 'linear', 'explode');

    attacker.anim({
      x: attacker.x,
      y: attacker.y + 250,
      z: attacker.z,
      time: 300,
    }, 'decel');
    attacker.delay(300);
    attacker.anim({
      x: defender.leftof(-10),
      y: defender.y + 5,
      z: defender.behind(10),
      opacity: 1,
      time: 200,
    }, 'ballistic2Under');
    attacker.delay(50);
    attacker.anim({
      opacity: 0,
      time: 1,
    });
    attacker.delay(700);
    attacker.anim({
      opacity: 1,
      time: 200,
    });
    defender.delay(650);
    defender.anim({
      y: defender.y - 10,
      z: defender.behind(5),
      time: 50,
    }, 'swing');
    defender.anim({
      y: defender.y - 20,
      z: defender.behind(20),
      time: 200,
    }, 'swing');
    defender.anim({
      time: 300,
    }, 'swing');
  },
  aciddownpour(scene, [attacker, defender]) {
    defender.delay(125);
    defender.anim({
      z: defender.behind(5),
      time: 75,
    }, 'swing');
    defender.anim({
      time: 75,
    }, 'swing');
    defender.anim({
      z: defender.behind(5),
      time: 75,
    }, 'swing');
    defender.anim({
      time: 75,
    }, 'swing');
    defender.anim({
      z: defender.behind(5),
      time: 75,
    }, 'swing');
    defender.anim({
      time: 75,
    }, 'swing');
    defender.delay(100);
    defender.anim({
      x: defender.x - 5,
      time: 75,
    }, 'swing');
    defender.anim({
      x: defender.x + 5,
      time: 75,
    }, 'swing');
    defender.anim({
      x: defender.x - 5,
      time: 75,
    }, 'swing');
    defender.anim({
      x: defender.x + 5,
      time: 75,
    }, 'swing');
    defender.anim({
      x: defender.x - 5,
      time: 75,
    }, 'swing');
    defender.anim({
      x: defender.x + 5,
      time: 75,
    }, 'swing');
    defender.anim({
      x: defender.x - 5,
      time: 75,
    }, 'swing');
    defender.delay(75);
    defender.anim({
      y: defender.y - 40,
      opacity: 0,
      time: 200,
    }, 'accel');
    defender.delay(400);
    defender.anim({
      y: defender.y,
      opacity: 0,
      time: 200,
    });
    defender.anim({
      y: defender.y,
      opacity: 1,
      time: 200,
    });
    scene.backgroundEffect('linear-gradient(#440044 30%, #000000', 2300, 0.7);
    scene.showEffect('shadowball', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 1,
      opacity: 0.5,
    }, {
      scale: 6,
      opacity: 0,
    }, 'linear');
    scene.showEffect('purplewisp', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 1,
      opacity: 0.5,
    }, {
      scale: 4,
      opacity: 0.3,
      time: 600,
    }, 'decel', 'fade');

    scene.showEffect('purplewisp', {
      x: attacker.x,
      y: attacker.y - 25,
      z: attacker.z,
      scale: 0.3,
      opacity: 0.3,
    }, {
      x: defender.x,
      z: defender.behind(50),
      scale: 2,
      xscale: 4,
      opacity: 0.6,
    }, 'decel', 'fade');
    scene.showEffect('purplewisp', {
      x: attacker.x - 30,
      y: attacker.y - 25,
      z: attacker.z,
      scale: 0.3,
      opacity: 0.3,
    }, {
      x: defender.x - 60,
      z: defender.behind(50),
      scale: 2,
      xscale: 4,
      opacity: 0.6,
    }, 'decel', 'fade');
    scene.showEffect('purplewisp', {
      x: attacker.x + 30,
      y: attacker.y - 25,
      z: attacker.z,
      scale: 0.3,
      opacity: 0.3,
    }, {
      x: defender.x + 60,
      z: defender.behind(50),
      scale: 2,
      xscale: 4,
      opacity: 0.6,
    }, 'decel', 'fade');

    scene.showEffect('shadowball', {
      x: defender.x,
      y: defender.y - 30,
      z: defender.z,
      scale: 2,
      xscale: 6,
      yscale: 1,
      opacity: 0.5,
      time: 650,
    }, {
      scale: 0,
      xscale: 2,
      yscale: 0.5,
      opacity: 0,
      time: 1600,
    }, 'linear', 'fade');
    scene.showEffect('shadowball', {
      x: defender.x,
      y: defender.y - 30,
      z: defender.z,
      scale: 2,
      xscale: 6,
      yscale: 1,
      opacity: 0.5,
      time: 1450,
    }, {
      scale: 0,
      xscale: 2,
      yscale: 0.5,
      opacity: 0,
      time: 2000,
    }, 'linear', 'fade');

    scene.showEffect('shadowball', {
      x: defender.x - 20,
      y: defender.y + 200,
      z: defender.behind(5),
      opacity: 0.4,
      xscale: 0.1,
      yscale: 5,
      time: 775,
    }, {
      y: defender.y + 150,
      opacity: 0,
      time: 975,
    }, 'decel');
    scene.showEffect('shadowball', {
      x: defender.x - 20,
      y: defender.y - 50,
      z: defender.behind(5),
      opacity: 0.4,
      xscale: 0.3,
      yscale: 0.1,
      time: 790,
    }, {
      xscale: 0.6,
      yscale: 0.1,
      opacity: 0,
      time: 875,
    }, 'linear');

    scene.showEffect('shadowball', {
      x: defender.x + 40,
      y: defender.y + 200,
      z: defender.behind(-5),
      opacity: 0.4,
      xscale: 0.1,
      yscale: 5,
      time: 925,
    }, {
      y: defender.y + 150,
      opacity: 0,
      time: 1100,
    }, 'decel');
    scene.showEffect('shadowball', {
      x: defender.x + 40,
      y: defender.y - 50,
      z: defender.behind(-5),
      opacity: 0.4,
      xscale: 0.3,
      yscale: 0.1,
      time: 940,
    }, {
      xscale: 0.6,
      yscale: 0.1,
      opacity: 0,
      time: 1100,
    }, 'linear');

    scene.showEffect('shadowball', {
      x: defender.x - 70,
      y: defender.y + 200,
      z: defender.behind(-10),
      opacity: 0.4,
      xscale: 0.1,
      yscale: 5,
      time: 975,
    }, {
      y: defender.y + 150,
      z: defender.behind(-10),
      opacity: 0,
      time: 1125,
    }, 'decel');
    scene.showEffect('shadowball', {
      x: defender.x - 70,
      y: defender.y - 50,
      z: defender.z,
      opacity: 0.4,
      xscale: 0.3,
      yscale: 0.1,
      time: 990,
    }, {
      xscale: 0.6,
      yscale: 0.1,
      opacity: 0,
      time: 1125,
    }, 'linear');

    scene.showEffect('shadowball', {
      x: defender.x + 70,
      y: defender.y + 200,
      z: defender.behind(10),
      opacity: 0.4,
      xscale: 0.1,
      yscale: 5,
      time: 1050,
    }, {
      y: defender.y + 150,
      opacity: 0,
      time: 1250,
    }, 'decel');
    scene.showEffect('shadowball', {
      x: defender.x + 70,
      y: defender.y - 50,
      z: defender.behind(10),
      opacity: 0.4,
      xscale: 0.3,
      yscale: 0.1,
      time: 1065,
    }, {
      xscale: 0.6,
      yscale: 0.1,
      opacity: 0,
      time: 1250,
    }, 'linear');

    scene.showEffect('shadowball', {
      x: defender.x,
      y: defender.y + 200,
      z: defender.z,
      opacity: 0.4,
      xscale: 0.1,
      yscale: 5,
      time: 1100,
    }, {
      y: defender.y + 150,
      opacity: 0,
      time: 1300,
    }, 'decel');
    scene.showEffect('shadowball', {
      x: defender.x,
      y: defender.y - 50,
      z: defender.z,
      opacity: 0.4,
      xscale: 0.3,
      yscale: 0.1,
      time: 1120,
    }, {
      xscale: 0.6,
      yscale: 0.1,
      opacity: 0,
      time: 1300,
    }, 'linear');

    scene.showEffect('shadowball', {
      x: defender.x,
      y: defender.y + 200,
      z: defender.behind(-20),
      opacity: 0.4,
      xscale: 0.1,
      yscale: 5,
      time: 1125,
    }, {
      y: defender.y + 150,
      opacity: 0,
      time: 1325,
    }, 'decel');
    scene.showEffect('shadowball', {
      x: defender.x,
      y: defender.y - 35,
      z: defender.behind(-20),
      opacity: 0.4,
      xscale: 0.3,
      yscale: 0.1,
      time: 1140,
    }, {
      xscale: 0.6,
      yscale: 0.1,
      opacity: 0,
      time: 1425,
    }, 'linear');

    scene.showEffect('purplewisp', {
      x: defender.x,
      y: defender.y - 25,
      z: defender.z,
      scale: 2,
      opacity: 0.8,
      time: 350,
    }, {
      x: defender.x + 75,
      opacity: 0.3,
      scale: 4,
      xscale: 5,
      time: 1800,
    }, 'linear', 'fade');
    scene.showEffect('purplewisp', {
      x: defender.x,
      y: defender.y - 25,
      z: defender.z,
      scale: 2,
      opacity: 0.8,
      time: 350,
    }, {
      x: defender.x - 75,
      opacity: 0.3,
      scale: 4,
      xscale: 5,
      time: 1800,
    }, 'linear', 'fade');
  },
  continentalcrush(scene, [attacker, defender]) {
    scene.backgroundEffect('linear-gradient(#421800 40%, #B8652F)', 2200, 0.6);
    scene.showEffect(attacker.sp, {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      opacity: 0.3,
      time: 25,
    }, {
      x: attacker.x,
      y: attacker.y + 250,
      z: defender.behind(-50),
      opacity: 0,
      time: 325,
    }, 'accel');
    scene.showEffect('rock2', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.behind(-40),
      scale: 0.4,
      opacity: 0,
      time: 225,
    }, {
      x: attacker.x,
      y: attacker.y + 250,
      z: defender.behind(-30),
      opacity: 1,
      time: 525,
    }, 'accel');
    scene.showEffect('rocks', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.behind(-70),
      scale: 0.8,
      opacity: 0,
      time: 300,
    }, {
      x: attacker.x,
      y: attacker.y + 250,
      z: defender.behind(-20),
      scale: 0.4,
      opacity: 1,
      time: 650,
    }, 'accel');
    scene.showEffect('rock2', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.behind(-90),
      scale: 0.2,
      opacity: 0,
      time: 325,
    }, {
      x: attacker.x,
      y: attacker.y + 250,
      z: defender.behind(-50),
      opacity: 1,
      time: 675,
    }, 'accel');
    scene.showEffect('rock1', {
      x: defender.x,
      y: defender.y + 175,
      z: defender.z,
      scale: 0.5,
      opacity: 0.5,
      time: 1000,
    }, {
      x: defender.x,
      y: defender.y + 55,
      z: defender.z,
      scale: 5.5,
      opacity: 1,
      time: 1800,
    }, 'decel', 'fade');

    scene.showEffect('iceball', {
      x: defender.x,
      y: defender.y - 60,
      z: defender.z,
      scale: 1,
      xscale: 3,
      opacity: 1,
      time: 1650,
    }, {
      scale: 2,
      xscale: 12,
      opacity: 0,
      time: 2050,
    }, 'linear', 'fade');
    scene.showEffect('iceball', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 0.7,
      scale: 1,
      time: 1650,
    }, {
      scale: 6,
      opacity: 0,
      time: 2200,
    }, 'linear');
    scene.showEffect('wisp', {
      x: defender.x,
      y: defender.y + 350,
      z: defender.z,
      opacity: 1,
      scale: 3,
      yscale: 8,
      time: 1650,
    }, {
      xscale: 12,
      opacity: 0.5,
      time: 2000,
    }, 'accel', 'fade');
    scene.showEffect('wisp', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 1,
      scale: 6,
      time: 1650,
    }, {
      scale: 12,
      opacity: 0.7,
      time: 2200,
    }, 'linear', 'explode');

    attacker.anim({
      x: attacker.x,
      y: attacker.y + 250,
      z: attacker.behind(-50),
      time: 300,
    }, 'decel');
    attacker.delay(1700);
    attacker.anim({
      opacity: 0,
      time: 1,
    });
    attacker.anim({
      opacity: 1,
      time: 200,
    });
    defender.delay(1450);
    defender.anim({
      y: defender.y - 10,
      yscale: 0.4,
      time: 50,
    }, 'swing');
    defender.anim({
      y: defender.y - 20,
      yscale: 0.3,
      time: 300,
    }, 'swing');
    defender.delay(200);
    defender.anim({
      time: 400,
    }, 'swing');
  },
  neverendingnightmare(scene, [, defender]) {
    scene.backgroundEffect('linear-gradient(#440044 30%, #000000', 1500, 0.6);
    let xstep = (defender.x + 200 - defender.x) / 5;
    const ystep = (defender.x - 200 - defender.x) / 5;
    const zstep = defender.z / 5;

    for (let i = 0; i < 5; i++) {
      scene.showEffect('purplewisp', {
        x: defender.x - 200 + xstep * (i + 1),
        y: (defender.y + 200) + ystep * (i + 1),
        z: defender.z + zstep * (i + 1),
        scale: 0.6,
        opacity: 0.7,
        time: 40 * i + 0,
      }, {
        opacity: 0,
        time: 50 * i + 1000,
      }, 'linear');
    }
    xstep = (defender.x + 150 - defender.x) / 5;
    for (let i = 0; i < 5; i++) {
      scene.showEffect('purplewisp', {
        x: defender.x - 150 + xstep * (i + 1),
        y: (defender.y + 200) + ystep * (i + 1),
        z: defender.z + zstep * (i + 1),
        scale: 0.6,
        opacity: 0.7,
        time: 40 * i + 100,
      }, {
        opacity: 0,
        time: 50 * i + 1000,
      }, 'linear');
    }
    xstep = (defender.x + 100 - defender.x) / 5;
    for (let i = 0; i < 5; i++) {
      scene.showEffect('purplewisp', {
        x: defender.x - 100 + xstep * (i + 1),
        y: (defender.y + 200) + ystep * (i + 1),
        z: defender.z + zstep * (i + 1),
        scale: 1.2,
        opacity: 1,
        time: 40 * i + 200,
      }, {
        opacity: 0,
        time: 50 * i + 1000,
      }, 'linear');
    }
    xstep = (defender.x + 50 - defender.x) / 5;
    for (let i = 0; i < 5; i++) {
      scene.showEffect('purplewisp', {
        x: defender.x - 50 + xstep * (i + 1),
        y: (defender.y + 200) + ystep * (i + 1),
        z: defender.z + zstep * (i + 1),
        scale: 0.6,
        opacity: 0.7,
        time: 40 * i + 300,
      }, {
        opacity: 0,
        time: 50 * i + 1000,
      }, 'linear');
    }
    xstep = (defender.x - 50 - defender.x) / 5;
    for (let i = 0; i < 5; i++) {
      scene.showEffect('purplewisp', {
        x: defender.x + 50 + xstep * (i + 1),
        y: (defender.y + 200) + ystep * (i + 1),
        z: defender.z + zstep * (i + 1),
        scale: 1.2,
        opacity: 1,
        time: 40 * i + 400,
      }, {
        opacity: 0,
        time: 50 * i + 1000,
      }, 'linear');
    }
    xstep = (defender.x - 100 - defender.x) / 5;
    for (let i = 0; i < 5; i++) {
      scene.showEffect('purplewisp', {
        x: defender.x + 100 + xstep * (i + 1),
        y: (defender.y + 200) + ystep * (i + 1),
        z: defender.z + zstep * (i + 1),
        scale: 0.6,
        opacity: 0.7,
        time: 40 * i + 500,
      }, {
        opacity: 0,
        time: 50 * i + 1000,
      }, 'linear');
    }
    xstep = (defender.x - 150 - defender.x) / 5;
    for (let i = 0; i < 5; i++) {
      scene.showEffect('purplewisp', {
        x: defender.x + 150 + xstep * (i + 1),
        y: (defender.y + 200) + ystep * (i + 1),
        z: defender.z + zstep * (i + 1),
        scale: 0.6,
        opacity: 0.7,
        time: 40 * i + 600,
      }, {
        opacity: 0,
        time: 50 * i + 1000,
      }, 'linear');
    }
    xstep = (defender.x - 200 - defender.x) / 5;
    for (let i = 0; i < 5; i++) {
      scene.showEffect('purplewisp', {
        x: defender.x + 200 + xstep * (i + 1),
        y: (defender.y + 200) + ystep * (i + 1),
        z: defender.z + zstep * (i + 1),
        scale: 0.6,
        opacity: 0.7,
        time: 40 * i + 700,
      }, {
        opacity: 0,
        time: 50 * i + 1000,
      }, 'linear');
    }
    scene.showEffect('shadowball', {
      x: defender.x,
      y: defender.y - 60,
      z: defender.z,
      scale: 1,
      xscale: 3,
      opacity: 0.5,
      time: 200,
    }, {
      scale: 3,
      xscale: 8,
      opacity: 0.1,
      time: 1300,
    }, 'linear', 'fade');
    scene.showEffect('shadowball', {
      x: defender.x,
      y: defender.y - 30,
      z: defender.z,
      opacity: 1,
      scale: 2,
      time: 200,
    }, {
      scale: 2.5,
      opacity: 0,
      time: 1500,
    }, 'linear', 'fade');
    scene.showEffect('purplewisp', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 0.7,
      scale: 3,
      time: 200,
    }, {
      scale: 9,
      opacity: 1,
      time: 1500,
    }, 'linear', 'fade');
  },
  corkscrewcrash(scene, [attacker, defender]) {
    scene.backgroundEffect('#000000', 1200, 0.3);
    scene.showEffect('impact', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      scale: 0,
      opacity: 0.5,
      time: 500,
    }, {
      scale: 3,
      opacity: 0,
      time: 800,
    }, 'linear');
    scene.showEffect('impact', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      scale: 0,
      opacity: 0.5,
      time: 700,
    }, {
      scale: 3,
      opacity: 0,
      time: 1000,
    }, 'linear');

    scene.showEffect('iceball', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 2,
      opacity: 1,
    }, {
      y: attacker.y + 90,
      opacity: 0,
      time: 200,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-165),
      y: defender.y + 170,
      z: defender.z,
      scale: 1,
      opacity: 0,
      time: 400,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 2,
      opacity: 0.5,
      time: 650,
    }, 'accel', 'explode');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 500,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 650,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 550,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 700,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 600,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 750,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 650,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 800,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 700,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 850,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 750,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 900,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 800,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 950,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 900,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 1050,
    }, 'accel');

    attacker.anim({
      y: defender.y + 120,
      xscale: 0,
      yscale: 0,
      opacity: 0,
      time: 300,
    }, 'accel');
    attacker.delay(825);
    attacker.anim({
      x: attacker.x,
      y: attacker.y + 40,
      z: attacker.behind(40),
      xscale: 1,
      yscale: 1,
      time: 1,
    });
    attacker.anim({
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      time: 250,
    }, 'decel');
    defender.delay(625);
    defender.anim({
      z: defender.behind(5),
      time: 75,
    }, 'swing');
    defender.anim({
      time: 75,
    }, 'swing');
    defender.anim({
      z: defender.behind(5),
      time: 75,
    }, 'swing');
    defender.anim({
      time: 75,
    }, 'swing');
    defender.anim({
      z: defender.behind(15),
      time: 200,
    }, 'decel');
    defender.anim({
      time: 350,
    }, 'swing');
  },
  infernooverdrive(scene, [attacker, defender]) {
    scene.backgroundEffect('linear-gradient(#421800 40%, #B8652F)', 800, 0.7);
    scene.backgroundEffect('#ffffff', 200, 0.7, 700);
    scene.backgroundEffect('#000000', 800, 0.7, 900);
    scene.showEffect('fireball', {
      x: attacker.x,
      y: attacker.y + 20,
      z: attacker.behind(-30),
      scale: 1,
      opacity: 0.3,
    }, {
      x: attacker.x,
      y: attacker.y,
      z: attacker.behind(-30),
      scale: 0.6,
      opacity: 1,
      time: 100,
    }, 'accel', 'fade');
    scene.showEffect('fireball', {
      x: attacker.x + 20,
      y: attacker.y,
      z: attacker.behind(-30),
      scale: 1,
      opacity: 0.3,
      time: 100,
    }, {
      x: attacker.x,
      y: attacker.y,
      z: attacker.behind(-30),
      scale: 0.6,
      opacity: 1,
      time: 200,
    }, 'accel', 'fade');
    scene.showEffect('fireball', {
      x: attacker.x,
      y: attacker.y - 20,
      z: attacker.behind(-30),
      scale: 1,
      opacity: 0.3,
      time: 200,
    }, {
      x: attacker.x,
      y: attacker.y,
      z: attacker.behind(-30),
      scale: 0.6,
      opacity: 1,
      time: 300,
    }, 'accel', 'fade');
    scene.showEffect('fireball', {
      x: attacker.x - 20,
      y: attacker.y,
      z: attacker.behind(-30),
      scale: 1,
      opacity: 0.3,
      time: 300,
    }, {
      x: attacker.x,
      y: attacker.y,
      z: attacker.behind(-30),
      scale: 0.6,
      opacity: 1,
      time: 400,
    }, 'accel', 'fade');

    scene.showEffect('flareball', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.behind(-30),
      scale: 3,
      opacity: 0.3,
    }, {
      scale: 0.6,
      opacity: 1,
      time: 300,
    }, 'decel', 'fade');
    scene.showEffect('flareball', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.behind(-30),
      scale: 3,
      opacity: 0.3,
      time: 100,
    }, {
      scale: 0.8,
      opacity: 0.6,
      time: 400,
    }, 'decel', 'fade');
    scene.showEffect('flareball', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.behind(-30),
      scale: 0.6,
      opacity: 0.8,
      time: 400,
    }, {
      x: defender.x,
      y: defender.y,
      z: defender.behind(20),
      scale: 5,
      opacity: 0.8,
      time: 800,
    }, 'accel', 'explode');

    scene.showEffect('flareball', {
      x: defender.x,
      y: defender.y - 60,
      z: defender.z,
      scale: 1,
      xscale: 3,
      opacity: 0.5,
      time: 900,
    }, {
      scale: 3,
      xscale: 8,
      opacity: 0.1,
      time: 1300,
    }, 'linear', 'fade');
    scene.showEffect('electroball', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 1,
      scale: 1,
      time: 900,
    }, {
      scale: 6,
      opacity: 0,
      time: 1100,
    }, 'linear');
    scene.showEffect('flareball', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 1,
      scale: 1,
      time: 1000,
    }, {
      scale: 6,
      opacity: 0,
      time: 1300,
    }, 'linear');
    scene.showEffect('wisp', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 1,
      scale: 5,
      time: 800,
    }, {
      scale: 12,
      opacity: 0.5,
      time: 1500,
    }, 'linear', 'fade');

    scene.showEffect('fireball', {
      x: defender.x + 40,
      y: defender.y,
      z: defender.z,
      scale: 0,
      opacity: 0.6,
      time: 800,
    }, {
      scale: 6,
      opacity: 0,
    }, 'linear');
    scene.showEffect('fireball', {
      x: defender.x - 40,
      y: defender.y - 20,
      z: defender.z,
      scale: 0,
      opacity: 0.6,
      time: 950,
    }, {
      scale: 6,
      opacity: 0,
    }, 'linear');
    scene.showEffect('fireball', {
      x: defender.x + 10,
      y: defender.y + 20,
      z: defender.z,
      scale: 0,
      opacity: 0.6,
      time: 1100,
    }, {
      scale: 6,
      opacity: 0,
    }, 'linear');

    defender.delay(825);
    defender.anim({
      z: defender.behind(20),
      time: 300,
    }, 'swing');
    defender.anim({
      time: 400,
    }, 'swing');
  },
  gigavolthavoc(scene, [attacker, defender]) {
    scene.backgroundEffect('#000000', 800, 0.7);
    scene.backgroundEffect('#ffffff', 200, 0.7, 700);
    scene.backgroundEffect('#000000', 800, 0.7, 900);
    scene.showEffect('electroball', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 8,
      opacity: 0,
      time: 0,
    }, {
      scale: 0,
      opacity: 0.5,
      time: 300,
    }, 'linear', 'fade');
    scene.showEffect('electroball', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 8,
      opacity: 0,
      time: 150,
    }, {
      scale: 0,
      opacity: 0.5,
      time: 500,
    }, 'linear', 'fade');
    scene.showEffect('lightning', {
      x: attacker.x - 10,
      y: attacker.y,
      z: attacker.z,
      scale: 0,
      opacity: 1,
      time: 200,
    }, {
      scale: 3,
      opacity: 0,
      time: 400,
    }, 'decel');
    scene.showEffect('lightning', {
      x: attacker.x + 10,
      y: attacker.y,
      z: attacker.z,
      scale: 0,
      opacity: 1,
      time: 350,
    }, {
      scale: 3,
      opacity: 0,
      time: 550,
    }, 'decel');

    scene.showEffect('electroball', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 0.8,
      opacity: 0.8,
      time: 600,
    }, {
      x: defender.x,
      y: defender.y,
      z: defender.behind(20),
      scale: 1.2,
      opacity: 0.8,
      time: 800,
    }, 'linear', 'explode');

    scene.showEffect('electroball', {
      x: defender.x,
      y: defender.y - 60,
      z: defender.z,
      scale: 1,
      xscale: 3,
      opacity: 1,
      time: 850,
    }, {
      scale: 2,
      xscale: 12,
      opacity: 0,
      time: 1250,
    }, 'linear', 'fade');
    scene.showEffect('electroball', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 0.7,
      scale: 1,
      time: 850,
    }, {
      scale: 6,
      opacity: 0,
      time: 1400,
    }, 'linear');
    scene.showEffect('wisp', {
      x: defender.x,
      y: defender.y + 350,
      z: defender.z,
      opacity: 1,
      scale: 3,
      yscale: 10,
      time: 850,
    }, {
      xscale: 0,
      opacity: 0.5,
      time: 1200,
    }, 'accel', 'fade');
    scene.showEffect('wisp', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 1,
      scale: 3,
      time: 850,
    }, {
      scale: 9,
      time: 1400,
    }, 'linear', 'explode');

    scene.showEffect('lightning', {
      x: defender.x + 40,
      y: defender.y,
      z: defender.z,
      scale: 0,
      opacity: 0.6,
      time: 800,
    }, {
      scale: 6,
      opacity: 0,
    }, 'linear');
    scene.showEffect('lightning', {
      x: defender.x - 40,
      y: defender.y - 20,
      z: defender.z,
      scale: 0,
      opacity: 0.6,
      time: 950,
    }, {
      scale: 6,
      opacity: 0,
    }, 'linear');
    scene.showEffect('lightning', {
      x: defender.x + 10,
      y: defender.y + 20,
      z: defender.z,
      scale: 0,
      opacity: 0.6,
      time: 1100,
    }, {
      scale: 6,
      opacity: 0,
    }, 'linear');

    defender.delay(825);
    defender.anim({
      z: defender.behind(20),
      opacity: 0.5,
      time: 400,
    }, 'swing');
    defender.anim({
      time: 400,
    }, 'swing');
  },
  twinkletackle(scene, [attacker, defender]) {
    scene.backgroundEffect('#FF99FF', 1700, 0.5);
    scene.showEffect('shine', {
      x: attacker.x - 10,
      y: attacker.y - 10,
      z: attacker.z,
      scale: 0.3,
      opacity: 0.6,
    }, {
      opacity: 0,
      time: 200,
    }, 'decel');
    scene.showEffect('shine', {
      x: attacker.x + 20,
      y: attacker.y - 30,
      z: attacker.z,
      scale: 0.2,
      opacity: 1,
      time: 0,
    }, {
      y: attacker.y + 40,
      opacity: 0,
      time: 250,
    }, 'accel');
    scene.showEffect('shine', {
      x: attacker.x + 20,
      y: attacker.y - 15,
      z: attacker.z,
      scale: 0.3,
      opacity: 0.6,
      time: 150,
    }, {
      opacity: 0,
      time: 250,
    }, 'decel');
    scene.showEffect('shine', {
      x: attacker.x - 20,
      y: attacker.y + 40,
      z: attacker.z,
      scale: 0.2,
      opacity: 1,
      time: 175,
    }, {
      y: attacker.y + 40,
      opacity: 0,
      time: 275,
    }, 'accel');
    scene.showEffect('shine', {
      x: attacker.x - 5,
      y: attacker.y + 15,
      z: attacker.z,
      scale: 0.3,
      opacity: 0.6,
      time: 100,
    }, {
      opacity: 0,
      time: 300,
    }, 'decel');
    scene.showEffect('shine', {
      x: attacker.x + 5,
      y: attacker.y - 10,
      z: attacker.z,
      scale: 0.3,
      opacity: 0.6,
      time: 125,
    }, {
      opacity: 0,
      time: 325,
    }, 'accel');

    scene.showEffect('impact', {
      x: defender.x,
      y: defender.y + 2,
      z: defender.behind(5),
      scale: 0,
      opacity: 0.2,
      time: 600,
    }, {
      scale: 2,
      opacity: 0,
      time: 900,
    }, 'linear');
    scene.showEffect('shine', {
      x: defender.x + 30,
      y: defender.y + 5,
      z: defender.z,
      scale: 0.3,
      opacity: 0.7,
      time: 600,
    }, {
      x: defender.x + 40,
      y: defender.y + 10,
      opacity: 0,
      time: 900,
    }, 'accel');
    scene.showEffect('shine', {
      x: defender.x - 30,
      y: defender.y - 10,
      z: defender.z,
      scale: 0.3,
      opacity: 0.7,
      time: 700,
    }, {
      x: defender.x - 40,
      y: defender.y - 20,
      opacity: 0,
      time: 900,
    }, 'accel');
    scene.showEffect('shine', {
      x: defender.x + 15,
      y: defender.y + 10,
      z: defender.z,
      scale: 0.3,
      opacity: 0.7,
      time: 700,
    }, {
      x: defender.x + 25,
      y: defender.y + 20,
      opacity: 0,
      time: 1000,
    }, 'accel');
    scene.showEffect('shine', {
      x: defender.x - 15,
      y: defender.y - 30,
      z: defender.z,
      scale: 0.3,
      opacity: 0.7,
      time: 800,
    }, {
      x: defender.x - 25,
      y: defender.y - 40,
      opacity: 0,
      time: 1100,
    }, 'accel');
    attacker.delay(200);
    attacker.anim({
      x: defender.x,
      y: defender.y,
      z: defender.behind(5),
      time: 375,
    }, 'accel');
    attacker.anim({
      x: defender.x,
      y: defender.y,
      z: defender.behind(20),
      time: 250,
    }, 'decel');
    attacker.anim({
      time: 700,
    }, 'ballistic2Back');
    defender.delay(600);
    defender.anim({
      x: defender.leftof(75),
      y: defender.y + 50,
      z: defender.behind(150),
      opacity: 0,
      time: 400,
    }, 'swing');
    defender.delay(500);
    defender.anim({
      opacity: 0,
      time: 1,
    });
    defender.anim({
      time: 400,
    });
  },
  pulverizingpancake(scene, [attacker, defender]) {
    scene.backgroundEffect('linear-gradient(#421800 40%, #B8652F)', 600, 0.7, 1200);
    scene.showEffect('iceball', {
      x: defender.x,
      y: defender.y - 60,
      z: defender.z,
      scale: 1,
      xscale: 3,
      opacity: 1,
      time: 1450,
    }, {
      scale: 2,
      xscale: 12,
      opacity: 0,
      time: 1850,
    }, 'linear', 'fade');
    scene.showEffect('iceball', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 0.7,
      scale: 1,
      time: 1450,
    }, {
      scale: 6,
      opacity: 0,
      time: 2000,
    }, 'linear');
    scene.showEffect('wisp', {
      x: defender.x,
      y: defender.y + 350,
      z: defender.z,
      opacity: 1,
      scale: 3,
      yscale: 10,
      time: 1450,
    }, {
      xscale: 0,
      opacity: 0.5,
      time: 1800,
    }, 'accel', 'fade');
    scene.showEffect('wisp', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      opacity: 1,
      scale: 3,
      time: 1450,
    }, {
      scale: 9,
      opacity: 0.7,
      time: 2000,
    }, 'linear', 'explode');

    attacker.anim({
      x: defender.x,
      y: defender.y + 50,
      z: defender.behind(-150),
      time: 400,
    }, 'ballistic');
    attacker.anim({
      x: defender.x,
      y: defender.y,
      z: defender.behind(-125),
      time: 200,
    }, 'ballistic2Back');
    attacker.anim({
      x: defender.x,
      y: defender.y - 7,
      z: defender.behind(-125),
      yscale: 0.7,
      time: 50,
    }, 'ballistic2Back');
    attacker.anim({
      x: defender.x,
      y: defender.y + 200,
      z: defender.behind(-30),
      time: 600,
    }, 'ballistic');
    attacker.anim({
      x: defender.leftof(-10),
      y: defender.y + 5,
      z: defender.behind(10),
      time: 200,
    });
    attacker.anim({
      time: 500,
    }, 'ballistic2Back');
    defender.delay(1450);
    defender.anim({
      y: defender.y - 10,
      z: defender.behind(5),
      yscale: 0.3,
      time: 50,
    }, 'swing');
    defender.anim({
      y: defender.y - 20,
      z: defender.behind(20),
      yscale: 0.3,
      time: 300,
    }, 'swing');
    defender.anim({
      time: 400,
    }, 'swing');
  },
  gmaxsteelsurge(scene, [attacker, defender]) {
    scene.backgroundEffect('#000000', 1200, 0.3);
    scene.showEffect('impact', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      scale: 0,
      opacity: 0.5,
      time: 500,
    }, {
      scale: 3,
      opacity: 0,
      time: 800,
    }, 'linear');
    scene.showEffect('impact', {
      x: defender.x,
      y: defender.y,
      z: defender.z,
      scale: 0,
      opacity: 0.5,
      time: 700,
    }, {
      scale: 3,
      opacity: 0,
      time: 1000,
    }, 'linear');

    scene.showEffect('iceball', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 2,
      opacity: 1,
    }, {
      y: attacker.y + 90,
      opacity: 0,
      time: 200,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-165),
      y: defender.y + 170,
      z: defender.z,
      scale: 1,
      opacity: 0,
      time: 400,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 2,
      opacity: 0.5,
      time: 650,
    }, 'accel', 'explode');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 500,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 650,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 550,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 700,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 600,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 750,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 650,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 800,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 700,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 850,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 750,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 900,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 800,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 950,
    }, 'accel');
    scene.showEffect('iceball', {
      x: defender.leftof(-65),
      y: defender.y + 90,
      z: defender.z,
      scale: 3,
      yscale: 3.3,
      opacity: 0.8,
      time: 900,
    }, {
      x: defender.leftof(10),
      y: defender.y - 20,
      z: defender.behind(-10),
      scale: 0,
      xscale: 0,
      yscale: 0,
      time: 1050,
    }, 'accel');

    attacker.anim({
      y: defender.y + 120,
      xscale: 0,
      yscale: 0,
      opacity: 0,
      time: 300,
    }, 'accel');
    attacker.delay(825);
    attacker.anim({
      x: attacker.x,
      y: attacker.y + 40,
      z: attacker.behind(40),
      xscale: 1,
      yscale: 1,
      time: 1,
    });
    attacker.anim({
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      time: 250,
    }, 'decel');
    defender.delay(625);
    defender.anim({
      z: defender.behind(5),
      time: 75,
    }, 'swing');
    defender.anim({
      time: 75,
    }, 'swing');
    defender.anim({
      z: defender.behind(5),
      time: 75,
    }, 'swing');
    defender.anim({
      time: 75,
    }, 'swing');
    defender.anim({
      z: defender.behind(15),
      time: 200,
    }, 'decel');
    defender.anim({
      time: 350,
    }, 'swing');

    scene.showEffect('greenmetal1', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 0.1,
      opacity: 0.5,
    }, {
      x: defender.leftof(-30),
      y: defender.y - 20,
      z: defender.z,
      scale: 0.3,
      opacity: 1,
    }, 'ballistic');
    scene.showEffect('greenmetal2', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 0.1,
      opacity: 0.5,
      time: 250,
    }, {
      x: defender.leftof(35),
      y: defender.y - 15,
      z: defender.z,
      scale: 0.3,
      opacity: 1,
    }, 'ballistic');
    scene.showEffect('greenmetal1', {
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      scale: 0.1,
      opacity: 0.5,
      time: 125,
    }, {
      x: defender.leftof(50),
      y: defender.y - 10,
      z: defender.z,
      scale: 0.3,
      opacity: 1,
    }, 'ballistic');
  },
}
