'use strict';
/* Parallel Worlds — moteur de jeu : physique, combat, IA, HUD, réseau
   Salon jusqu'à 4 combattants (solo avec IA ou en ligne en étoile via l'hôte),
   9 personnages collectionnables (NOVA au départ, les 8 autres via la gacha),
   duel de rythme conservé. Économie : 1 KO du joueur local = 1 pièce. */

// ----- Réglages de gameplay -----
const GRAV = 0.34;
const MAX_FALL = 7.2;
const MOVE_SPEED = 1.7;
// Déplacements lissés : le combattant rejoint sa vitesse cible par approche
// exponentielle (départs, inversions et arrêts en courbe douce, aucun à-coup au
// plafond de vitesse). Vitesses max, sauts et reculs inchangés : l'équilibre
// de combat ne bouge pas, seul le mouvement gagne en fluidité.
const GROUND_SMOOTH = 0.22;   // réactivité au sol (× char.acc)
const AIR_SMOOTH = 0.15;      // contrôle aérien (× char.acc)
const FRICTION = 0.78;        // glisse d'arrêt plus douce qu'avant (0.72)
const STOP_SNAP = 0.08;       // sous ce seuil on s'arrête net (fin de glisse propre)
const JUMP_V = 6.3;
const AIR_JUMPS = 1;
const COYOTE = 5;
const JUMP_BUFFER = 5;

const ATK_STARTUP = 3, ATK_ACTIVE = 4, ATK_RECOV = 9;   // attaque rapide
const CHARGE_FRAMES = 34;                                // ~0,57 s de charge
const SP_STARTUP = 3, SP_ACTIVE = 5, SP_RECOV = 14;     // frappe spéciale
const CHARGE_DRIFT = 0.16;                               // déplacement très léger pendant la charge

const QUICK_DMG = 6, QUICK_BASE = 2.1, QUICK_GROWTH = 0.034;
const SPECIAL_DMG = 13, SPECIAL_BASE = 3.6, SPECIAL_GROWTH = 0.075;

// ----- Onde d'énergie (attaque rapide à distance) et laser (spéciale à distance) -----
// Chaque personnage peut multiplier portée (wDist), vitesse (wSpeed), dégâts
// (wDmg), puissance du laser (lDmg) et durée de frappe (lHot).
const WAVE_SPEED = 3.4, WAVE_DIST = 64, WAVE_DMG = 5, WAVE_BASE = 1.8, WAVE_GROWTH = 0.02;
const LASER_HOT = 6, LASER_LIFE = 16;   // cadres où le laser frappe / durée visuelle

// ----- Orbes de KOJO, le dieu déchu -----
// J : orbe rouge qui EXPLOSE en zone et propulse tout ce qu'il touche (recul
//     radial renforcé, le souffle frappe tous les ennemis dans le rayon).
// K : orbe violet maudit — la victime passe à 400 % pendant 3 s SANS être
//     propulsée (aucun coup n'envoie « en orbite », elle encaisse sur place),
//     puis retrouve ses dégâts réels d'avant-coup.
const ORB_SPEED = 3.0, ORB_DIST = 88, ORB_DMG = 7, ORB_BASE = 4.1, ORB_GROWTH = 0.032, ORB_RAD = 27;
const CURSE_SPEED = 2.6, CURSE_DIST = 116, CURSE_DMG = 5, CURSE_MS = 180, CURSE_PCT = 400;

// ----- Personnages -----
// speed : vitesse de déplacement · acc : accélération · jmp : hauteur de saut
// atk : vitesse des animations d'attaque · chg : durée de charge
// out : dégâts infligés (et recul) · inn : dégâts encaissés · kbIn : recul encaissé
// rq : attaque rapide = onde à distance · rs : spéciale = laser à distance
// wDist/wSpeed/wDmg : portée, vitesse et dégâts de l'onde · lHot/lDmg : laser
// orb : J = orbe rouge explosif (KOJO) · curse : K = orbe violet à 400 % (KOJO)
// ai : force de l'IA aux commandes de ce personnage (0..1) — réactivité, parade,
// agressivité ET précision du combo de rythme (KOJO/ÉCLIPSE élitistes, TITAN naïf).
// pwr : note de puissance 1..8, affichée en étoiles sur les cartes de perso.
//
// RARETÉ = PUISSANCE DU PERSO LUI-MÊME, pas seulement de son IA :
//   · out    : les dégâts montent avec la rareté (0,90 → 1,45) et dopent TOUT,
//     le moteur multiplie chaque coup par out : corps à corps, onde, laser,
//     orbes et malédiction de KOJO.
//   · inn/kbIn : plus rare = plus solide. Signatures préservées : GAÏA garde la
//     carapace ultime du jeu, VORTEX reste le canon de verre, TITAN garde un
//     mince bonus de blindage pour survivre à son statut de piéton.
//   · atk/chg : plus rare = frappe et charge plus vite (KOJO le plus véloce,
//     TITAN le plus lent).
//   · speed/acc/jmp : les DIVIN rattrapent presque VOLT. Chaque perso garde UNE
//     signature où il rivalise au-dessus de sa rareté — VOLT le sprint (1,30,
//     intouchable), GAÏA la carapace (0,62, intouchable), VORTEX la portée pas
//     chère — mais il paie partout ailleurs : la puissance TOTALE suit toujours
//     la rareté.
// Ordre = rareté croissante : VORTEX le caster commun fragile, PRISME le
// LÉGENDAIRE blindé, KOJO — le plus rare — écrase tout le reste.
const CHAR_DEFS = [
  {
    id: 'nova', name: 'NOVA', tag: 'ÉQUILIBRE',
    desc: 'Universel : bon partout.',
    speed: 1, acc: 1, jmp: 1, atk: 1, chg: 1, out: 1, inn: 1, kbIn: 1, caster: false, ai: 0.5, pwr: 3
  },
  {
    id: 'titan', name: 'TITAN', tag: 'BASTION',
    desc: 'Le piéton cuirassé : lent et mou, mais encaisse.',
    speed: 0.72, acc: 0.66, jmp: 0.92, atk: 1.3, chg: 1.25, out: 0.9, inn: 0.84, kbIn: 0.86, caster: false, ai: 0.36, pwr: 1
  },
  {
    id: 'vortex', name: 'VORTEX', tag: 'TEMPÊTE',
    desc: 'Caster commun : portée sympa, carapace en carton.',
    speed: 0.9, acc: 0.9, jmp: 1, atk: 1.08, chg: 1.1, out: 0.96, inn: 1.42, kbIn: 1.12,
    caster: true, rq: true, rs: true, wDist: 1.45, wSpeed: 1.2, wDmg: 0.95, ai: 0.46, pwr: 2
  },
  {
    id: 'volt', name: 'VOLT', tag: 'ÉCLAIR',
    desc: 'Le sprinter : plus vite que sa rareté, frappe vite.',
    speed: 1.3, acc: 1.42, jmp: 1.1, atk: 0.8, chg: 0.85, out: 1.04, inn: 1.05, kbIn: 1.03, caster: false, ai: 0.55, pwr: 3
  },
  {
    id: 'orion', name: 'ORION', tag: 'CHASSEUR',
    desc: 'Flèche à distance, gros corps à corps.',
    speed: 1.05, acc: 1.1, jmp: 1.05, atk: 0.9, chg: 0.95, out: 1.14, inn: 0.98, kbIn: 1,
    caster: false, rq: true, wDist: 0.55, wSpeed: 1.5, wDmg: 1.15, ai: 0.6, pwr: 4
  },
  {
    id: 'gaia', name: 'GAÏA', tag: 'GARDIENNE',
    desc: 'La carapace ultime : rien ne passe.',
    speed: 0.82, acc: 0.8, jmp: 0.98, atk: 1.22, chg: 1.15, out: 1.24, inn: 0.62, kbIn: 0.66, caster: false, ai: 0.63, pwr: 5
  },
  {
    id: 'prisme', name: 'PRISME', tag: 'ARCANISTE',
    desc: 'Onde + laser, sans la fragilité.',
    speed: 1.14, acc: 1.16, jmp: 1.06, atk: 0.85, chg: 0.84, out: 1.32, inn: 0.88, kbIn: 0.9,
    caster: true, rq: true, rs: true, wDist: 1.7, wSpeed: 1.35, wDmg: 1.2, lHot: 1.25, ai: 0.68, pwr: 6
  },
  {
    id: 'eclipse', name: 'ÉCLIPSE', tag: 'DIVIN',
    desc: 'Onde + laser dévastateurs.',
    speed: 1.21, acc: 1.26, jmp: 1.12, atk: 0.76, chg: 0.72, out: 1.4, inn: 0.76, kbIn: 0.8,
    caster: true, rq: true, rs: true, wDist: 1.6, wSpeed: 1.45, wDmg: 1.35, lHot: 1.4, lDmg: 1.2, ai: 0.76, pwr: 7
  },
  {
    id: 'kojo', name: 'KOJO', tag: 'DIVIN',
    desc: 'Le plus rare, le plus fort : orbes + malédiction.',
    speed: 1.28, acc: 1.32, jmp: 1.16, atk: 0.72, chg: 0.68, out: 1.45, inn: 0.7, kbIn: 0.74,
    caster: true, rq: true, rs: true, orb: true, curse: true, ai: 0.85, pwr: 8
  }
];

const GUARD_DRAIN = 0.7, GUARD_REGEN = 0.65, GUARD_MIN_BLOCK = 8;   // bouclier omnidirectionnel et plus endurant
const RESPAWN_INVULN = 90;
const HITSTOP_MAX = 6;            // micro-gel d'impact maximal (solo uniquement, cosmétique)

// ----- Duel de rythme (déclenché quand une spéciale est bloquée) -----
// Musique : « Phantom Overdrive » (Pink Sound / Pixabay) — assets/duel.mp3 (original 256 kbps,
// importé par le workflow de déploiement). BPM analysé = 120.00 pile, grille de temps à 0 ms :
// le jeu démarre l'extrait sur un temps fort à 2,000 s et boucle sur 32 temps exactement
// (8 mesures, aucune dérive). Le fichier original n'a pas de trim gapless : le décodeur du
// navigateur entend exactement la grille mesurée, aucun délai d'encodeur à compenser.
const DUEL_BPM = 120;
const DUEL_BEAT = 60 / DUEL_BPM;
const DUEL_LEAD_BEATS = 3;        // battements d'intro avant la 1ʳᵉ flèche (la musique pose le tempo)
const DUEL_MAX_ERR = 3;           // le combo s'arrête dès qu'un duelliste cumule 3 ERREURS
const DUEL_ACCEL_FROM = 10;       // au-delà de 10 s : la vitesse (musique + flèches) accélère
const DUEL_ACCEL = 0.07;          // accélération progressive : +7 % de vitesse par seconde
const DUEL_NOTE_MAX = 260;        // notes pré-générées (couvrent largement le plafond de sécurité)
const DUEL_HARD_CAP = 50;         // plafond de sécurité (s) si personne ne faute
const DUEL_ZOOM = 2.05;           // zoom cinématique sur les deux duellistes (moitié gauche)
const DUEL_APPROACH = 1.1;        // temps de trajet d'une flèche vers sa cible (s)
const DUEL_WIN = 0.16;            // fenêtre de touche (± s autour du temps pile)
const DUEL_PERFECT = 0.07;        // fenêtre « PARFAIT »
const DUEL_MUSIC_START = 2.000;   // temps fort à 2,000 s pile dans la piste originale
const DUEL_LOOP_SECONDS = 16;     // boucle de 32 temps (8 mesures) : couvre tout le combo sans couture
const DUEL_LANE_COL = ['#ffd76e', '#8fd0ff', '#7cff6e', '#ff6e6e'];   // haut, bas, gauche, droite
const DUEL_SPARK_COLS = ['#ffd76e', '#fff3b0', '#ffbe3d'];            // étincelles jaunes des touches réussies
const DUEL_LANE_KEYS = [          // flèches + ZQSD/WASD (AZERTY et QWERTY acceptés)
  ['ArrowUp', 'KeyW', 'KeyZ'],
  ['ArrowDown', 'KeyS'],
  ['ArrowLeft', 'KeyA', 'KeyQ'],
  ['ArrowRight', 'KeyD']
];

// vitesse du combo à l'instant t : x1 jusqu'à 10 s, puis accélération PROGRESSIVE.
// Déterministe : les deux machines en ligne génèrent exactement les mêmes temps.
function duelSpeedAt(t) {
  return t <= DUEL_ACCEL_FROM ? 1 : 1 + DUEL_ACCEL * (t - DUEL_ACCEL_FROM);
}

function genDuelNotes(seed) {
  const rnd = mulberry(seed >>> 0);
  const notes = [];
  let tt = DUEL_LEAD_BEATS * DUEL_BEAT;   // 3 temps d'intro : la musique pose le tempo
  let l1 = -1, l2 = -1;
  for (let k = 0; k < DUEL_NOTE_MAX; k++) {
    let lane;
    do { lane = (rnd() * 4) | 0; } while (lane === l1 && lane === l2);
    l2 = l1; l1 = lane;
    // trois flux indépendants : « me » (joueur local), « att » (attaquant) et « def » (défenseur)
    notes.push({
      t: tt, lane: lane,
      me: { done: false, q: 0, h0: 0 },
      att: { done: false, q: 0, h0: 0 },
      def: { done: false, q: 0, h0: 0 }
    });
    tt += DUEL_BEAT / duelSpeedAt(tt);   // après 10 s, les flèches tombent de plus en plus vite
  }
  return notes;
}

const BLAST = { l: -70, r: VIEW_W + 70, t: -90, b: VIEW_H + 70 };

const STAGE = {
  main: { x: 40, y: 200, w: 400, h: 26 },
  plats: [
    { x: 84, y: 148, w: 72 },
    { x: 324, y: 148, w: 72 },
    { x: 204, y: 104, w: 72 }
  ]
};

let ATTACK_SEQ = 1;

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

const DUEL_UI = { cx: 362, cy: 158, off: 36, spawn: 78 };   // combo sur la MOITIÉ DROITE

function duelTargets() {
  // positions des 4 cibles du combo (moitié droite — les duellistes zooment à gauche)
  const cx = DUEL_UI.cx, cy = DUEL_UI.cy, off = DUEL_UI.off;
  return [
    { x: cx, y: cy - off },   // haut
    { x: cx, y: cy + off },   // bas
    { x: cx - off, y: cy },   // gauche
    { x: cx + off, y: cy }    // droite
  ];
}

function duelGlyph(ctx, x, y, lane, s, col) {
  // chevron pixel orienté selon la voie : 0 = haut, 1 = bas, 2 = gauche, 3 = droite
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate([0, Math.PI, -Math.PI / 2, Math.PI / 2][lane]);
  ctx.fillStyle = '#1a1c2c';
  tri(ctx, -s / 2 - 1.5, s * 0.55 + 1.5, s + 3, s * 1.25 + 2);
  ctx.fillStyle = col;
  tri(ctx, -s / 2, s * 0.55, s, s * 1.25);
  ctx.restore();
}

// ----- Combattant -----
class Fighter {
  constructor(pid, x, facing, charIdx) {
    this.pid = pid;
    this.charIdx = (charIdx === undefined) ? 0 : (charIdx | 0);
    this.char = CHAR_DEFS[this.charIdx] || CHAR_DEFS[0];
    this.skin = '';   // skin équipé (cosmétique — appliqué par applyLocalSkins)
    // animations d'attaque étirées ou raccourcies selon le personnage
    const m = this.char.atk;
    this.ASU = Math.max(2, Math.round(ATK_STARTUP * m));
    this.AAC = Math.max(2, Math.round(ATK_ACTIVE * m));
    this.ARC = Math.round(ATK_RECOV * m);
    this.SSU = Math.max(2, Math.round(SP_STARTUP * m));
    this.SAC = Math.max(2, Math.round(SP_ACTIVE * m));
    this.SRC = Math.round(SP_RECOV * m);
    this.CFR = Math.round(CHARGE_FRAMES * this.char.chg);
    this.spawnX = x;
    this.spawnFacing = facing;
    this.reset(x, facing);
  }
  reset(x, facing) {
    this.x = x;
    this.y = STAGE.main.y;
    this.px = x; this.py = this.y;   // position du pas précédent (interpolation de rendu)
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.onGround = false;
    this.jumps = 0;
    this.coyote = 0;
    this.damage = 0;
    this.stocks = 3;
    this.state = 'idle';
    this.stateT = 0;
    this.chargeT = 0;
    this.attackId = 0;
    this.lastHitId = -1;
    this.invuln = 0;
    this.hurtFlash = 0;
    this.hitstun = 0;
    this.guard = 100;
    this.guardLock = 0;
    this.dropT = 0;
    this.jumpBuf = 0;
    this.lastHitBy = -1;   // slot du dernier agresseur (attribution du kill → pièce)
    this.curseT = 0;       // malédiction de KOJO : cadres restants à 400 %
    this.curseSave = 0;    // dégâts réels mis de côté pendant la malédiction
    this.curseSk = '';     // skin du KOJO qui a jeté la malédiction (couleurs de l'aura)
  }
  get busy() {
    return this.state === 'attack' || this.state === 'special' || this.state === 'charge';
  }
  bbox() {
    return { x: this.x - 5, y: this.y - 17, w: 10, h: 17 };
  }
  attackBox() {
    // attaque à distance : l'onde / le laser remplace la boîte de mêlée
    if (this.state === 'attack' && this.char.rq) return null;
    if (this.state === 'special' && this.char.rs) return null;
    if (this.state === 'attack' && this.stateT >= this.ASU && this.stateT < this.ASU + this.AAC) {
      return { x: this.x + (this.facing > 0 ? 2 : -14), y: this.y - 15, w: 12, h: 11 };
    }
    if (this.state === 'special' && this.stateT >= this.SSU && this.stateT < this.SSU + this.SAC) {
      return { x: this.x + (this.facing > 0 ? 0 : -20), y: this.y - 19, w: 20, h: 19 };
    }
    return null;
  }
  outOfBounds() {
    return this.x < BLAST.l || this.x > BLAST.r || this.y < BLAST.t || this.y > BLAST.b;
  }
  startAttack() {
    this.state = 'attack';
    this.stateT = 0;
    this.attackId = ATTACK_SEQ++;
    this.vx += this.facing * 0.6;
    if (!this.char.rq) Sfx.swing(false);   // à distance : le son de l'onde part au tir
  }
  startCharge() {
    this.state = 'charge';
    this.stateT = 0;
    this.chargeT = 0;
    Sfx.charge();
  }
  releaseSpecial() {
    this.state = 'special';
    this.stateT = 0;
    this.attackId = ATTACK_SEQ++;
    this.vx += this.facing * 1.6;
    if (!this.char.rs) Sfx.special();   // à distance : le son du laser part au tir
  }
  guardBreak() {
    this.state = 'hurt';
    this.stateT = 0;
    this.hitstun = 45;
    this.guard = 0;
    this.guardLock = 180;
    this.vy = -2.5;
    this.vx = -this.facing * 1.6;
    this.onGround = false;
    this.hurtFlash = 12;
  }

  update(inp, g) {
    this.px = this.x; this.py = this.y;   // mémorise le pas précédent : le rendu interpole entre les deux
    this.stateT++;
    if (this.invuln > 0) this.invuln--;
    if (this.hurtFlash > 0) this.hurtFlash--;
    if (this.dropT > 0) this.dropT--;
    if (this.jumpBuf > 0) this.jumpBuf--;
    if (this.curseT > 0) {
      this.curseT--;
      // fin de la malédiction : la jauge retombe aux dégâts réels (accumulés dessous)
      if (this.curseT === 0) this.damage = Math.min(999, this.curseSave);
    }
    if (inp.jump) this.jumpBuf = JUMP_BUFFER;
    if (this.guardLock > 0) this.guardLock--;
    if (this.state !== 'block') this.guard = Math.min(100, this.guard + GUARD_REGEN);

    const acting = this.state !== 'hurt' && this.state !== 'ko';

    if (acting) {
      if (this.state === 'charge') {
        // déplacement très léger pendant la charge, amorcé en douceur
        const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        const drift = dir * MOVE_SPEED * CHARGE_DRIFT * this.char.speed;
        this.vx += (drift - this.vx) * 0.3;
        this.chargeT++;
        if (this.chargeT >= this.CFR) this.releaseSpecial();
      } else if (this.state === 'attack') {
        this.vx *= this.onGround ? FRICTION : 0.96;
        const total = this.ASU + this.AAC + this.ARC;
        if (this.stateT >= total) { this.state = 'idle'; this.stateT = 0; }
        else if (inp.atk && this.stateT >= total - 5) this.startAttack();
      } else if (this.state === 'special') {
        this.vx *= 0.9;
        if (this.stateT >= this.SSU + this.SAC + this.SRC) { this.state = 'idle'; this.stateT = 0; }
      } else if (this.state === 'block') {
        this.vx *= 0.5;
        this.guard -= GUARD_DRAIN;
        if (!inp.block || this.guard <= 0 || inp.atk || inp.sp) {
          if (this.guard <= 0) this.guardBreak();
          else { this.state = 'idle'; this.stateT = 0; }
        }
      } else {
        // idle / run / jump / fall — approche exponentielle de la vitesse cible :
        // départs, demi-tours et arrivées en courbe fluide (plus d'à-coup au cap)
        const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        const spd = MOVE_SPEED * this.char.speed;
        if (dir !== 0) {
          const k = Math.min(0.5, (this.onGround ? GROUND_SMOOTH : AIR_SMOOTH) * this.char.acc);
          this.vx += (dir * spd - this.vx) * k;
          this.facing = dir;
        } else if (this.onGround) {
          this.vx *= FRICTION;
          if (Math.abs(this.vx) < STOP_SNAP) this.vx = 0;   // fin de glisse nette, sans micro-vibration
        }

        if (this.jumpBuf > 0) {
          const grounded = this.onGround || this.coyote > 0;
          if (grounded) {
            this.vy = -JUMP_V * this.char.jmp;
            this.onGround = false;
            this.coyote = 0;
            this.jumpBuf = 0;
            this.jumps = AIR_JUMPS;
            Sfx.jump();
          } else if (this.jumps > 0) {
            this.vy = -JUMP_V * this.char.jmp;
            this.jumps--;
            this.jumpBuf = 0;
            if (g) g.addFx({ kind: 'shock', x: this.x, y: this.y + 7, life: 12, t: 0, small: true });   // anneau de vent au double saut
            Sfx.jump();
          }
        }
        if (inp.atk) this.startAttack();
        else if (inp.sp) this.startCharge();
        else if (inp.block && this.guard > GUARD_MIN_BLOCK && this.guardLock <= 0) {
          this.state = 'block';
          this.stateT = 0;
          Sfx.block();
        }
      }
    } else if (this.state === 'hurt') {
      if (this.stateT >= this.hitstun) { this.state = 'fall'; this.stateT = 0; }
    }

    // physique
    if (!inp.up && this.vy < -1.8) this.vy += 0.45;   // saut à hauteur variable
    if (inp.down && this.vy > 0) this.vy = Math.min(MAX_FALL, this.vy + 0.35);
    this.vy = Math.min(MAX_FALL, this.vy + GRAV);
    if (this.state === 'hurt' && this.onGround) this.vx *= 0.9;

    const prevY = this.y;
    this.x += this.vx;
    this.y += this.vy;

    const wasGround = this.onGround;
    this.onGround = false;
    if (this.vy >= 0) {
      let landY = null, thin = false;
      const m = STAGE.main;
      if (this.x > m.x - 3 && this.x < m.x + m.w + 3 && prevY <= m.y + 0.01 && this.y >= m.y) landY = m.y;
      for (const p of STAGE.plats) {
        if (this.dropT <= 0 && this.x > p.x + 1 && this.x < p.x + p.w - 1 && prevY <= p.y + 0.01 && this.y >= p.y) {
          if (landY === null || p.y < landY) { landY = p.y; thin = true; }
        }
      }
      if (landY !== null) {
        const fell = this.vy;   // vitesse de chute avant l'atterrissage
        this.y = landY;
        this.vy = 0;
        this.onGround = true;
        if (!wasGround) {
          this.jumps = AIR_JUMPS;
          if (g) {
            g.addFx({ kind: 'dust', x: this.x, y: this.y, life: 10, t: 0 });
            if (fell > 5.4) g.addFx({ kind: 'shock', x: this.x, y: this.y, life: 13, t: 0 });   // gros impact = onde de choc au sol
          }
          if (this.state === 'fall' || this.state === 'jump' || (this.state === 'hurt' && this.stateT >= this.hitstun)) {
            this.state = Math.abs(this.vx) > 0.35 ? 'run' : 'idle';
            this.stateT = 0;
          }
        }
        if (thin && inp.down) { this.dropT = 12; this.onGround = false; }
      }
    }
    if (wasGround && !this.onGround && this.vy >= 0) { this.coyote = COYOTE; this.jumps = AIR_JUMPS; }
    if (!this.onGround && this.coyote > 0) this.coyote--;
    if (this.state === 'run' && this.onGround && g && g.frame % 7 === 0) {
      g.addFx({ kind: 'dust', x: this.x - this.facing * 3, y: this.y, life: 8, t: 0, small: true });   // poussière de course
    }

    if (this.state === 'idle' || this.state === 'run' || this.state === 'jump' || this.state === 'fall') {
      let ns;
      if (!this.onGround) ns = this.vy < 0 ? 'jump' : 'fall';
      else ns = Math.abs(this.vx) > 0.35 ? 'run' : 'idle';
      if (ns !== this.state) { this.state = ns; this.stateT = 0; }
    }
  }
}

// ----- IA -----
// La force d'une IA dépend de SON personnage : le skill (0..1, CHAR_DEFS.ai)
// agit sur la réactivité, la parade, l'agressivité, la tenue de portée — et sur
// la précision du combo de rythme (duelSimBot). Plus le personnage est fort,
// plus son IA est redoutable.
class Bot {
  constructor(skill) {
    this.s = (typeof skill === 'number') ? Math.max(0, Math.min(1, skill)) : 0.5;
    this.hold = 0;
    this.hdir = 0;
    this.blockT = 0;
    this.atkCd = 0;
    this.spCd = 0;
  }
  update(me, foe) {
    const s = this.s;   // 0 = hésitant, 1 = duelliste éclair
    const out = { left: false, right: false, up: false, down: false, jump: false, atk: false, sp: false, block: false };
    if (this.atkCd > 0) this.atkCd--;
    if (this.spCd > 0) this.spCd--;
    if (this.blockT > 0) { this.blockT--; out.block = true; return out; }
    if (me.busy || me.state === 'hurt' || me.state === 'ko' || !foe) return out;
    if (this.hold > 0) {
      this.hold--;
      out.left = this.hdir < 0;
      out.right = this.hdir > 0;
      return out;
    }
    const dx = foe.x - me.x, dy = foe.y - me.y, adx = Math.abs(dx);
    // bots à distance (PRISME/VORTEX/ÉCLIPSE en caster, ORION en rq) : portée large,
    // d'autant mieux tenue que le skill est haut
    const ranged = me.char && (me.char.caster || me.char.rq);
    const reach = (ranged ? 56 : 26) + Math.round((ranged ? 14 : 8) * s);
    // réagir : parade (de plus en plus nette avec le skill)
    if ((foe.state === 'attack' || foe.state === 'charge') && adx < 46 && me.guard > 35 && Math.random() < 0.22 + 0.5 * s) {
      this.blockT = 12 + Math.round(14 * (1 - s));
      return out;
    }
    // laser en charge (rs / caster) : sauter pour l'éviter si aligné
    if (foe.state === 'charge' && foe.char && (foe.char.caster || foe.char.rs) && Math.abs(dy) < 12 && Math.random() < 0.28 + 0.45 * s) {
      out.jump = true;
      const dir = dx > 0 ? -1 : 1;
      out[dir > 0 ? 'right' : 'left'] = true;
      this.hold = 8;
      this.hdir = dir;
      return out;
    }
    if (foe.state === 'charge' && adx < 70 && Math.random() < 0.12 + 0.3 * s) {
      out.jump = true;
      const dir = dx > 0 ? -1 : 1;
      out[dir > 0 ? 'right' : 'left'] = true;
      this.hold = 8;
      this.hdir = dir;
      return out;
    }
    // maudit à 400 % par KOJO : garder ses distances jusqu'à la fin de la malédiction
    if (me.curseT > 0 && adx < 86) {
      const dir = dx > 0 ? -1 : 1;   // fuir le plus loin possible
      out[dir > 0 ? 'right' : 'left'] = true;
      if (me.onGround && Math.random() < 0.2 + 0.2 * s) out.jump = true;
      this.hold = 6;
      this.hdir = dir;
      return out;
    }
    if (adx > reach) {
      const dir = dx > 0 ? 1 : -1;
      out[dir > 0 ? 'right' : 'left'] = true;
      if (dy < -26 && me.onGround && Math.random() < 0.3 + 0.2 * s) out.jump = true;
      if (!me.onGround && dy < -10 && me.jumps > 0 && Math.random() < 0.25 + 0.25 * s) out.jump = true;
      this.hold = 4 + Math.floor(Math.random() * (9 - 5 * s));   // skill haut = décisions plus fréquentes
      this.hdir = dir;
    } else if (Math.abs(dy) < 24) {
      if (this.spCd === 0 && (foe.damage > 55 || Math.random() < 0.08 + 0.22 * s)) {
        out.sp = true;
        this.spCd = Math.round(150 - 45 * s);
        this.hold = 6;
        this.hdir = 0;
      } else if (this.atkCd === 0 && Math.random() < 0.45 + 0.3 * s) {
        out.atk = true;
        this.atkCd = Math.round(24 - 10 * s);
        this.hold = 6;
        this.hdir = dx > 0 ? 1 : -1;
      } else {
        const dir = dx > 0 ? -1 : 1;
        out[dir > 0 ? 'right' : 'left'] = true;
        this.hold = 8;
        this.hdir = dir;
      }
    }
    // sécurité : rester sur l'arène
    if (me.onGround) {
      if (me.x < 62 && out.left) { out.left = false; out.right = foe.x < me.x; }
      if (me.x > VIEW_W - 62 && out.right) { out.right = false; out.left = foe.x > me.x; }
      if (Math.random() < 0.01) out.jump = true;
    } else {
      if (me.x < STAGE.main.x) { out.right = true; out.left = false; }
      if (me.x > STAGE.main.x + STAGE.main.w) { out.left = true; out.right = false; }
    }
    return out;
  }
}

// ----- Partie -----
class Game {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d');
    if (this.ctx && this.ctx.imageSmoothingEnabled !== undefined) this.ctx.imageSmoothingEnabled = false;
    this.mode = 'menu';           // 'menu' | 'solo' | 'online'
    this.playing = false;
    this.over = false;
    this.paused = false;
    this.frame = 0;
    this.fx = [];
    this.shots = [];              // ondes arcaniques (PRISME)
    this.beams = [];              // lasers plein écran (spéciale PRISME)
    this.shake = 0;
    this.flash = 0;
    this.hitstop = 0;
    this.countdown = 0;
    this.msg = null;
    this.themeIdx = 0;
    this.fighters = [];           // un combattant par slot (0..3)
    this.me = 0;                  // slot du combattant local
    this.bots = {};               // slot → Bot (solo)
    this.remotes = {};            // slot → cible d'interpolation (en ligne)
    this.net = null;
    this.keys = {};
    this.edges = {};
    this.onGameOver = null;
    this.onReset = null;
    this.duel = null;           // duel de rythme en cours (le temps du monde est arrêté)
    this.bgDuel = null;         // duel d'IA résolu en arrière-plan (je n'y participe pas)
    this.duelWatch = null;      // bannière « duel en cours » quand je ne participe pas
    this.duelMusic = null;      // AudioBuffer de la musique du duel (chargé par main.js)
    this._musicSrc = null;
    this.onKill = null;         // KO attribué au joueur local → pièces (câblé par main.js)
    this.mp1 = null; this.mp2 = null; this.mp3 = null;   // mascottes du menu
    this._mcKey = null;
  }

  theme() { return WORLD_THEMES[this.themeIdx]; }
  mf() { return this.fighters[this.me]; }
  get p1() { return this.fighters[this.me]; }
  addFx(e) { this.fx.push(e); }
  addMsg(text, t) { this.msg = { text: text, t: t || 60 }; }

  // positions de départ équilibrées selon le nombre de combattants
  spawnPoints(n) {
    if (n <= 2) return [160, 320];
    if (n === 3) return [120, 240, 360];
    return [90, 190, 290, 390];
  }
  spawnFighters(chars) {
    const sp = this.spawnPoints(chars.length);
    this.fighters = [];
    for (let i = 0; i < chars.length; i++) {
      const f = new Fighter(i, sp[i], sp[i] < VIEW_W / 2 ? 1 : -1, chars[i] | 0);
      this.fighters.push(f);
    }
  }

  startSolo(aiCount, myChar) {
    this.mode = 'solo';
    this.net = null;
    this.me = 0;
    this.remotes = {};
    const n = Math.max(2, Math.min(4, (aiCount | 0) + 1));
    const chars = [(myChar | 0) % CHAR_DEFS.length];
    // IA : personnages parmi MON inventaire (le monde miroir renvoie mes propres
    // combattants) — la progression gacha garde son sens.
    const owned = (typeof PWA !== 'undefined' && PWA.session()) ? PWA.ownedIdx() : null;
    for (let i = 1; i < n; i++) {
      if (owned && owned.length) chars.push(owned[(Math.random() * owned.length) | 0]);
      else chars.push((Math.random() * CHAR_DEFS.length) | 0);
    }
    this.spawnFighters(chars);
    this.bots = {};
    // IA à la force de SON personnage (CHAR_DEFS.ai) : KOJO/ÉCLIPSE redoutables, TITAN bourrin
    for (let i = 1; i < n; i++) {
      const cd = CHAR_DEFS[chars[i] | 0] || CHAR_DEFS[0];
      this.bots[i] = new Bot(cd.ai !== undefined ? cd.ai : 0.5);
    }
    initArt(this.theme());
    this.resetMatch();
  }

  startOnlineMatch(themeIdx, chars, mySlot, net) {
    this.mode = 'online';
    this.net = net;
    this.bots = {};
    this.me = mySlot | 0;
    this.themeIdx = themeIdx | 0;
    this.spawnFighters(chars);
    this.remotes = {};
    for (let i = 0; i < this.fighters.length; i++) {
      if (i !== this.me) {
        const f = this.fighters[i];
        this.remotes[i] = { tx: f.x, ty: f.y, tvx: 0, tvy: 0 };
      }
    }
    initArt(this.theme());
    this.resetMatch();
  }

  begin() {
    this.over = false;
    this.countdown = 200;
    this.playing = true;
    this.fx = [];
    this.msg = null;
  }

  resetMatch() {
    this.abortDuel();
    for (const f of this.fighters) f.reset(f.spawnX, f.spawnFacing);
    for (const k of Object.keys(this.remotes)) {
      const r = this.remotes[k], f = this.fighters[k];
      if (f) { r.tx = f.spawnX; r.ty = STAGE.main.y; r.tvx = 0; r.tvy = 0; }
    }
    this.shots = [];
    this.beams = [];
    this.fx = [];
    this.msg = null;
    this.shake = 0;
    this.flash = 0;
    this.hitstop = 0;
    this.edges = {};
    this.begin();
    if (this.onReset) this.onReset();
  }

  nearestFoe(f) {
    let best = null, bd = 1e9;
    for (const o of this.fighters) {
      if (o === f || o.state === 'ko' || o.stocks <= 0) continue;
      const d = Math.abs(o.x - f.x) + Math.abs(o.y - f.y) * 0.5;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  buildInput() {
    const k = this.keys, e = this.edges;
    const inp = {
      left: !!(k['ArrowLeft'] || k['KeyA']),
      right: !!(k['ArrowRight'] || k['KeyD']),
      up: !!(k['ArrowUp'] || k['KeyW'] || k['Space']),
      down: !!(k['ArrowDown'] || k['KeyS']),
      jump: !!(e['ArrowUp'] || e['KeyW'] || e['Space']),
      atk: !!e['KeyJ'],
      sp: !!e['KeyK'],
      block: !!k['KeyL']
    };
    this.edges = {};
    return inp;
  }

  update() {
    this.frame++;
    // décroissance du tremblement d'écran par pas de simulation : identique sur
    // tous les écrans (60/120/144 Hz) au lieu de dépendre du taux de rendu
    if (this.shake > 0) { this.shake *= 0.84; if (this.shake < 0.4) this.shake = 0; }
    // positions des effets mémorisées une fois par pas : le rendu les interpole
    for (const e of this.fx) { e.px = e.x; e.py = e.y; }
    this.updateFx();
    if (this.flash > 0) this.flash--;
    if (this.msg && this.msg.t > 0) this.msg.t--;
    if (this.duelWatch && this.duelWatch.t > 0) this.duelWatch.t--;
    if (this.mode === 'menu' || !this.playing || this.over) {
      if (this.duel) this.abortDuel();
      return;
    }
    if (this.countdown > 0) { this.countdown--; return; }
    if (this.duel) { this.updateDuel(); return; }   // COMBO : le temps du monde est arrêté
    if (this.hitstop > 0) {                          // micro-gel d'impact (solo, purement cosmétique)
      this.hitstop--;
      this.updateFx();
      return;
    }
    this.updateBgDuel();   // duels d'IA en arrière-plan : le monde n'est pas gelé pour moi

    // entrées : joueur local + IA ; les combattants distants sont interpolés
    for (let i = 0; i < this.fighters.length; i++) {
      const f = this.fighters[i];
      if (i === this.me) {
        f.update(this.buildInput(), this);
      } else if (this.mode === 'solo') {
        const foe = this.nearestFoe(f);
        const inp = foe ? this.bots[i].update(f, foe)
          : { left: false, right: false, up: false, down: false, jump: false, atk: false, sp: false, block: false };
        f.update(inp, this);
      } else {
        this.updateRemoteState(i);
      }
    }

    this.updateShots();
    this.updateBeams();

    // effets au bon cadre d'animation : slash (corps à corps), onde et laser (PRISME)
    for (const f of this.fighters) {
      const mine = this.mode === 'solo' || f.pid === this.me;
      if (!mine) continue;
      if (f.state === 'attack' && f.stateT === f.ASU) {
        if (f.char.orb) this.spawnOrb(f);
        else if (f.char.rq) this.spawnWave(f);
        else this.addFx({ kind: 'slash', x: f.x, y: f.y, face: f.facing, big: false, life: 9, t: 0, pid: f.pid, acc: fxAccent(f) });
      }
      if (f.state === 'special' && f.stateT === f.SSU) {
        if (f.char.curse) this.fireCurse(f);
        else if (f.char.rs) this.fireLaser(f);
        else this.addFx({ kind: 'slash', x: f.x, y: f.y, face: f.facing, big: true, life: 13, t: 0, pid: f.pid, acc: fxAccent(f) });
      }
    }

    // collisions de mêlée : en solo tout le monde peut frapper, en ligne seul le joueur local
    if (this.mode === 'solo') {
      for (const f of this.fighters) {
        for (const o of this.fighters) {
          if (o.pid !== f.pid) this.tryHits(f, o, o.pid);
        }
      }
    } else {
      for (const o of this.fighters) {
        if (o.pid !== this.me) this.tryHits(this.mf(), o, o.pid);
      }
    }

    // motes d'énergie qui convergent vers le combattant pendant la charge
    for (const f of this.fighters) {
      if (f.state === 'charge' && this.frame % 3 === 0) {
        const a = Math.random() * 6.28, d0 = 13 + Math.random() * 7;
        const mx = f.x + Math.cos(a) * d0, my = f.y - 9 + Math.sin(a) * d0;
        this.addFx({ kind: 'pt', x: mx, y: my, vx: (f.x - mx) / 14, vy: (f.y - 9 - my) / 14, life: 14, t: 0, s: 1, c: fxAccent(f) });
      }
    }

    // zone de KO : en solo tout le monde, en ligne seulement le combattant local
    if (this.mode === 'solo') {
      for (const f of this.fighters) this.handleBlast(f);
    } else {
      this.handleBlast(this.mf());
      if (this.frame % 2 === 0) this.sendState();
    }
    this.handleRespawn();
  }

  updateFx() {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const e = this.fx[i];
      e.t++;
      if (e.vx) { e.x += e.vx; e.y += e.vy || 0; if (e.grav) e.vy = (e.vy || 0) + e.grav; }   // particules libres
      if (e.t >= e.life) this.fx.splice(i, 1);
    }
  }

  spawnWave(f) {
    const ch = f.char;
    this.shots.push({
      kind: 'wave',
      x: f.x + f.facing * 7, y: Math.round(f.y - 9),
      vx: f.facing * WAVE_SPEED * (ch.wSpeed || 1), dir: f.facing,
      d: 0, maxD: WAVE_DIST * (ch.wDist || 1), life: 60,
      slot: f.pid, charIdx: f.charIdx, sk: f.skin || '',
      out: ch.out, dmgMul: ch.wDmg || 1,
      base: WAVE_BASE * ch.out, growth: WAVE_GROWTH * ch.out,
      ghost: false
    });
    Sfx.wave();
  }

  spawnOrb(f) {
    // orbe rouge de KOJO : bombe filante qui explose au contact ou en fin de course
    this.shots.push({
      kind: 'orb',
      x: f.x + f.facing * 7, y: Math.round(f.y - 9),
      vx: f.facing * ORB_SPEED, dir: f.facing,
      d: 0, maxD: ORB_DIST, life: 70,
      slot: f.pid, charIdx: f.charIdx, sk: f.skin || '',
      out: f.char.out, dmgMul: f.char.wDmg || 1,
      ghost: false
    });
    Sfx.orbFire();
  }

  fireCurse(f) {
    // orbe violet maudit de KOJO : la victime passera à 400 % pendant 3 s
    this.shots.push({
      kind: 'curse',
      x: f.x + f.facing * 7, y: Math.round(f.y - 9),
      vx: f.facing * CURSE_SPEED, dir: f.facing,
      d: 0, maxD: CURSE_DIST, life: 90,
      slot: f.pid, charIdx: f.charIdx, sk: f.skin || '',
      out: f.char.out,
      ghost: false
    });
    this.shake = Math.max(this.shake, 4);
    Sfx.curseFire();
    // volutes violettes à la bouche d'émission
    for (let k = 0; k < 8; k++) {
      this.addFx({
        kind: 'pt', x: f.x + f.facing * 7, y: f.y - 9,
        vx: f.facing * (0.8 + Math.random() * 2), vy: (Math.random() * 2 - 1) * 1.4,
        life: 12 + (Math.random() * 6 | 0), t: 0, s: Math.random() < 0.5 ? 1 : 2,
        c: Math.random() < 0.5 ? '#ffffff' : '#b06cff'
      });
    }
  }

  fireLaser(f) {
    this.beams.push({
      kind: 'laser', slot: f.pid, dir: f.facing, sk: f.skin || '',
      x0: Math.round(f.x + f.facing * 6), y: Math.round(f.y - 9),
      t: 0, life: LASER_LIFE, hot: Math.round(LASER_HOT * (f.char.lHot || 1)),
      out: f.char.out, dmgMul: f.char.lDmg || 1, hitIds: {}, ghost: false
    });
    this.flash = Math.max(this.flash, 5);
    this.shake = Math.max(this.shake, 9);
    Sfx.laser();
    // débris d'énergie à la bouche d'émission
    const pal = fxPalette(f);
    for (let k = 0; k < 10; k++) {
      this.addFx({
        kind: 'pt', x: f.x + f.facing * 7, y: f.y - 9,
        vx: f.facing * (1 + Math.random() * 3), vy: (Math.random() * 2 - 1) * 1.6,
        life: 12 + (Math.random() * 6 | 0), t: 0, s: Math.random() < 0.5 ? 1 : 2,
        c: Math.random() < 0.5 ? '#ffffff' : pal.accentHi
      });
    }
  }

  updateShots() {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.px = s.x; s.py = s.y;   // pas précédent pour l'interpolation de rendu
      s.x += s.vx;
      s.d += Math.abs(s.vx);
      s.life--;
      // traînée d'étincelles
      if (!s.ghost && this.frame % 2 === 0) {
        const pal = shotPal(s);
        this.addFx({ kind: 'pt', x: s.x - Math.sign(s.vx) * 3, y: s.y + (Math.random() * 5 - 2.5), vx: -s.vx * 0.12, vy: 0, life: 8, t: 0, s: 1, c: s.colHi || pal.accentHi });
      }
      let dead = false, struck = false;
      // Les orbes fantômes (adverses) détonent visuellement sur un corps : les
      // dégâts réels arrivent séparément via « hit ». L'onde fantôme traverse.
      const canCollide = !s.ghost || s.kind === 'orb' || s.kind === 'curse';
      if (canCollide) {
        for (const f of this.fighters) {
          if (f.pid === s.slot || f.state === 'ko' || f.invuln > 0) continue;
          const bb = f.bbox();
          if (s.x > bb.x - 2 && s.x < bb.x + bb.w + 2 && s.y > bb.y - 1 && s.y < bb.y + bb.h + 1) {
            if (s.ghost) {
              this.detonate(s, true);   // orbe adverse : déflagration purement visuelle
            } else if (s.kind === 'orb') {
              this.detonate(s, false);  // orbe réel : explosion en zone
            } else if (s.kind === 'curse') {
              const hit = { dmg: Math.round(CURSE_DMG * s.out), base: 2.2 * s.out, growth: 0.03, dir: s.dir, big: false, curse: true, hx: Math.round(f.x), hy: Math.round(f.y - 9), a: s.slot };
              if (this.mode === 'online' && f.pid !== this.me) {
                f.lastHitBy = s.slot;   // attribution du kill : l'orbe frappe ici, on la mémorise aussi localement
                this.net.sendTo(f.pid, { t: 'hit', h: hit });
              }
              else this.applyHit(f, hit, this.fighters[s.slot]);
              this.addFx({ kind: 'spark', x: Math.round(s.x), y: Math.round(s.y), a: Math.random() * 6.28, c: shotPal(s).accentHi, life: 14, t: 0, big: false });
            } else {
              const hit = { dmg: Math.round(WAVE_DMG * s.out * (s.dmgMul || 1)), base: s.base, growth: s.growth, dir: s.dir, big: false, hx: Math.round(f.x), hy: Math.round(f.y - 9), a: s.slot };
              if (this.mode === 'online' && f.pid !== this.me) {
                f.lastHitBy = s.slot;   // attribution du kill : l'onde frappe ici, on la mémorise aussi localement
                this.net.sendTo(f.pid, { t: 'hit', h: hit });
              }
              else this.applyHit(f, hit, this.fighters[s.slot]);
              this.addFx({ kind: 'spark', x: Math.round(s.x), y: Math.round(s.y), a: Math.random() * 6.28, c: '#ffffff', life: 12, t: 0, big: false });
              this.addFx({ kind: 'star', x: Math.round(s.x), y: Math.round(s.y), life: 10, t: 0, big: false });
              this.shake = Math.max(this.shake, 2);
            }
            dead = true; struck = true;
            break;
          }
        }
      }
      if (!dead && (s.life <= 0 || s.d >= s.maxD)) {
        dead = true;
        if (s.kind === 'orb') this.detonate(s, s.ghost);            // bombe : explose aussi en fin de course
        else if (s.kind === 'curse') this.cursePuff(s);              // malédiction manquée : se dissipe en gerbe violette
      }
      if (dead) {
        if (!struck && !s.ghost && s.kind === 'wave') this.addFx({ kind: 'spark', x: Math.round(s.x), y: Math.round(s.y), a: 0, c: shotPal(s).accentHi, life: 8, t: 0, big: false });
        this.shots.splice(i, 1);
      }
    }
  }

  // explosion de l'orbe rouge : souffle en zone, dégâts + propulsion radiale
  // (les couleurs suivent le skin de KOJO : braise, lumière ou confettis de NOËL)
  detonate(s, visualOnly) {
    const X = Math.round(s.x), Y = Math.round(s.y);
    const sk = (s.sk && SKIN_FX[s.sk]) ? s.sk : '';
    this.addFx({ kind: 'ring', x: X, y: Y, life: 28, t: 0, a: Math.random() * 6.28 });
    this.addFx({ kind: 'burst', x: X, y: Y, c: sk ? SKIN_FX[sk].burst : '#ff9d5c', rad: ORB_RAD + 6, life: 15, t: 0 });
    const DEB = sk ? SKIN_FX[sk].debris : ['#ff5b4a', '#ff9d5c', '#ffd76e', '#ffffff'];
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * 6.28, sp = 1 + Math.random() * 3.2;
      this.addFx({
        kind: 'pt', x: X, y: Y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2, grav: 0.12,
        life: 16 + (Math.random() * 9 | 0), t: 0, s: 1 + (Math.random() * 2 | 0),
        c: DEB[k & 3]
      });
    }
    this.shake = Math.max(this.shake, 7);
    this.flash = Math.max(this.flash, 3);
    Sfx.explosion();
    if (visualOnly) return;   // orbe adverse : le spectacle suffit (les dégâts arrivent via t/hit)
    // zone de souffle : tout ennemi dans le rayon est propulsé hors du blast
    for (const f of this.fighters) {
      if (f.pid === s.slot || f.state === 'ko' || f.invuln > 0) continue;
      const dx = f.x - s.x, dy = (f.y - 9) - s.y;
      if (dx * dx + dy * dy > ORB_RAD * ORB_RAD) continue;
      const dir = dx === 0 ? s.dir : (dx > 0 ? 1 : -1);   // recul radial : on fuit l'explosion
      const hit = {
        dmg: Math.round(ORB_DMG * s.out * (s.dmgMul || 1)),
        base: ORB_BASE * s.out, growth: ORB_GROWTH * s.out,
        dir: dir, big: false, boom: true,
        hx: Math.round(f.x), hy: Math.round(f.y - 9), a: s.slot
      };
      if (this.mode === 'online' && f.pid !== this.me) {
        f.lastHitBy = s.slot;   // attribution du kill : le souffle frappe ici aussi
        this.net.sendTo(f.pid, { t: 'hit', h: hit });
      }
      else this.applyHit(f, hit, this.fighters[s.slot]);
    }
  }

  // l'orbe violet manque sa cible : gerbe spectrale sans dégâts
  cursePuff(s) {
    const X = Math.round(s.x), Y = Math.round(s.y);
    const sk = (s.sk && SKIN_FX[s.sk]) ? s.sk : '';
    const CP = sk ? SKIN_FX[sk].curse : ['#b06cff', '#e2ccff'];
    this.addFx({ kind: 'burst', x: X, y: Y, c: sk ? SKIN_FX[sk].burst : '#b06cff', rad: 14, life: 12, t: 0 });
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * 6.28, sp = 0.6 + Math.random() * 1.6;
      this.addFx({ kind: 'pt', x: X, y: Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 12 + (Math.random() * 6 | 0), t: 0, s: 1, c: CP[k % 2] });
    }
  }

  updateBeams() {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.t++;
      if (!b.ghost && b.t <= b.hot) {
        const xa = Math.min(b.x0, b.x0 + b.dir * 600);
        const xb = Math.max(b.x0, b.x0 + b.dir * 600);
        for (const f of this.fighters) {
          if (f.pid === b.slot || f.state === 'ko' || f.invuln > 0 || b.hitIds[f.pid]) continue;
          const bb = f.bbox();
          if (bb.x + bb.w > xa && bb.x < xb && bb.y <= b.y + 3 && bb.y + bb.h >= b.y - 3) {
            b.hitIds[f.pid] = 1;
            const hit = { dmg: Math.round(SPECIAL_DMG * b.out * (b.dmgMul || 1)), base: SPECIAL_BASE, growth: SPECIAL_GROWTH, dir: b.dir, big: true, hx: Math.round(f.x), hy: b.y, a: b.slot };
            if (this.mode === 'online' && f.pid !== this.me) {
              f.lastHitBy = b.slot;   // attribution du kill : le laser frappe ici, on la mémorise aussi localement
              this.net.sendTo(f.pid, { t: 'hit', h: hit });
            }
            else this.applyHit(f, hit, this.fighters[b.slot]);
            this.addFx({ kind: 'spark', x: hit.hx, y: b.y, a: Math.random() * 6.28, c: '#ffffff', life: 14, t: 0, big: true });
            this.addFx({ kind: 'star', x: hit.hx, y: b.y, life: 14, t: 0, big: true });
            this.shake = Math.max(this.shake, 8);
          }
        }
      }
      if (b.t >= b.life) this.beams.splice(i, 1);
    }
  }

  tryHits(att, def, defSlot) {
    const box = att.attackBox();
    if (!box) return;
    if (att.lastHitId === att.attackId) return;
    if (def.invuln > 0 || def.state === 'ko') return;
    const bb = def.bbox();
    if (!rectsOverlap(box, bb)) return;
    att.lastHitId = att.attackId;
    def.lastHitBy = att.pid;   // attribution du kill (même via un envoi réseau)
    const spec = att.state === 'special';
    const hit = {
      dmg: Math.round((spec ? SPECIAL_DMG : QUICK_DMG) * att.char.out),
      base: (spec ? SPECIAL_BASE : QUICK_BASE) * att.char.out,
      growth: (spec ? SPECIAL_GROWTH : QUICK_GROWTH) * att.char.out,
      dir: att.facing,
      big: spec,
      hx: Math.round(def.x),
      hy: Math.round(def.y - 9),
      a: att.pid
    };
    if (this.mode === 'online' && defSlot !== this.me) this.net.sendTo(defSlot, { t: 'hit', h: hit });
    else this.applyHit(def, hit, att);
    const skf = (att.skin && SKIN_FX[att.skin]) ? SKIN_FX[att.skin].spark : null;
    this.addFx({ kind: 'spark', x: hit.hx, y: hit.hy, a: Math.random() * 6.28, c: skf ? skf[spec ? 0 : 1] : (spec ? '#ffd76e' : '#ffffff'), life: 14, t: 0, big: spec });
    this.addFx({ kind: 'star', x: hit.hx, y: hit.hy, life: spec ? 14 : 10, t: 0, big: spec });
    this.shake = Math.max(this.shake, spec ? 7 : 2);
  }

  applyHit(def, hit, att) {
    if (def.invuln > 0 || def.state === 'ko') return;
    def.lastHitBy = att ? att.pid : -1;   // attribution du kill → pièce
    const blocked = def.state === 'block';   // bouclier omnidirectionnel : protège toutes les directions
    if (hit.big) {
      if (blocked) {
        // spéciale bloquée → duel de rythme. Il n'est montré qu'aux deux protagonistes :
        // les autres joueurs reçoivent une simple bannière « duel en cours » et continuent.
        Sfx.block();
        this.addFx({ kind: 'spark', x: def.x + def.facing * 7, y: def.y - 9, a: 0, c: '#8fd0ff', life: 12, t: 0, big: true });
        const seed = (Math.random() * 4294967296) >>> 0;
        const involved = this.mode === 'solo'
          ? (att === this.mf() || def === this.mf())
          : (att.pid === this.me || def.pid === this.me);
        if (this.mode === 'online') {
          this.net.sendTo(att.pid, { t: 'duel', seed: seed, ai: att.pid, di: def.pid });   // privé : attaquant
          this.net.sendTo(def.pid, { t: 'duel', seed: seed, ai: att.pid, di: def.pid });   // privé : défenseur
          this.net.send({ t: 'dueln', ai: att.pid, di: def.pid });                          // avis public
        }
        if (involved) this.startDuel(att, def, seed);
        else this.startBgDuel(att, def, seed);
        return;
      }
      // spéciale non protégée = élimination instantanée
      this.addFx({ kind: 'spark', x: Math.round(def.x), y: Math.round(def.y - 9), a: Math.random() * 6.28, c: '#ffd76e', life: 14, t: 0, big: true });
      this.addFx({ kind: 'star', x: Math.round(def.x), y: Math.round(def.y - 9), life: 16, t: 0, big: true });
      this.addFx({ kind: 'burst', x: Math.round(def.x), y: Math.round(def.y - 9), c: '#ffd76e', rad: 34, life: 16, t: 0 });
      this.doKO(def);
      this.addMsg('SPÉCIALE : ÉLIMINATION !', 80);
      return;
    }
    // dégâts modifiés par le personnage (inn) : VORTEX fragile +45 %, GAÏA -32 %, KOJO -22 %
    let dmg = Math.max(1, Math.round(hit.dmg * def.char.inn));
    let base = hit.base, growth = hit.growth;
    if (blocked) {
      dmg = Math.max(1, Math.round(dmg * 0.15));
      base *= 0.22;
      growth *= 0.22;
      def.guard -= 12;
      if (typeof Haptics !== 'undefined') {          // vibrations (mode MOBILE)
        if (def.pid === this.me) Haptics.block();    // je pare un coup
        else if (att && att.pid === this.me) Haptics.tap();  // mon coup est paré
      }
    }
    if (hit.curse && !blocked) {
      // malédiction de KOJO : la jauge grimpe à 400 % pendant 3 s. Les dégâts
      // réels (orbe inclus) passent dessous et reviennent à la fin du sort.
      // L'aura de la victime prend les couleurs du skin du KOJO lanceur.
      def.curseSave = Math.min(999, def.damage + dmg);
      def.damage = CURSE_PCT;
      def.curseT = CURSE_MS;
      def.curseSk = (att && att.skin) || '';
      this.addFx({ kind: 'ring', x: Math.round(def.x), y: Math.round(def.y - 9), life: 24, t: 0, a: Math.random() * 6.28 });
      this.addMsg('MALÉDICTION : 400 % PENDANT 3 S !', 70);
      Sfx.curseOn();
    } else if (def.curseT > 0) {
      // touché sous la malédiction : la jauge reste à 400 %, les dégâts s'accumulent dessous
      def.curseSave = Math.min(999, def.curseSave + dmg);
    } else {
      def.damage = Math.min(999, def.damage + dmg);
    }
    const kb = Math.min(12, base + def.damage * growth) * def.char.kbIn;
    if (blocked) {
      def.vx = hit.dir * kb;
      def.vy = 0;
      Sfx.block();
      this.addFx({ kind: 'spark', x: def.x + def.facing * 7, y: def.y - 9, a: 0, c: '#8fd0ff', life: 12, t: 0, big: false });
      this.addFx({ kind: 'dmg', x: def.x, y: def.y - 24, txt: '+' + dmg + '%', life: 30, t: 0 });
      this.shake = Math.max(this.shake, 2);
      if (def.guard <= 0) {
        def.guardBreak();
        this.addMsg('GARDE BRISÉE !', 70);
        Sfx.guardBreak();
      }
    } else {
      def.state = 'hurt';
      def.stateT = 0;
      def.hitstun = Math.min(26, 9 + Math.round(dmg * 1.1));
      // KOJO — malédiction : l'orbe maudit lui-même et tous les coups reçus pendant
      // les 3 s à 400 % n'entraînent AUCUNE propulsion — la victime encaisse sur
      // place (plus de projection « en orbite », les dégâts restent la punition).
      if (def.curseT <= 0) {
        def.vx = hit.dir * kb;
        def.vy = -kb * 0.62;
        def.onGround = false;
      }
      def.hurtFlash = 8;
      Sfx.hit(hit.big);
      if (typeof Haptics !== 'undefined') {          // vibrations (mode MOBILE)
        if (def.pid === this.me) Haptics.hurt(hit.big);      // je suis touché
        else if (att && att.pid === this.me) Haptics.tap();  // je touche (solo)
      }
      this.addFx({ kind: 'dmg', x: def.x, y: def.y - 24, txt: '+' + dmg + '%', life: 34, t: 0 });   // dégâts flottants
      if (this.mode === 'solo') this.hitstop = Math.min(HITSTOP_MAX, Math.max(this.hitstop, hit.big ? 5 : 2));
      this.shake = Math.max(this.shake, hit.big ? 8 : 3);
    }
  }

  handleBlast(f) {
    if (f.state === 'ko') return;
    if (!f.outOfBounds()) return;
    this.doKO(f);
    this.addMsg('KO !', 50);
  }

  // fin de partie : je suis éliminé → défaite ; tous les autres sont éliminés → victoire
  checkMatchEnd() {
    if (this.over || !this.playing) return;
    const me = this.fighters[this.me];
    if (!me) return;
    if (me.stocks <= 0) { this.endMatch('lose'); return; }
    const othersAlive = this.fighters.some((o) => o !== me && o.stocks > 0);
    if (!othersAlive) this.endMatch('win');
  }

  doKO(f) {
    if (f.state === 'ko') return;
    const ex = Math.max(10, Math.min(VIEW_W - 10, f.x));
    const ey = Math.max(10, Math.min(VIEW_H - 10, f.y));
    f.state = 'ko';
    f.stateT = 0;
    f.vx = 0;
    f.vy = 0;
    f.stocks = Math.max(0, f.stocks - 1);
    this.addFx({ kind: 'ring', x: ex, y: ey, life: 34, t: 0, a: Math.random() * 6.28 });
    this.addFx({ kind: 'burst', x: ex, y: ey, c: '#ffd76e', rad: 40, life: 18, t: 0 });
    const CONF = ['#ffd76e', '#ff5b6a', '#3ec5ff', '#ffffff'];
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.28, sp = 1.5 + Math.random() * 3.5;
      this.addFx({
        kind: 'pt', x: ex, y: ey,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.6, grav: 0.18,
        life: 26 + Math.floor(Math.random() * 14), t: 0,
        s: 1 + (Math.random() * 2 | 0), c: CONF[i & 3]
      });
    }
    if (this.mode === 'solo') this.hitstop = Math.min(HITSTOP_MAX, Math.max(this.hitstop, 5));
    this.flash = 7;
    this.shake = 12;
    Sfx.ko();
    // attribution signée : la machine de la victime sait qui a frappé en dernier
    // (elle applique tous les coups reçus via « hit » et le duel) — c'est la source de vérité.
    if (this.mode === 'online') this.net.send({ t: 'ko', i: f.pid, x: ex, y: ey, hb: f.lastHitBy });
    // kill attribué : dernier agresseur = joueur local → 1 pièce (via main.js)
    if (f.pid !== this.me && f.lastHitBy === this.me && this.onKill) this.onKill(f);
    if (typeof Haptics !== 'undefined') {              // vibrations (mode MOBILE)
      if (f.pid === this.me) Haptics.death();          // je suis éliminé
      else if (f.lastHitBy === this.me) Haptics.kill(); // KO infligé par moi
    }
    this.checkMatchEnd();
  }

  handleRespawn() {
    const list = this.mode === 'solo' ? this.fighters : [this.fighters[this.me]];
    for (const f of list) {
      if (!f) continue;
      if (f.state === 'ko' && f.stateT >= 50 && f.stocks > 0) {
        f.x = VIEW_W / 2;
        f.y = 70;
        f.px = f.x; f.py = f.y;   // téléportation : jamais d'interpolation à travers l'écran
        f.vx = 0;
        f.vy = 0;
        f.state = 'fall';
        f.stateT = 0;
        f.invuln = RESPAWN_INVULN;
        f.damage = 0;
        f.guard = 100;
        f.jumps = 0;
        f.hitstun = 0;
        f.hurtFlash = 0;
        f.lastHitBy = -1;   // nouvelle vie : on repart de zéro
        f.curseT = 0;        // la malédiction ne survit pas à une élimination
        f.curseSave = 0;
        f.curseSk = '';
      }
    }
  }

  // ================= DUEL DE RYTHME =================
  // Déclenché quand une spéciale est bloquée : le temps s'arrête et les deux
  // joueurs concernés calent leurs flèches sur le rythme de la musique.
  // Le moins d'erreurs gagne :
  //   - l'attaquant gagne → sa spéciale passe et un shot le défenseur ;
  //   - le défenseur gagne → l'attaquant meurt en se prenant un contre ;
  //   - égalité → avantage au défenseur.
  // Avec 3-4 joueurs en ligne, les autres continuent de jouer en voyant simplement
  // « DUEL EN COURS » ; en solo, un duel entre deux IA se joue en arrière-plan.

  startDuel(att, def, seed) {
    if (this.duel) return;
    if (seed === undefined || seed === null) seed = (Math.random() * 4294967296) >>> 0;
    seed = seed >>> 0;
    this.duel = {
      att: att, def: def,
      attSlot: att.pid, defSlot: def.pid,
      seed: seed,
      notes: genDuelNotes(seed),
      err: { me: 0, att: 0, def: 0 },   // erreurs : joueur local, attaquant IA, défenseur IA
      recv: {},                 // erreurs reçues du réseau, par slot
      phase: 'play',            // 'play' | 'wait' (résultats attendus) | 'result'
      t0F: this.frame,
      t0A: (this.duelMusic && Sfx.ctx) ? Sfx.ctx.currentTime : null,
      resultT: 0,
      winner: null,
      banner: '', sub: '',
      tick: -1,
      judges: [],
      sparks: [],               // étincelles jaunes des touches (PARFAIT / BIEN)
      rings: [],                // ondes de choc des touches réussies
      combo: 0,                 // enchaînement sans erreur (affiché à partir de 2)
      waitT: 0,
      zoom: 1                    // travelling de zoom sur les deux duellistes
    };
    att.lastHitId = att.attackId;   // la spéciale gelée ne re-touchera pas
    if (typeof Haptics !== 'undefined' && (att.pid === this.me || def.pid === this.me)) {
      Haptics.alert();                // le combo de rythme commence : petit signal
    }
    att.facing = def.x >= att.x ? 1 : -1;   // les duellistes se font face pour le cinématique
    def.facing = att.x >= def.x ? 1 : -1;
    att._poseT = 0; def._poseT = 0;
    this.shake = 0;
    this.flash = 0;
    this.msg = null;
    this.playDuelMusic();
    Sfx.duelStart();
  }

  abortDuel() {
    const had = !!this.duel;
    this.duel = null;
    this.bgDuel = null;
    this.duelWatch = null;
    if (had) this.stopDuelMusic();
  }

  // Duel d'IA en arrière-plan (solo) : deux IA ont bloqué une spéciale entre elles.
  // Je n'y participe pas : le monde continue et je vois juste « duel en cours ».
  startBgDuel(att, def, seed) {
    if (this.duel || this.bgDuel) return;
    this.bgDuel = {
      att: att, def: def,
      notes: genDuelNotes(seed),
      err: { att: 0, def: 0 },
      t: 0
    };
    att.lastHitId = att.attackId;
    this.duelWatch = { ai: att.pid, di: def.pid, t: 800 };
  }

  updateBgDuel() {
    const b = this.bgDuel;
    if (!b) return;
    if (b.att.state === 'ko' || b.def.state === 'ko') { this.bgDuel = null; this.duelWatch = null; return; }
    b.t += 1 / 60;
    this.duelSimBot(b, 'att', b.t);   // duel d'arrière-plan : pas d'effets, juste le résultat
    this.duelSimBot(b, 'def', b.t);
    // même règle que le vrai combo : premier à 3 erreurs (ou plafond de sécurité)
    if (b.err.att >= DUEL_MAX_ERR || b.err.def >= DUEL_MAX_ERR || b.t >= DUEL_HARD_CAP + 0.45) {
      const winnerRole = b.err.def <= b.err.att ? 'def' : 'atk';
      const att = b.att, def = b.def;
      this.bgDuel = null;
      this.duelWatch = null;
      this.applyDuelEnd(winnerRole, att, def);
    }
  }

  duelLabel(slot) {
    return this.mode === 'solo' ? 'IA ' + slot : 'P' + (slot + 1);
  }

  stopDuelMusic() {
    if (typeof Music !== 'undefined') { Music.stopDuel(); return; }   // et relance le fond sonore
    if (this._musicSrc) {
      try { this._musicSrc.stop(); } catch (e) {}
      this._musicSrc = null;
    }
  }

  playDuelMusic() {
    if (typeof Music !== 'undefined') { Music.playDuel(); return; }
    if (!(this.duelMusic && Sfx.ctx)) return;
    try {
      this.stopDuelMusic();
      const src = Sfx.ctx.createBufferSource();
      src.buffer = this.duelMusic.buf;
      src.loop = true;
      src.loopStart = DUEL_MUSIC_START;                       // temps fort de la piste
      src.loopEnd = DUEL_MUSIC_START + DUEL_LOOP_SECONDS;     // boucle alignée sur les temps : jamais de dérive
      src.connect(Sfx.ctx.destination);
      src.start(0, DUEL_MUSIC_START);
      this._musicSrc = src;
    } catch (e) { /* audio indisponible */ }
  }

  duelTime() {
    const d = this.duel;
    if (d.t0A !== null && Sfx.ctx) return Sfx.ctx.currentTime - d.t0A;
    return (this.frame - d.t0F) / 60;   // horloge de secours (audio indisponible)
  }

  duelJudge(txt, col) {
    const d = this.duel;
    d.judges.push({ t: this.duelTime(), txt: txt, col: col });
    if (d.judges.length > 6) d.judges.shift();
  }

  duelSparks(lane, q) {
    // étincelles jaunes qui giclent de la touche réussie : gerbe généreuse sur un
    // PARFAIT, petite gerbe sur un BIEN (aucun shake, réservé au PARFAIT)
    const d = this.duel;
    if (!d) return;
    const tg = duelTargets()[lane];
    const n = q === 2 ? 22 : 8;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.9;
      const sp = (q === 2 ? 115 : 60) * (0.5 + Math.random() * 0.8);
      const L = (q === 2 ? 0.5 : 0.32) * (0.7 + Math.random() * 0.6);
      d.sparks.push({
        x: tg.x, y: tg.y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: L, maxLife: L,
        s: q === 2 ? 3 : 2,
        col: DUEL_SPARK_COLS[(Math.random() * DUEL_SPARK_COLS.length) | 0]
      });
    }
  }

  duelPress(lane) {
    const d = this.duel;
    if (!d || d.phase !== 'play') return;
    const t = this.duelTime();
    let best = null, bestDt = 1e9;
    for (const n of d.notes) {
      if (n.lane !== lane || n.me.done) continue;
      const dt = Math.abs(t - n.t);
      if (dt < bestDt) { bestDt = dt; best = n; }
    }
    if (best && bestDt <= DUEL_WIN) {
      best.me.done = true;
      best.me.q = bestDt <= DUEL_PERFECT ? 2 : 1;
      best.me.h0 = t;
      d.combo = (d.combo || 0) + 1;
      Sfx.duelHit(best.me.q === 2, d.combo);   // la note monte avec l'enchaînement
      if (typeof Haptics !== 'undefined') {    // vibrations (mode MOBILE)
        if (best.me.q === 2) Haptics.perfect(); else Haptics.hit();
      }
      this.duelJudge(best.me.q === 2 ? 'PARFAIT !' : 'BIEN !', best.me.q === 2 ? '#ffd76e' : '#8fd0ff');
      d.rings = d.rings || [];
      d.rings.push({ x: duelTargets()[lane].x, y: duelTargets()[lane].y, rad: best.me.q === 2 ? 26 : 14, col: '#ffd76e', life: 0.45, maxLife: 0.45 });
      if (best.me.q === 2) {
        this.duelSparks(lane, 2);                 // gerbe d'étincelles jaunes depuis la touche
        this.shake = Math.max(this.shake, 16);    // gros camera shake
      } else {
        this.duelSparks(lane, 1);                 // petites étincelles, aucun tremblement
      }
      this.duelStrike(this.mf(), (d.att === this.mf()) ? d.def : d.att);   // ONDE DE CHOC JAUNE vers l'ennemi
    } else {
      d.combo = 0;
      d.err.me++;
      Sfx.duelMiss();
      if (typeof Haptics !== 'undefined') Haptics.miss();   // erreur : buzz d'avertissement
      this.duelJudge('ERREUR', '#ff6e6e');
      this.duelFail(this.mf(), (d.att === this.mf()) ? d.def : d.att);     // recul + 20 % + onde ROUGE
    }
  }

  // touche réussie au combo : le duelliste frappe — ONDE DE CHOC JAUNE (telle un
  // coup) qui file vers son ennemi : pose d'attaque du frappeur, grimace du frappé.
  duelStrike(from, to) {
    if (!from || !to || from === to) return;
    const dir = (to.x >= from.x) ? 1 : -1;
    this.addFx({
      kind: 'duelwave',
      x0: Math.round(from.x + dir * 6), y0: Math.round(from.y - 9),
      x1: Math.round(to.x - dir * 5), y1: Math.round(to.y - 9),
      life: 15, t: 0
    });
    from.state = 'attack'; from.stateT = 0; from._poseT = 13;
    to.state = 'hurt'; to.stateT = 0; to._poseT = 15;
    to.hurtFlash = Math.max(to.hurtFlash || 0, 4);
    to.x = Math.max(STAGE.main.x - 30, Math.min(STAGE.main.x + STAGE.main.w + 30, to.x - dir * 1.2));
  }

  // erreur au combo : le duelliste RECULE et encaisse 20 % — onde de choc rouge
  duelFail(f, foe) {
    if (!f) return;
    f.damage = Math.min(999, f.damage + 20);
    const away = foe ? (f.x >= foe.x ? 1 : -1) : (f.facing > 0 ? -1 : 1);
    f.x = Math.max(STAGE.main.x - 30, Math.min(STAGE.main.x + STAGE.main.w + 30, f.x + away * 4));
    f.state = 'hurt'; f.stateT = 0; f._poseT = 22;
    f.hurtFlash = Math.max(f.hurtFlash || 0, 6);
    this.addFx({ kind: 'ring', x: Math.round(f.x), y: Math.round(f.y - 9), life: 20, t: 0, a: Math.random() * 6.28, red: true });
    this.addFx({ kind: 'burst', x: Math.round(f.x), y: Math.round(f.y - 9), c: '#ff5b4a', rad: 16, life: 14, t: 0 });
    this.addFx({ kind: 'dmg', x: Math.round(f.x), y: Math.round(f.y - 26), txt: '+20 %', life: 30, t: 0 });
  }

  // IA du combo : la précision dépend de SON personnage (CHAR_DEFS.ai).
  // « live » = combo visible à l'écran → ondes et reculs joués en direct.
  duelSimBot(d, key, t, live) {
    const f = d[key];
    const foe = d[key === 'att' ? 'def' : 'att'];
    const skill = (f && f.char && f.char.ai !== undefined) ? f.char.ai : 0.5;
    const hitCh = 0.46 + 0.42 * skill;      // TITAN ≈ 63 % de touches, KOJO ≈ 79 %
    const perfectCh = 0.25 + 0.4 * skill;
    for (const n of d.notes) {
      if (!n[key].done && t >= n.t) {
        n[key].done = true;
        n[key].h0 = t;
        if (Math.random() < hitCh) {
          n[key].q = Math.random() < perfectCh ? 2 : 1;
          if (live) this.duelStrike(f, foe);
        } else {
          n[key].q = -1;
          d.err[key]++;
          if (live) this.duelFail(f, foe);
        }
      }
    }
  }

  updateDuel() {
    const d = this.duel;
    if (this.mode === 'online' && (!this.net || !this.net.connected())) { this.abortDuel(); return; }
    const t = this.duelTime();
    // vitesse du combo : x1 jusqu'à 10 s, puis accélération progressive — la
    // MUSIQUE accélère avec les flèches (playbackRate), toujours en phase
    const spd = duelSpeedAt(t);
    if (typeof Music !== 'undefined' && Music.setDuelRate) Music.setDuelRate(spd);
    if (this._musicSrc) { try { this._musicSrc.playbackRate.value = spd; } catch (e) {} }
    // étincelles et anneaux intégrés par pas de simulation (60 Hz fixe) : leur
    // vitesse ne dépend plus du taux de rafraîchissement de l'écran
    const dt = 1 / 60;
    for (let i = d.sparks.length - 1; i >= 0; i--) {
      const s = d.sparks[i];
      s.life -= dt;
      if (s.life <= 0) { d.sparks.splice(i, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.92;
      s.vy = s.vy * 0.92 + 55 * dt;   // frottement + légère gravité
    }
    const rings = d.rings || (d.rings = []);
    for (let i = rings.length - 1; i >= 0; i--) {
      const r0 = rings[i];
      r0.life -= dt;
      if (r0.life <= 0) rings.splice(i, 1);
    }
    // duellistes : poses animées pendant le gel du monde (les ondes de choc
    // posent les attaques et les grimaces) + pas précédent à jour (interpolation).
    // hurtFlash et invuln décroissent ICI : Fighter.update() n'est pas appelé
    // pendant le combo — sans ça, la « frame blanche » d'impact reste collée
    // au sprite jusqu'à la fin du combo (bug du PARFAIT bloqué tout en blanc).
    for (const f of this.fighters) {
      if (f.hurtFlash > 0) f.hurtFlash--;
      if (f.invuln > 0) f.invuln--;
    }
    const att = d.att, def = d.def;
    if (att.state !== 'ko') {
      att.px = att.x; att.py = att.y; att.stateT++;
      if (att._poseT > 0 && --att._poseT === 0) { att.state = 'idle'; att.stateT = 0; }
    }
    if (def.state !== 'ko') {
      def.px = def.x; def.py = def.y; def.stateT++;
      if (def._poseT > 0 && --def._poseT === 0) { def.state = 'idle'; def.stateT = 0; }
    }
    // touches du joueur local (flèches + ZQSD/WASD)
    for (let lane = 0; lane < 4; lane++) {
      const keys = DUEL_LANE_KEYS[lane];
      for (const kc of keys) {
        if (this.edges[kc]) { this.edges[kc] = false; this.duelPress(lane); }
      }
    }
    this.edges = {};
    const involved = d.att === this.mf() || d.def === this.mf();
    if (d.phase === 'play') {
      // métronome de secours si la musique n'est pas chargée
      const bi = Math.floor(t / DUEL_BEAT);
      if (!this.duelMusic && bi !== d.tick && t >= 0) { d.tick = bi; Sfx.duelTick(); }
      // IA : un flux indépendant par rôle bot (le duel peut opposer deux IA)
      if (this.mode === 'solo') {
        if (d.att !== this.mf()) this.duelSimBot(d, 'att', t, true);
        if (d.def !== this.mf()) this.duelSimBot(d, 'def', t, true);
      }
      for (const n of d.notes) {
        if (!n.me.done && t > n.t + DUEL_WIN) {
          n.me.done = true;
          n.me.q = -1;
          if (involved) {
            d.err.me++;
            Sfx.duelMiss();
            this.duelJudge('RATÉ', '#ff6e6e');
            this.duelFail(this.mf(), (d.att === this.mf()) ? d.def : d.att);
          }
        }
      }
      // FIN : plus de limite de 10 s — le combo dure jusqu'à ce que l'un des
      // deux duellistes cumule 3 ERREURS (ou plafond de sécurité)
      let done = false;
      if (d.err.me >= DUEL_MAX_ERR) done = true;
      if (this.mode === 'solo') {
        if (d.att !== this.mf() && d.err.att >= DUEL_MAX_ERR) done = true;
        if (d.def !== this.mf() && d.err.def >= DUEL_MAX_ERR) done = true;
      }
      if (t >= DUEL_HARD_CAP + 0.45) done = true;
      if (done) this.finishDuelPlay();
    } else if (d.phase === 'wait') {
      this.resolveDuel();   // résout dès que les erreurs attendues sont là (ou après timeout)
    } else if (d.phase === 'result') {
      d.resultT--;
      if (d.resultT <= 0) {
        const winnerRole = d.winner, att = d.att, def = d.def;
        this.abortDuel();
        this.applyDuelEnd(winnerRole, att, def);
      }
    }
  }

  finishDuelPlay() {
    const d = this.duel;
    if (!d || d.phase !== 'play') return;
    if (this.mode === 'online') {
      // seuls l'attaquant et le défenseur transmettent leurs erreurs
      if (d.att === this.mf() || d.def === this.mf()) this.net.send({ t: 'duelres', e: d.err.me, i: this.me });
      d.phase = 'wait';
      this.resolveDuel();
    } else {
      this.resolveDuel();
    }
  }

  resolveDuel() {
    const d = this.duel;
    if (!d || d.phase === 'result') return;
    const me = this.mf();
    let eAtk, eDef;
    if (this.mode === 'solo') {
      eAtk = d.att === me ? d.err.me : d.err.att;
      eDef = d.def === me ? d.err.me : d.err.def;
    } else {
      eAtk = d.att === me ? d.err.me : d.recv[d.attSlot];
      eDef = d.def === me ? d.err.me : d.recv[d.defSlot];
      if (eAtk === undefined || eDef === undefined) {
        d.waitT++;
        if (d.waitT < 300) return;              // ~5 s d'attente max, puis secours
        if (eAtk === undefined) eAtk = 999;
        if (eDef === undefined) eDef = 999;
      }
    }
    const defWins = eDef <= eAtk;   // égalité : avantage au défenseur (le contre)
    d.winner = defWins ? 'def' : 'atk';
    d.banner = defWins ? 'DÉFENSE RÉUSSIE !' : 'ATTAQUANT GAGNE !';
    d.sub = defWins ? 'CONTRE : +100 % !' : 'SPÉCIALE : +100 % !';
    const involved = this.mode === 'solo' || d.att === me || d.def === me;
    const localWon = defWins ? d.def === me : d.att === me;
    if (involved) { if (localWon) Sfx.duelWin(); else Sfx.duelLose(); }
    if (involved && typeof Haptics !== 'undefined') {    // vibrations (mode MOBILE)
      if (localWon) Haptics.kill(); else Haptics.miss(); // combo remporté ou perdu
    }
    d.phase = 'result';
    d.resultT = 100;
  }

  // fin du combo : PLUS DE ONE SHOT — le perdant encaisse 100 % SANS projection :
  // il encaisse sur place (flash, son, dégâts flottants et secousse conservés pour
  // le feedback). S'il sort de l'arène ensuite, le KO est crédité au vainqueur.
  applyDuelEnd(winnerRole, att, def) {
    const loser = winnerRole === 'atk' ? def : att;
    const winner = winnerRole === 'atk' ? att : def;
    winner.lastHitId = winner.attackId;
    loser.lastHitBy = winner.pid;   // le vainqueur du combo crédité si le perdant sort
    if (winner === this.mf() || this.mode === 'solo') { winner.state = 'idle'; winner.stateT = 0; winner._poseT = 0; }
    if (loser === this.mf() || this.mode === 'solo') {
      loser.damage = Math.min(999, loser.damage + 100);
      loser.state = 'hurt'; loser.stateT = 0; loser._poseT = 0;
      loser.hitstun = 26;
      loser.hurtFlash = 8;
      this.addFx({ kind: 'burst', x: Math.round(loser.x), y: Math.round(loser.y - 9), c: '#ffd76e', rad: 30, life: 16, t: 0 });
      this.addFx({ kind: 'dmg', x: Math.round(loser.x), y: Math.round(loser.y - 28), txt: '+100 %', life: 40, t: 0 });
      Sfx.hit(true);
      this.shake = Math.max(this.shake, 8);
      this.addMsg(winnerRole === 'atk' ? 'LA SPÉCIALE PASSE : +100 % !' : 'CONTRE : +100 % POUR L\'ATTAQUANT !', 90);
    }
    // en ligne, si le perdant est distant : sa machine applique ses propres 100 %
  }

  updateRemoteState(slot) {
    const r = this.remotes[slot], f = this.fighters[slot];
    if (!r || !f) return;
    f.px = f.x; f.py = f.y;   // pas précédent : le joueur distant est aussi interpolé
    if (f.state !== 'ko') {
      r.tvx *= 0.98;
      r.tvy = Math.min(MAX_FALL, r.tvy + GRAV);
      r.tx += r.tvx;
      r.ty += r.tvy;
    }
    f.x += (r.tx - f.x) * 0.35;
    f.y += (r.ty - f.y) * 0.35;
    f.stateT++;
    if (f.hurtFlash > 0) f.hurtFlash--;   // le flash de dégâts du joueur distant doit s'éteindre
    f.onGround = false;
  }

  sendState() {
    const f = this.mf();
    this.net.send({
      t: 'st',
      i: this.me,
      d: {
        x: Math.round(f.x * 10) / 10,
        y: Math.round(f.y * 10) / 10,
        vx: Math.round(f.vx * 100) / 100,
        vy: Math.round(f.vy * 100) / 100,
        f: f.facing,
        s: f.state,
        st: f.stateT,
        ch: f.chargeT,
        dmg: Math.round(f.damage),
        k: f.stocks,
        g: Math.round(f.guard),
        hf: f.hurtFlash,
        cu: f.curseT,          // malédiction de KOJO : cadres restants à 400 %
        cs: Math.round(f.curseSave)
      }
    });
  }

  onNetMsg(m) {
    if (!m || typeof m !== 'object' || this.mode !== 'online' || !this.fighters.length) return;
    switch (m.t) {
      case 'st': {
        if (this.duel) break;   // monde gelé pendant le combo
        const i = m.i | 0;
        const f = this.fighters[i];
        if (!f || i === this.me) break;
        const d = m.d || {};
        if (!d.s) break;
        const r = this.remotes[i] || (this.remotes[i] = { tx: f.x, ty: f.y, tvx: 0, tvy: 0 });
        r.tx = d.x;
        r.ty = d.y;
        r.tvx = d.vx || 0;
        r.tvy = d.vy || 0;
        if (f.state !== d.s) {
          f.stateT = 0;
          // réapparition distante : nouvelle vie, l'attribution du kill repart de zéro
          if (f.state === 'ko' && d.s === 'fall') { f.lastHitBy = -1; f.curseT = 0; f.curseSave = 0; f.curseSk = ''; }
          if (d.s === 'hurt') f.hurtFlash = 8;
          if (d.s === 'attack') {
            const ch = CHAR_DEFS[f.charIdx] || CHAR_DEFS[0];
            if (ch.orb) {
              // orbe rouge adverse : bombe fantôme, détonation purement visuelle (les dégâts arrivent via t/hit)
              this.shots.push({ kind: 'orb', x: f.x + (d.f || 1) * 7, y: Math.round(f.y - 9), vx: (d.f || 1) * ORB_SPEED, dir: d.f || 1, d: 0, maxD: ORB_DIST, life: 70, slot: i, charIdx: f.charIdx, sk: f.skin || '', ghost: true });
              Sfx.orbFire();
            } else if (ch.rq) {
              // onde adverse : double fantôme, purement visuel (les dégâts arrivent via t/hit)
              this.shots.push({ kind: 'wave', x: f.x + (d.f || 1) * 7, y: Math.round(f.y - 9), vx: (d.f || 1) * WAVE_SPEED * (ch.wSpeed || 1), dir: d.f || 1, d: 0, maxD: WAVE_DIST * (ch.wDist || 1), life: 60, slot: i, charIdx: f.charIdx, sk: f.skin || '', ghost: true });
              Sfx.wave();
            } else {
              Sfx.swing(false);
              this.addFx({ kind: 'slash', x: r.tx, y: r.ty, face: d.f || 1, big: false, life: 9, t: 0, pid: i, acc: fxAccent(f) });
            }
          }
          if (d.s === 'special') {
            const ch = CHAR_DEFS[f.charIdx] || CHAR_DEFS[0];
            if (ch.curse) {
              // orbe maudit adverse : fantôme violet, purement visuel (la malédiction arrive via t/hit)
              this.shots.push({ kind: 'curse', x: f.x + (d.f || 1) * 7, y: Math.round(f.y - 9), vx: (d.f || 1) * CURSE_SPEED, dir: d.f || 1, d: 0, maxD: CURSE_DIST, life: 90, slot: i, charIdx: f.charIdx, sk: f.skin || '', ghost: true });
              Sfx.curseFire();
            } else if (ch.rs) {
              // laser adverse : faisceau fantôme, purement visuel
              this.beams.push({ kind: 'laser', slot: i, dir: d.f || 1, sk: f.skin || '', x0: Math.round(f.x + (d.f || 1) * 6), y: Math.round(f.y - 9), t: 0, life: LASER_LIFE, hot: Math.round(LASER_HOT * (ch.lHot || 1)), ghost: true });
              this.flash = Math.max(this.flash, 3);
              Sfx.laser();
            } else {
              Sfx.swing(true);
              this.addFx({ kind: 'slash', x: r.tx, y: r.ty, face: d.f || 1, big: true, life: 13, t: 0, pid: i, acc: fxAccent(f) });
            }
          }
          if (d.s === 'charge') Sfx.charge();
        }
        f.state = d.s;
        f.facing = d.f || 1;
        f.chargeT = d.ch || 0;
        f.damage = d.dmg || 0;
        if (d.k !== undefined) f.stocks = d.k | 0;
        if (d.g !== undefined) f.guard = d.g | 0;
        if (d.hf !== undefined) f.hurtFlash = d.hf | 0;   // synchro du flash blanc de dégâts
        if (d.cu !== undefined) { f.curseT = d.cu | 0; f.curseSave = d.cs | 0; }   // synchro de la malédiction 400 %
        this.checkMatchEnd();
        break;
      }
      case 'hit': {
        if (this.duel) break;
        const h = m.h || {};
        const att = this.fighters[(h.a) | 0] || this.fighters[(this.me + 1) % this.fighters.length];
        const me = this.mf();
        this.applyHit(me, h, att);
        this.addFx({ kind: 'spark', x: h.hx || me.x, y: h.hy || (me.y - 9), a: Math.random() * 6.28, c: h.big ? '#ffd76e' : '#ffffff', life: 14, t: 0, big: !!h.big });
        this.addFx({ kind: 'star', x: h.hx || me.x, y: h.hy || (me.y - 9), life: h.big ? 14 : 10, t: 0, big: !!h.big });
        this.shake = Math.max(this.shake, h.big ? 7 : 3);
        break;
      }
      case 'ko': {
        const i = m.i | 0;
        const f = this.fighters[i];
        if (f && f.state !== 'ko') {
          f.state = 'ko';
          f.stateT = 0;
          f.stocks = Math.max(0, f.stocks - 1);
          // KO distant confirmé : attribution signée par la machine de la victime (hb).
          // Repli sur la mémoire locale si le message vient d'une version antérieure.
          const hb = (m.hb !== undefined) ? (m.hb | 0) : f.lastHitBy;
          f.lastHitBy = hb;   // notre copie locale reste cohérente pour la suite
          if (f.pid !== this.me && hb === this.me && this.onKill) this.onKill(f);
          if (typeof Haptics !== 'undefined' && hb === this.me) Haptics.kill();   // KO infligé en ligne
        }
        const ex = Math.max(10, Math.min(VIEW_W - 10, (m.x !== undefined) ? m.x : (f ? f.x : VIEW_W / 2)));
        const ey = Math.max(10, Math.min(VIEW_H - 10, (m.y !== undefined) ? m.y : (f ? f.y : 100)));
        this.addFx({ kind: 'ring', x: ex, y: ey, life: 34, t: 0, a: Math.random() * 6.28 });
        this.addFx({ kind: 'burst', x: ex, y: ey, c: '#ffd76e', rad: 40, life: 18, t: 0 });
        this.flash = 7;
        this.shake = 12;
        Sfx.ko();
        this.addMsg('KO !', 50);
        if (this.duelWatch && (this.duelWatch.ai === i || this.duelWatch.di === i)) this.duelWatch = null;
        this.checkMatchEnd();
        break;
      }
      case 'dueln':
        // avis public du duel : les spectateurs ne gèlent pas le monde, ils voient
        // juste la bannière « duel en cours » jusqu'au KO final
        if (!this.duel && (m.ai | 0) !== this.me && (m.di | 0) !== this.me) {
          this.duelWatch = { ai: m.ai | 0, di: m.di | 0, t: 800 };
        }
        break;
      case 'duel':
        // annonce privée (attaquant + défenseur uniquement) : gel du monde et combo
        if (this.duel) break;
        if (typeof m.seed === 'number') {
          const ai = this.fighters[(m.ai) | 0], di = this.fighters[(m.di) | 0];
          if (ai && di) this.startDuel(ai, di, m.seed >>> 0);
        }
        break;
      case 'duelres':
        if (this.duel) {
          this.duel.recv[(m.i) | 0] = m.e | 0;
          if (this.duel.phase === 'wait') this.resolveDuel();
          else if (this.duel.phase === 'play') this.finishDuelPlay();   // l'adversaire a ses 3 erreurs : ça s'arrête
        }
        break;
      case 'rematch':
        this.resetMatch();
        break;
    }
  }

  endMatch(result) {
    if (this.over) return;
    this.over = true;
    if (this.onGameOver) this.onGameOver(result);
    if (typeof Haptics !== 'undefined') {              // vibrations (mode MOBILE)
      if (result === 'win') Haptics.win(); else Haptics.lose();
    }
  }

  render(alpha) {
    const ctx = this.ctx;
    if (!this.fighters.length) { this.renderMenuScene(alpha); return; }
    const a = (alpha === undefined) ? 1 : alpha;
    const th = this.theme(), t = this.frame + a;   // temps continu : décors et haillons fluides à tout taux de rafraîchissement
    // positions de rendu interpolées entre les deux derniers pas de simulation :
    // c'est ce qui rend tout mouvement parfaitement fluide (60 / 120 / 144 Hz)
    for (const f of this.fighters) {
      if (f.px !== undefined) { f.rx = f.px + (f.x - f.px) * a; f.ry = f.py + (f.y - f.py) * a; }
      else { f.rx = f.x; f.ry = f.y; }
    }
    for (const s of this.shots) {
      if (s.px !== undefined) { s.rx = s.px + (s.x - s.px) * a; s.ry = s.py + (s.y - s.py) * a; }
    }
    for (const e of this.fx) {
      if (e.px !== undefined) { e.rx = e.px + (e.x - e.px) * a; e.ry = e.py + (e.y - e.py) * a; }
    }
    ctx.save();
    if (this.shake > 0.5) {
      // amplitude gérée par update() (décroissance par pas de simulation)
      ctx.translate(Math.round((Math.random() * 2 - 1) * this.shake), Math.round((Math.random() * 2 - 1) * this.shake));
    }
    if (this.duel) {
      // COMBO : AUCUN fond noir — le monde reste visible et la caméra ZOOME
      // sur les deux duellistes (moitié gauche), l'UI flèches est à droite
      this.drawDuelZoom(ctx, th, t);
    } else {
      drawBackground(ctx, th, t);
      drawStage(ctx, th, t);
      // les combattants distants d'abord, le combattant local au-dessus
      const order = [];
      for (let i = 0; i < this.fighters.length; i++) if (i !== this.me) order.push(this.fighters[i]);
      order.push(this.fighters[this.me]);
      for (const f of order) drawFighter(ctx, f, t);
      for (const s of this.shots) drawEffect(ctx, s);
      for (const b of this.beams) drawEffect(ctx, b);
      for (const e of this.fx) drawEffect(ctx, e);
    }
    if (this.flash > 0) {
      ctx.globalAlpha = Math.min(1, this.flash / 8);
      px(ctx, 0, 0, VIEW_W, VIEW_H, '#ffffff');
      ctx.globalAlpha = 1;
    }
    this.drawHUD(ctx);
    drawVignette(ctx);
    if (this.playing && this.countdown > 0) {
      let txt;
      if (this.countdown > 180) txt = 'PRÊTS ?';
      else if (this.countdown > 120) txt = '3';
      else if (this.countdown > 60) txt = '2';
      else if (this.countdown > 20) txt = '1';
      else txt = 'GO !';
      let size = (txt === '3' || txt === '2' || txt === '1') ? 26 : (txt === 'GO !' ? 18 : 14);
      if (txt === '3' || txt === '2' || txt === '1') {
        const k = this.countdown % 60;               // impulsion à chaque nouveau chiffre
        size *= 1 + Math.max(0, 9 - k) * 0.05;
      }
      if (txt === 'GO !') size *= 1 + Math.max(0, 8 - (20 - this.countdown)) * 0.04;
      drawCenter(ctx, txt, 108, size, '#ffd76e');
    }
    if (this.msg && this.msg.t > 0) drawCenter(ctx, this.msg.text, 140, 12, '#ffffff');
    if (this.duelWatch && this.duelWatch.t > 0) {
      // bannière des spectateurs : le duel des deux autres n'interrompt pas la partie
      ctx.globalAlpha = 0.6;
      px(ctx, 0, 112, VIEW_W, 20, '#0c0a1c');
      ctx.globalAlpha = 1;
      ctx.globalAlpha = 0.72 + 0.28 * Math.abs(Math.sin(t * 0.09));
      drawCenter(ctx, 'DUEL EN COURS : ' + this.duelLabel(this.duelWatch.ai) + ' vs ' + this.duelLabel(this.duelWatch.di), 122, 8, '#ff8a8a');
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (this.duel) this.drawDuelUI(ctx);   // l'UI du combo (moitié droite), sans tremblement
  }

  renderMenuScene(alpha) {
    const ctx = this.ctx, th = this.theme();
    const a = (alpha === undefined) ? 0 : alpha;
    const t = this.frame + a;   // temps continu : sauts des mascottes fluides à tout écran
    // lucioles et particules du menu : interpolées comme en combat
    for (const e of this.fx) {
      if (e.px !== undefined) { e.rx = e.px + (e.x - e.px) * a; e.ry = e.py + (e.y - e.py) * a; }
    }
    drawBackground(ctx, th, t);
    drawStage(ctx, th, t);
    // mascottes vivantes : les personnages possédés sautent en boucle (complétés
    // par TITAN/VORTEX/NOVA en teaser de gacha si l'inventaire est petit)
    const mk = this.mascotKey();
    if (!this.mp1 || this._mcKey !== mk.join()) {
      this._mcKey = mk.join();
      this.mp1 = new Fighter(0, 130, 1, mk[0]);
      this.mp2 = new Fighter(1, 240, -1, mk[1]);
      this.mp3 = new Fighter(2, 350, -1, mk[2]);
    }
    // mascottes vivantes : les 3 personnages sautent en boucle derrière le menu
    const hop = (ph) => {
      const k = (t + ph) % 300;
      return (k > 140 && k <= 200) ? -Math.sin(((k - 140) / 60) * Math.PI) * 24 : 0;
    };
    const h1 = hop(0), h2 = hop(100), h3 = hop(200);
    this.mp1.state = h1 >= 0 ? 'idle' : ((((t % 300) - 140) / 60 < 0.5) ? 'jump' : 'fall');
    this.mp2.state = h2 >= 0 ? 'idle' : (((((t + 100) % 300) - 140) / 60 < 0.5) ? 'jump' : 'fall');
    this.mp3.state = h3 >= 0 ? 'idle' : (((((t + 200) % 300) - 140) / 60 < 0.5) ? 'jump' : 'fall');
    this.mp1.y = STAGE.main.y + h1;
    this.mp2.y = STAGE.main.y + h2;
    this.mp3.y = STAGE.main.y + h3;
    drawFighter(ctx, this.mp1, t);
    drawFighter(ctx, this.mp2, t);
    drawFighter(ctx, this.mp3, t);
    // lucioles d'ambiance qui montent doucement
    if (Math.floor(t) % 90 === 0) {
      this.addFx({ kind: 'pt', x: 60 + Math.random() * 360, y: 130 + Math.random() * 60, vx: 0.2, vy: -0.35, life: 50, t: 0, s: 1, c: th.particles === 'clouds' ? '#fff7cf' : '#b06cff' });
    }
    for (const e of this.fx) drawEffect(ctx, e);
    drawVignette(ctx);
  }

  // clés des 3 mascottes du menu : inventaire du compte courant si connecté
  mascotKey() {
    let mk = [0, 1, 2];
    if (typeof PWA !== 'undefined' && PWA.session()) {
      const own = PWA.ownedIdx();
      if (own.length) {
        mk = own.slice(0, 3);
        for (const p of [1, 2, 3, 4, 5, 6, 7, 8, 0]) {
          if (mk.length >= 3) break;
          if (mk.indexOf(p) === -1) mk.push(p);
        }
      }
    }
    return mk;
  }

  drawHUD(ctx) {
    for (let i = 0; i < this.fighters.length; i++) {
      const f = this.fighters[i];
      const right = (i % 2) === 1;
      const oy = i >= 2 ? 56 : 5;
      const x = right ? VIEW_W - 14 : 14;
      let label;
      if (i === this.me) label = 'TOI';
      else if (this.mode === 'solo') label = this.fighters.length > 2 ? ('IA ' + i) : 'IA';
      else label = this.fighters.length > 2 ? ('P' + (i + 1)) : 'ADVERSAIRE';
      drawPlayerHUD(ctx, f, x, label, right, oy);
    }
    // compteur de pièces du compte connecté (haut centre, pièce dorée pixel)
    if (typeof PWA !== 'undefined' && PWA.session()) {
      const cx = VIEW_W / 2 - 18, cy = 9;
      px(ctx, cx - 1, cy - 1, 10, 10, '#1a1c2c');
      px(ctx, cx, cy, 8, 8, '#c9962e');
      px(ctx, cx + 1, cy + 1, 6, 6, '#ffd76e');
      px(ctx, cx + 1, cy + 1, 2, 2, '#fff3c4');
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1a1c2c';
      ctx.fillText(String(PWA.coins()), cx + 11, cy + 8);
      ctx.fillStyle = '#ffd76e';
      ctx.fillText(String(PWA.coins()), cx + 10, cy + 7);
    }
  }

  /* ===== COMBO : prises de vue ===== */

  /* drawDuelZoom — le monde de jeu REDÉSSINÉ NORMALEMENT (aucun fond noir),
     la caméra zoome sur les deux duellistes, moitié gauche de l'écran.
     Le zoom s'installe en douceur au déclenchement du combo (travelling). */
  drawDuelZoom(ctx, th, t) {
    const d = this.duel;
    if (d.zoom === undefined) d.zoom = 1;
    d.zoom += (DUEL_ZOOM - d.zoom) * 0.09;   // travelling d'entrée
    const att = d.att, def = d.def;
    const fx = (att.x + def.x) / 2;
    const fy = ((att.y + def.y) / 2) - 9;
    ctx.save();
    ctx.translate(Math.round(VIEW_W * 0.26), Math.round(VIEW_H * 0.56));
    ctx.scale(d.zoom, d.zoom);
    ctx.translate(-fx, -fy);
    drawBackground(ctx, th, t);
    drawStage(ctx, th, t);
    // duellistes en vedette (le combattant local toujours au-dessus)
    const order = [];
    for (const f of this.fighters) if (f !== att && f !== def && f !== this.mf()) order.push(f);
    if (att !== this.mf()) order.push(att);
    if (def !== this.mf()) order.push(def);
    order.push(this.mf());
    for (const f of order) drawFighter(ctx, f, t);
    for (const s of this.shots) drawEffect(ctx, s);
    for (const b of this.beams) drawEffect(ctx, b);
    for (const e of this.fx) drawEffect(ctx, e);
    ctx.restore();
  }

  /* drawDuelUI — la moitié DROITE de l'écran : cibles, flèches, pips
     d'erreurs (3 par duelliste), compteur, jugements, vitesse. Aucun fond
     noir : juste un léger dégradé de lisibilité côté flèches, le monde et
     les duellistes restent parfaitement visibles à gauche. */
  drawDuelUI(ctx) {
    const d = this.duel;
    const t = this.duelTime();
    const amLocal = d.att === this.mf();
    const involved = amLocal || d.def === this.mf();
    const me = this.mf();
    const other = amLocal ? d.def : d.att;
    const otherLabel = this.mode === 'solo' ? 'IA' : ('P' + ((other ? other.pid : 0) + 1));
    const otherKey = amLocal ? 'def' : 'att';
    const otherVal = this.mode === 'solo'
      ? d.err[otherKey]
      : (d.recv[d[otherKey + 'Slot']] !== undefined ? d.recv[d[otherKey + 'Slot']] : null);

    ctx.save();

    // dégradé de lisibilité sur la moitié droite (le monde reste visible dessous)
    const grad = ctx.createLinearGradient(VIEW_W / 2 - 14, 0, VIEW_W - 4, 0);
    grad.addColorStop(0, 'rgba(12,10,28,0)');
    grad.addColorStop(1, 'rgba(12,10,28,0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(VIEW_W / 2 - 14, 0, VIEW_W / 2 + 14, VIEW_H);

    // séparation dorée + coins de la zone de combo
    px(ctx, VIEW_W / 2, 2, 1, VIEW_H - 4, 'rgba(255,215,110,0.5)');
    px(ctx, VIEW_W / 2 + 5, 5, 11, 1, '#ffd76e'); px(ctx, VIEW_W / 2 + 5, 5, 1, 11, '#ffd76e');
    px(ctx, VIEW_W - 16, 5, 11, 1, '#ffd76e'); px(ctx, VIEW_W - 6, 5, 1, 11, '#ffd76e');
    px(ctx, VIEW_W / 2 + 5, VIEW_H - 6, 11, 1, '#ffd76e'); px(ctx, VIEW_W / 2 + 5, VIEW_H - 16, 1, 11, '#ffd76e');
    px(ctx, VIEW_W - 16, VIEW_H - 6, 11, 1, '#ffd76e'); px(ctx, VIEW_W - 6, VIEW_H - 16, 1, 11, '#ffd76e');

    const cx = DUEL_UI.cx, cy = DUEL_UI.cy, spawn = DUEL_UI.spawn;
    const targets = duelTargets();

    // titre + rôle
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '9px "Press Start 2P", monospace';
    ctx.fillStyle = '#1a1c2c'; ctx.fillText('COMBO DE RYTHME', cx + 1, 17);
    ctx.fillStyle = '#ffd76e'; ctx.fillText('COMBO DE RYTHME', cx, 16);
    ctx.font = '6px "Press Start 2P", monospace';
    const roleTxt = involved ? (amLocal ? "TU ES L'ATTAQUANT" : 'TU ES LE DÉFENSEUR') : 'DUEL EN COURS...';
    ctx.fillStyle = '#1a1c2c'; ctx.fillText(roleTxt, cx + 1, 29);
    ctx.fillStyle = amLocal ? '#ff8a8a' : '#8fd0ff'; ctx.fillText(roleTxt, cx, 28);

    // pips d'erreurs : 3 par duelliste, chaque erreur en remplit une en rouge
    const pip = (x, y, on) => {
      ctx.globalAlpha = on ? 1 : 0.38;
      px(ctx, x - 3, y, 7, 1, on ? '#ff5b4a' : '#39406b');
      px(ctx, x - 2, y - 1, 5, 1, on ? '#ff8a7a' : '#39406b');
      px(ctx, x - 1, y - 2, 3, 1, on ? '#ffc0b0' : '#39406b');
      px(ctx, x - 2, y + 1, 5, 1, on ? '#c93a2e' : '#262c4e');
      px(ctx, x - 3, y + 2, 7, 1, on ? '#8a241c' : '#262c4e');
      ctx.globalAlpha = 1;
    };
    const py = 44;
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfd8ff'; ctx.fillText('TOI', VIEW_W / 2 + 26, py + 2);
    const myErr = involved ? d.err.me : 0;
    for (let i = 0; i < DUEL_MAX_ERR; i++) pip(VIEW_W / 2 + 46 + i * 16, py, i < myErr);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfd8ff'; ctx.fillText(otherLabel, VIEW_W - 26, py + 2);
    for (let i = 0; i < DUEL_MAX_ERR; i++) pip(VIEW_W - 46 - i * 16, py, i < (otherVal === null ? 0 : otherVal));

    // compteur d'enchaînement sans erreur
    const combo = d.combo || 0;
    if (combo >= 2) {
      ctx.font = '9px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1a1c2c'; ctx.fillText('COMBO x' + combo, cx + 1, 71);
      ctx.fillStyle = combo >= 8 ? '#ffbe3d' : '#ffd76e'; ctx.fillText('COMBO x' + combo, cx, 70);
    }

    // repères des 4 cibles (version pâle)
    for (let l = 0; l < 4; l++) duelGlyph(ctx, targets[l].x, targets[l].y, l, 13, 'rgba(207,216,255,0.25)');

    // anneaux qui pulsent sur chaque temps de la musique autour des cibles
    const phBeat = 1 - ((t / DUEL_BEAT) % 1);
    for (let l = 0; l < 4; l++) {
      ctx.globalAlpha = 0.3 * phBeat;
      ctx.strokeStyle = DUEL_LANE_COL[l];
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(targets[l].x, targets[l].y, 9 + (1 - phBeat) * 5, 0, 6.2832);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // moyeu central qui pulse sur chaque temps de la musique
    const ph = 1 - ((t / DUEL_BEAT) % 1);
    ctx.globalAlpha = 0.3 + 0.45 * Math.max(0, ph);
    px(ctx, cx - 3, cy - 3, 6, 6, '#ffffff');
    ctx.globalAlpha = 1;

    // flèches qui convergent vers leur cible (flux du joueur local)
    for (const n of d.notes) {
      const tg = targets[n.lane];
      if (n.me.done && n.me.q >= 1) {
        const p = (t - n.me.h0) / 0.3;   // burst de réussite
        if (p >= 0 && p < 1) {
          ctx.globalAlpha = 1 - p;
          duelGlyph(ctx, tg.x, tg.y, n.lane, 13 + p * 10, '#ffffff');
          ctx.globalAlpha = 1;
        }
        continue;
      }
      if (n.me.done) continue;   // ratée : disparaît
      const prog = 1 - (n.t - t) / DUEL_APPROACH;
      if (prog < 0) continue;
      const dist = Math.max(0, spawn * (1 - prog));
      let x = tg.x, y = tg.y;
      if (n.lane === 0) y = tg.y - dist;
      else if (n.lane === 1) y = tg.y + dist;
      else if (n.lane === 2) x = tg.x - dist;
      else x = tg.x + dist;
      const inWin = Math.abs(t - n.t) <= DUEL_WIN;
      // traînée : deux glyphes fantômes derrière la flèche
      for (let k = 1; k <= 2; k++) {
        const pr = prog - k * 0.075;
        if (pr <= 0) continue;
        const ddist = Math.max(0, spawn * (1 - pr));
        let gx = tg.x, gy2 = tg.y;
        if (n.lane === 0) gy2 = tg.y - ddist;
        else if (n.lane === 1) gy2 = tg.y + ddist;
        else if (n.lane === 2) gx = tg.x - ddist;
        else gx = tg.x + ddist;
        ctx.globalAlpha = 0.24 - k * 0.08;
        duelGlyph(ctx, gx, gy2, n.lane, 11, DUEL_LANE_COL[n.lane]);
        ctx.globalAlpha = 1;
      }
      duelGlyph(ctx, x, y, n.lane, inWin ? 15 : 13, inWin ? '#ffffff' : DUEL_LANE_COL[n.lane]);
    }

    // étincelles jaunes des touches (intégrées dans updateDuel : rendu seul ici)
    for (const s of d.sparks) {
      ctx.globalAlpha = Math.max(0, Math.min(1, s.life / s.maxLife));
      px(ctx, s.x, s.y, s.s, s.s, s.col);
      ctx.globalAlpha = 1;
    }

    // ondes de choc des touches réussies (anneaux qui s'étendent)
    const rings = d.rings || [];
    for (const r0 of rings) {
      const p0 = 1 - r0.life / r0.maxLife;
      ctx.globalAlpha = r0.life / r0.maxLife * 0.85;
      ctx.strokeStyle = p0 < 0.35 ? '#ffffff' : r0.col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r0.x, r0.y, 3 + p0 * r0.rad, 0, 6.2832);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // jugements flottants
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < d.judges.length; i++) {
      const j = d.judges[i];
      const age = t - j.t;
      if (age > 0.7) continue;
      const bounce = -4 * Math.exp(-age * 9);   // petit rebond à l'apparition
      ctx.globalAlpha = 1 - age / 0.7;
      ctx.fillStyle = '#1a1c2c';
      ctx.fillText(j.txt, cx + 1, cy + 30 + i * 10 + 1 + bounce);
      ctx.fillStyle = j.col;
      ctx.fillText(j.txt, cx, cy + 30 + i * 10 + bounce);
      ctx.globalAlpha = 1;
    }

    // VITESSE : après 10 s elle grimpe en continu (musique + flèches)
    const spd = duelSpeedAt(t);
    if (spd > 1.02) {
      const pulse = 0.72 + 0.28 * Math.abs(Math.sin(t * 6));
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#1a1c2c'; ctx.fillText('VITESSE ×' + spd.toFixed(1), cx + 1, 218);
      ctx.fillStyle = '#ff8a5c'; ctx.fillText('VITESSE ×' + spd.toFixed(1), cx, 217);
      ctx.globalAlpha = 1;
    }

    // bannière de résultat (plein écran : c'est le climax)
    if (d.phase === 'result') {
      const atkWin = d.winner === 'atk';
      const slide = Math.max(0, (d.resultT - 88) / 12);   // bannière qui glisse depuis la droite
      ctx.globalAlpha = 0.6;
      px(ctx, 0, 96, VIEW_W, 68, '#1a1c2c');
      ctx.globalAlpha = 0.14;
      px(ctx, 0, 96, VIEW_W, 1, '#ffd76e');
      px(ctx, 0, 163, VIEW_W, 1, '#ffd76e');
      ctx.globalAlpha = 1;
      ctx.font = '13px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      const bx = VIEW_W / 2 + slide * VIEW_W;
      ctx.fillStyle = '#1a1c2c';
      ctx.fillText(d.banner, bx + 1, 119);
      ctx.fillStyle = atkWin ? '#ff8a8a' : '#8fd0ff';
      ctx.fillText(d.banner, bx, 118);
      ctx.font = '11px "Press Start 2P", monospace';
      ctx.fillStyle = '#1a1c2c';
      ctx.fillText(d.sub, bx + 1, 142);
      ctx.fillStyle = '#ffd76e';
      ctx.fillText(d.sub, bx, 141);
    }
    ctx.restore();
  }
}
