'use strict';
/* Parallel Worlds — rendu pixel art procédural + sons chiptune (Web Audio)
   Refonte visuelle : décors pré-rendus riches (ciel tramé, montagnes enneigées,
   collines et arbres / château et cristaux), combattants expressifs, impacts
   juteux (étoiles, gerbes, dégâts flottants, ondes de choc) et HUD avec portraits. */

const VIEW_W = 480;
const VIEW_H = 270;

/* ---------- Palettes des deux mondes ---------- */
const WORLD_THEMES = [
  {
    key: 'light',
    name: 'MONDE LUMINEUX',
    sky: ['#3f97ea', '#5fb2ff', '#7fc3ff', '#a5d8ff', '#cfeaff', '#eef8ff'],
    sun: '#ffd76e', sunGlow: '#ffe9a8', sunCore: '#fff7d6',
    mtnFar: '#8fb0d9', mtnFarSnow: '#eef4ff', mtnNear: '#6a8ec2', mtnNearSnow: '#dfeafc',
    hills: ['#8fce62', '#6fb84e'],
    treeTrunk: '#6d4429', treeLeaf: ['#2f8a44', '#4aa854', '#6cc463'],
    groundTop: '#7ac74f', groundTopHi: '#9ce06c', ground: '#8a5a3b', groundDark: '#6d4429', groundLine: '#5a3a26', groundSpeck: '#9b6a48',
    slab: '#b07a45', slabHi: '#d09a5e', slabDark: '#8a5a30',
    deco: '#e05252', deco2: '#ffd76e',
    particles: 'clouds'
  },
  {
    key: 'dark',
    name: 'MONDE SOMBRE',
    sky: ['#0d0a1e', '#161031', '#221743', '#301f5e', '#3d2a74'],
    sun: '#d9d0ff', sunGlow: '#b9aaff',
    mtnFar: '#1c1238', mtnFarSnow: '#3d2a74', mtnNear: '#130c28', mtnNearSnow: '#2c1f56',
    castle: '#20164a', window: '#ffb36b', fog: '#4a3f7d',
    hills: ['#191238', '#221743'],
    treeTrunk: '#241a3e', treeLeaf: ['#241a3e', '#2c2150', '#34285e'],
    groundTop: '#3a2d58', groundTopHi: '#54427f', ground: '#2b2140', groundDark: '#1e1730', groundLine: '#150f24', groundSpeck: '#3d3058',
    slab: '#33264f', slabHi: '#54427f', slabDark: '#241a3e',
    deco: '#b06cff', deco2: '#ff7a45',
    particles: 'embers'
  }
];

/* ---------- Couleurs des combattants ----------
   Chaque joueur possède une couleur de slot (bleu, rouge, vert, or) et chaque
   personnage sa propre identité (peau, accents, habits) : 4 joueurs peuvent
   donc choisir le même personnage tout en restant bien distincts. */
const SLOT_MAIN = [
  { main: '#3ec5ff', mainD: '#1f8fd0', mainHi: '#8fdcff' },
  { main: '#ff5b6a', mainD: '#c93a4e', mainHi: '#ff9aa4' },
  { main: '#52d273', mainD: '#2f9e56', mainHi: '#a8f0bd' },
  { main: '#ffd76e', mainD: '#d9a02e', mainHi: '#fff3c4' }
];
const SLOT_HAIR = ['#2b3a5c', '#4a2338', '#1f4430', '#5c4318'];
const SLOT_SKIN = ['#f2c9a1', '#e8b48c', '#d9a879', '#c9b48c'];

function fighterPalette(charIdx, slot) {
  const s = ((slot | 0) % 4 + 4) % 4;
  const m = SLOT_MAIN[s];
  if (charIdx === 1) {
    // TITAN : peau de pierre, armure teintée par le slot, métal doré
    return { skin: '#8b93a8', skinHi: '#a9b1c5', main: m.main, mainD: m.mainD, mainHi: m.mainHi, accent: '#c9a24d', accentHi: '#ecd9a0', hair: '#5c6478', hairHi: '#7d859b', eye: '#1a1c2c' };
  }
  if (charIdx === 2) {
    // VORTEX : mage de la tempête — peau d'azur pâle, cheveux d'orage, éclair céleste
    return { skin: '#cfe4ff', skinHi: '#eaf6ff', main: m.main, mainD: m.mainD, mainHi: m.mainHi, accent: '#3ec5ff', accentHi: '#8fdcff', hair: '#bfe0ff', hairHi: '#eaf6ff', eye: '#7cffea' };
  }
  if (charIdx === 3) {
    // VOLT : foudre — cheveux noirs à mèches jaunes, accents électriques
    return { skin: '#ffe9b3', skinHi: '#fff8d9', main: m.main, mainD: m.mainD, mainHi: m.mainHi, accent: '#ffe14d', accentHi: '#fff9b0', hair: '#33302e', hairHi: '#ffe14d', eye: '#3ec5ff' };
  }
  if (charIdx === 4) {
    // ORION : chasseur stellaire — peau hâlée, queue de cheval violette, flèche verte
    return { skin: '#e8b48c', skinHi: '#ffd9b0', main: m.main, mainD: m.mainD, mainHi: m.mainHi, accent: '#7cff6e', accentHi: '#d0ffc9', hair: '#3a2b5c', hairHi: '#6a4fa8', eye: '#ffd76e' };
  }
  if (charIdx === 5) {
    // GAÏA : gardienne de la terre — peau de terre, cheveux feuillage, gemmes d'or
    return { skin: '#e9d8b8', skinHi: '#fff2cf', main: m.main, mainD: m.mainD, mainHi: m.mainHi, accent: '#ffd76e', accentHi: '#fff3c4', hair: '#2f7e4f', hairHi: '#52d273', eye: '#7cff6e' };
  }
  if (charIdx === 6) {
    // PRISME : peau lunaire, robe teintée par le slot, arcane violet
    return { skin: '#e2d4ff', skinHi: '#f2e9ff', main: m.main, mainD: m.mainD, mainHi: m.mainHi, accent: '#b06cff', accentHi: '#d9bfff', hair: m.mainD, hairHi: m.mainHi, eye: '#7cffea' };
  }
  if (charIdx === 7) {
    // ÉCLIPSE : le vide entre les mondes — silhouette d'ombre, couronne dorée, rose corona
    return { skin: '#3a2b4e', skinHi: '#5c4378', main: m.main, mainD: m.mainD, mainHi: m.mainHi, accent: '#ff6ea8', accentHi: '#ffc9de', hair: '#14101f', hairHi: '#3a2b4e', eye: '#ffd76e' };
  }
  if (charIdx === 8) {
    // KOJO : le sorcier infini — peau d'ivoire, chevelure d'argent sur les yeux, combinaison sombre moulante, éclairs violets et cyan
    return { skin: '#f7e8c9', skinHi: '#fff7e0', main: '#232a52', mainD: '#141a36', mainHi: '#3d4a85', accent: '#b06cff', accentHi: '#7cffea', hair: '#e8e4d9', hairHi: '#fffdf0', eye: '#b06cff' };
  }
  // NOVA : peau et cheveux propres au slot, tenue teintée
  return { skin: SLOT_SKIN[s], skinHi: '#ffe3c4', main: m.main, mainD: m.mainD, mainHi: m.mainHi, accent: '#ffcf4d', accentHi: '#ffe89a', hair: SLOT_HAIR[s], hairHi: '#3f5580', eye: '#1a1c2c' };
}

/* ---------- Aides de dessin pixel ---------- */
function px(ctx, x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
}
function circleFill(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.2832);
  ctx.fill();
}
function tri(ctx, x, baseY, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x + w * 0.5, baseY - h);
  ctx.lineTo(x + w, baseY);
  ctx.closePath();
  ctx.fill();
}
/* trame en damier 2 px : transitions douces entre deux aplat de couleur */
function dither(ctx, x0, y0, w, h, c) {
  ctx.fillStyle = c;
  for (let y = 0; y < h; y += 2)
    for (let x = ((y / 2) % 2) * 2; x < w; x += 4)
      ctx.fillRect(x0 + x, y0 + y, 2, 2);
}
function mulberry(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ---------- Décor pré-calculé par thème + pré-rendus ---------- */
let BG = null;
function initArt(theme) {
  const rng = mulberry(theme.key === 'light' ? 42 : 1337);
  const stars = [], clouds = [], mtnFar = [], mtnNear = [], embers = [], decos = [];
  const birds = [], bats = [], petals = [], trees = [], crys = [];
  for (let i = 0; i < 90; i++) stars.push({ x: rng() * VIEW_W, y: rng() * 150, p: rng() * 6.28 });
  for (let i = 0; i < 7; i++) clouds.push({ x: rng() * 560, y: 20 + rng() * 74, s: 0.6 + rng() * 1.0, v: 3 + rng() * 6 });
  for (let i = 0; i < 7; i++) embers.push({ x: rng() * VIEW_W, y: 100 + rng() * 170, v: 6 + rng() * 10, p: rng() * 6.28 });
  let x = -20;
  while (x < VIEW_W + 40) { const w = 40 + rng() * 70, h = 30 + rng() * 55; mtnFar.push({ x: x, w: w, h: h }); x += w * (0.55 + rng() * 0.5); }
  x = -30;
  while (x < VIEW_W + 40) { const w = 30 + rng() * 50, h = 22 + rng() * 40; mtnNear.push({ x: x, w: w, h: h }); x += w * (0.5 + rng() * 0.6); }
  for (let i = 0; i < 26; i++) decos.push({ x: 48 + rng() * 384, t: rng() });
  for (let i = 0; i < 3; i++) birds.push({ x0: rng() * 480, y: 26 + rng() * 54, v: 8 + rng() * 10, ph: rng() * 6.28 });
  for (let i = 0; i < 4; i++) bats.push({ x0: rng() * 480, y: 34 + rng() * 66, v: 10 + rng() * 14, ph: rng() * 6.28 });
  for (let i = 0; i < 14; i++) petals.push({ x: rng() * VIEW_W, y: rng() * VIEW_H, v: 4 + rng() * 7, ph: rng() * 6.28, s: rng() > 0.6 ? 2 : 1 });
  for (let i = 0; i < 8; i++) trees.push({ x: 12 + rng() * 456, y: 206 + rng() * 8, s: 0.8 + rng() * 0.7 });
  for (const p of STAGE.plats) {
    crys.push({ x: p.x + 8, y: p.y + 9 });
    crys.push({ x: p.x + p.w - 8, y: p.y + 9 });
  }
  BG = { stars: stars, clouds: clouds, mtnFar: mtnFar, mtnNear: mtnNear, embers: embers, decos: decos, birds: birds, bats: bats, petals: petals, trees: trees, crys: crys, canvas: null, stage: null };
  BG.canvas = prerenderSky(theme);
  BG.stage = prerenderStage(theme);
}

/* Ciel + horizons pré-rendus une seule fois par thème (perf : 1 drawImage/frame) */
function prerenderSky(th) {
  if (typeof document === 'undefined') return null;   // environnement sans DOM (tests)
  const c = document.createElement('canvas');
  c.width = VIEW_W; c.height = VIEW_H;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const horizon = 212, n = th.sky.length;
  // ciel dégradé en bandes avec transitions tramées
  const ys = [];
  for (let i = 0; i < n; i++) ys.push(Math.round(horizon * Math.pow(i / (n - 1), 1.25)));
  for (let i = 0; i < n; i++) {
    const y0 = ys[i], y1 = i < n - 1 ? ys[i + 1] : horizon;
    g.fillStyle = th.sky[i];
    g.fillRect(0, y0, VIEW_W, y1 - y0);
  }
  for (let i = 1; i < n; i++) dither(g, 0, ys[i] - 2, VIEW_W, 4, th.sky[i]);
  g.fillStyle = th.sky[Math.max(0, n - 2)];
  g.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
  dither(g, 0, horizon, VIEW_W, 4, th.sky[n - 1]);
  if (th.particles === 'clouds') {
    // soleil : halo concentrique + disque + rayons fixes
    g.globalAlpha = 0.16; g.fillStyle = th.sunGlow; circleFill(g, 396, 52, 22);
    g.globalAlpha = 0.28; circleFill(g, 396, 52, 18);
    g.globalAlpha = 1; circleFill(g, 396, 52, 14);
    g.fillStyle = th.sun; circleFill(g, 396, 52, 10);
    g.fillStyle = th.sunCore; circleFill(g, 393, 49, 6);
    g.fillStyle = th.sunGlow;
    for (let i = 0; i < 8; i++) {
      const a = i * 0.7854;
      px(g, 396 + Math.cos(a) * 17, 52 + Math.sin(a) * 17, 2, 2, th.sunGlow);
      px(g, 396 + Math.cos(a) * 21, 52 + Math.sin(a) * 21, 1, 1, th.sunGlow);
    }
  } else {
    // lune pleine : halo, disque et cratères
    g.globalAlpha = 0.18; g.fillStyle = th.sunGlow; circleFill(g, 392, 50, 20);
    g.globalAlpha = 1; g.fillStyle = th.sun; circleFill(g, 392, 50, 12);
    g.fillStyle = '#cfc4ff'; circleFill(g, 388, 46, 3); circleFill(g, 396, 54, 2); circleFill(g, 396, 44, 1);
  }
  // montagnes avec neige au sommet
  g.fillStyle = th.mtnFar;
  for (const m of BG.mtnFar) tri(g, m.x, 202, m.w, m.h);
  g.fillStyle = th.mtnFarSnow;
  for (const m of BG.mtnFar) { const cap = m.h * 0.34; tri(g, m.x + m.w * 0.2, 202 - m.h + cap, m.w * 0.6, cap); }
  g.fillStyle = th.mtnNear;
  for (const m of BG.mtnNear) tri(g, m.x, 208, m.w, m.h);
  g.fillStyle = th.mtnNearSnow;
  for (const m of BG.mtnNear) { const cap = m.h * 0.36; tri(g, m.x + m.w * 0.2, 208 - m.h + cap, m.w * 0.6, cap); }
  if (th.particles === 'clouds') {
    // collines ondulantes en deux couches + arbres
    g.fillStyle = th.hills[0];
    for (let hx = -30; hx < VIEW_W + 60; hx += 26) circleFill(g, hx, 216, 22 + ((hx * 7919) % 9));
    g.fillStyle = th.hills[1];
    for (let hx = -18; hx < VIEW_W + 50; hx += 22) circleFill(g, hx, 224, 16 + ((hx * 104729) % 8));
    for (const tr of BG.trees) {
      px(g, tr.x - 1, tr.y - Math.round(6 * tr.s), 2, Math.round(6 * tr.s), th.treeTrunk);
      g.fillStyle = th.treeLeaf[0]; circleFill(g, tr.x, tr.y - Math.round(8 * tr.s), 4 * tr.s);
      g.fillStyle = th.treeLeaf[1]; circleFill(g, tr.x - 1, tr.y - Math.round(10 * tr.s), 3 * tr.s);
      g.fillStyle = th.treeLeaf[2]; circleFill(g, tr.x + 1, tr.y - Math.round(12 * tr.s), 2 * tr.s);
    }
  } else {
    // château en silhouette avec fenêtres allumées
    g.fillStyle = th.castle;
    g.fillRect(316, 158, 96, 44);
    g.fillRect(300, 148, 18, 54);
    g.fillRect(410, 146, 20, 56);
    g.fillRect(348, 118, 12, 84);
    for (let i = 0; i < 6; i++) g.fillRect(318 + i * 16, 154, 5, 4);
    for (let i = 0; i < 2; i++) { g.fillRect(300 + i * 10, 144, 4, 4); g.fillRect(410 + i * 10, 142, 4, 4); }
    g.fillRect(346, 112, 16, 6);
    g.fillRect(354, 106, 1, 6);
    g.fillStyle = th.deco2; g.fillRect(355, 106, 6, 3);
    g.fillStyle = th.window;
    const wins = [[306, 158], [306, 170], [308, 186], [416, 156], [416, 168], [418, 184], [352, 140], [352, 156], [330, 170], [388, 170], [352, 176]];
    for (const wpos of wins) g.fillRect(wpos[0], wpos[1], 2, 3);
    // brouillard au pied du château
    g.globalAlpha = 0.3; g.fillStyle = th.fog;
    g.fillRect(0, 196, VIEW_W, 3);
    g.fillRect(0, 202, VIEW_W, 2);
    dither(g, 0, 190, VIEW_W, 4, th.fog);
    g.globalAlpha = 1;
  }
  return c;
}

/* Arène pré-rendue : falaise à strates, dessus herbeux ou dallé, plateformes */
function prerenderStage(th) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = VIEW_W; c.height = VIEW_H;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const rng = mulberry(th.key === 'light' ? 555 : 777777);
  const m = STAGE.main;
  // ombre portée sous la falaise
  g.globalAlpha = 0.3; g.fillStyle = '#0c0a1c';
  g.fillRect(m.x + 3, m.y + m.h, m.w - 6, 3);
  g.globalAlpha = 0.16;
  g.fillRect(m.x + 8, m.y + m.h + 3, m.w - 16, 3);
  g.globalAlpha = 1;
  // corps de la falaise
  g.fillStyle = th.ground;
  g.fillRect(m.x, m.y, m.w, m.h);
  const rows = [m.y + 5, m.y + 13, m.y + 21, m.y + m.h];
  for (let r = 0; r < rows.length - 1; r++) {
    const y0 = rows[r], y1 = rows[r + 1];
    g.fillStyle = th.groundLine;
    g.fillRect(m.x, y1 - 1, m.w, 1);
    const off = (r % 2) * 8;
    for (let xx = m.x + off; xx < m.x + m.w; xx += 16) g.fillRect(xx, y0, 1, y1 - y0);
    for (let k = 0; k < Math.floor(m.w / 22); k++) {
      g.fillStyle = th.groundSpeck;
      g.fillRect(m.x + 2 + Math.floor(rng() * (m.w - 6)), y0 + 1 + Math.floor(rng() * Math.max(1, y1 - y0 - 2)), 2, 1);
    }
  }
  // flancs et base sombres + racines
  g.fillStyle = th.groundDark;
  g.fillRect(m.x, m.y, 2, m.h);
  g.fillRect(m.x + m.w - 2, m.y, 2, m.h);
  g.fillRect(m.x, m.y + m.h - 2, m.w, 2);
  for (let xx = m.x + 14; xx < m.x + m.w - 8; xx += 22 + Math.floor(rng() * 12)) {
    g.fillRect(xx, m.y + m.h - 2, 1, 3 + Math.floor(rng() * 3));
  }
  // dessus de l'arène
  if (th.particles === 'clouds') {
    g.fillStyle = th.groundTop; g.fillRect(m.x, m.y, m.w, 5);
    g.fillStyle = th.groundTopHi; g.fillRect(m.x, m.y, m.w, 1);
    for (let xx = m.x; xx < m.x + m.w; xx += 3) {
      if (rng() < 0.6) { g.fillStyle = th.groundTopHi; g.fillRect(xx, m.y - 1, 1, 1); }
      if (rng() < 0.2) { g.fillStyle = th.groundTopHi; g.fillRect(xx + 1, m.y - 2, 1, 1); }
    }
    for (let k = 0; k < 18; k++) {
      g.fillStyle = th.groundTopHi;
      const sx = m.x + 3 + Math.floor(rng() * (m.w - 8));
      g.fillRect(sx, m.y - 2, 1, 2);
      if (rng() < 0.4) g.fillRect(sx + 1, m.y - 1, 1, 1);
    }
  } else {
    g.fillStyle = th.groundTop; g.fillRect(m.x, m.y, m.w, 5);
    g.fillStyle = th.groundTopHi; g.fillRect(m.x, m.y, m.w, 1);
    g.fillStyle = th.groundDark;
    for (let k = 0; k < 30; k++) {
      g.fillRect(m.x + 2 + Math.floor(rng() * (m.w - 6)), m.y + 1 + Math.floor(rng() * 3), 1 + Math.floor(rng() * 3), 1);
    }
  }
  // plateformes flottantes
  for (const p of STAGE.plats) {
    g.globalAlpha = 0.12; g.fillStyle = '#0c0a1c';
    g.fillRect(p.x + 2, p.y + 10, p.w - 4, 2);
    g.globalAlpha = 1;
    g.fillStyle = th.slabDark; g.fillRect(p.x, p.y, p.w, 6);
    g.fillStyle = th.slab; g.fillRect(p.x, p.y, p.w, 2);
    g.fillStyle = th.slabHi; g.fillRect(p.x, p.y, p.w, 1);
    g.fillStyle = th.slabDark;
    g.fillRect(p.x, p.y + 6, 2, 2);
    g.fillRect(p.x + p.w - 2, p.y + 6, 2, 2);
    if (th.particles === 'clouds') {
      // planches de bois + herbe qui déborde + lianes
      for (let xx = p.x + 6; xx < p.x + p.w - 2; xx += 9) g.fillRect(xx, p.y + 2, 1, 4);
      for (let xx = p.x + 1; xx < p.x + p.w - 1; xx += 3) {
        if (rng() < 0.5) { g.fillStyle = th.groundTopHi; g.fillRect(xx, p.y - 1, 1, 1); }
      }
      g.fillStyle = th.treeLeaf[0];
      g.fillRect(p.x, p.y + 8, 1, 5); g.fillRect(p.x, p.y + 13, 2, 2);
      g.fillRect(p.x + p.w - 1, p.y + 8, 1, 4); g.fillRect(p.x + p.w - 2, p.y + 12, 2, 2);
    } else {
      // fissures + cristaux pendants
      for (let k = 0; k < 6; k++) {
        g.fillStyle = th.slabDark;
        g.fillRect(p.x + 3 + Math.floor(rng() * (p.w - 8)), p.y + 2, 1 + Math.floor(rng() * 4), 1);
      }
      g.fillStyle = th.deco;
      g.fillRect(p.x + 7, p.y + 8, 2, 4); g.fillRect(p.x + 7, p.y + 12, 1, 2);
      g.fillRect(p.x + p.w - 9, p.y + 8, 2, 3); g.fillRect(p.x + p.w - 9, p.y + 11, 1, 2);
      g.fillStyle = '#ffffff';
      g.fillRect(p.x + 7, p.y + 8, 1, 1); g.fillRect(p.x + p.w - 9, p.y + 8, 1, 1);
    }
  }
  return c;
}

/* ---------- Arrière-plan ---------- */
function drawBackground(ctx, th, t) {
  if (!BG) initArt(th);
  if (BG.canvas) {
    ctx.drawImage(BG.canvas, 0, 0);
  } else {
    // secours sans DOM (tests) : bandes simples + astre + montagnes
    const n = th.sky.length;
    for (let i = 0; i < n; i++) {
      const y0 = Math.round(212 * i / n);
      px(ctx, 0, y0, VIEW_W, Math.round(212 * (i + 1) / n) - y0, th.sky[i]);
    }
    px(ctx, 0, 212, VIEW_W, VIEW_H - 212, th.sky[Math.max(0, n - 2)]);
    if (th.particles === 'clouds') {
      ctx.fillStyle = th.sunGlow; circleFill(ctx, 396, 52, 14);
      ctx.fillStyle = th.sun; circleFill(ctx, 396, 52, 10);
    } else {
      ctx.fillStyle = th.sun; circleFill(ctx, 392, 50, 12);
    }
    ctx.fillStyle = th.mtnFar;
    for (const m of BG.mtnFar) tri(ctx, m.x, 202, m.w, m.h);
    ctx.fillStyle = th.mtnNear;
    for (const m of BG.mtnNear) tri(ctx, m.x, 208, m.w, m.h);
  }
  if (th.particles === 'clouds') {
    // halo du soleil qui respire
    ctx.globalAlpha = 0.10 + 0.08 * Math.sin(t / 40);
    ctx.fillStyle = th.sunGlow;
    circleFill(ctx, 396, 52, 20);
    ctx.globalAlpha = 1;
    // nuages en deux couches
    for (const c of BG.clouds) {
      const cx = ((c.x + t * c.v * 0.12) % 560) - 40;
      const back = c.s < 1.1;
      ctx.globalAlpha = back ? 0.55 : 0.92;
      ctx.fillStyle = back ? '#e2eeff' : '#ffffff';
      circleFill(ctx, cx, c.y, 8 * c.s);
      circleFill(ctx, cx + 9 * c.s, c.y + 2, 6 * c.s);
      circleFill(ctx, cx - 9 * c.s, c.y + 2, 6 * c.s);
      px(ctx, cx - 13 * c.s, c.y + 5 * c.s, 26 * c.s, 3, back ? '#d2e4fb' : '#e6f1ff');
      px(ctx, cx - 8 * c.s, c.y + 8 * c.s, 14 * c.s, 2, '#d2e4fb');
      ctx.globalAlpha = 1;
    }
    // oiseaux qui traversent le ciel
    ctx.fillStyle = '#3a4a6b';
    for (const b of BG.birds) {
      const bx = ((b.x0 + t * b.v * 0.1) % 520) - 20;
      const by = b.y + Math.sin(t * 0.05 + b.ph) * 3;
      const flap = Math.floor(t / 8 + b.ph) % 2;
      px(ctx, bx - 2, by - flap, 2, 1, '#3a4a6b');
      px(ctx, bx + 1, by - flap, 2, 1, '#3a4a6b');
      px(ctx, bx, by, 1, 1, '#3a4a6b');
    }
    // pollen doré qui flotte
    for (const p of BG.petals) {
      const px2 = (p.x + Math.sin(t * 0.02 + p.ph) * 14) % VIEW_W;
      const py = (p.y + t * p.v * 0.06) % (VIEW_H + 20) - 10;
      ctx.globalAlpha = 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(t * 0.06 + p.ph));
      px(ctx, px2, py, p.s, p.s, '#fff7cf');
      ctx.globalAlpha = 1;
    }
  } else {
    // étoiles vivantes (on évite la zone du château pré-rendu)
    for (const s of BG.stars) {
      if (s.x > 296 && s.x < 436 && s.y > 104) continue;
      ctx.globalAlpha = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 0.03 + s.p));
      px(ctx, s.x, s.y, 1, 1, '#cfd8ff');
      if (s.p > 5.4) px(ctx, s.x - 1, s.y, 3, 1, '#cfd8ff');
    }
    ctx.globalAlpha = 1;
    // étoile filante de temps en temps
    const cyc = t % 620;
    if (cyc < 24) {
      const k = cyc / 24;
      const sx = 500 - k * 240, sy = 22 + k * 78;
      for (let i = 0; i < 7; i++) {
        ctx.globalAlpha = (1 - i / 7) * (1 - k * 0.4);
        px(ctx, sx - i * 4, sy - i * 1.4, 2, 2, i < 2 ? '#ffffff' : '#8fd0ff');
      }
      ctx.globalAlpha = 1;
    }
    // chauves-souris
    for (const b of BG.bats) {
      const bx = ((b.x0 + t * b.v * 0.1) % 520) - 20;
      const by = b.y + Math.sin(t * 0.07 + b.ph) * 4;
      const flap = Math.floor(t / 6 + b.ph) % 2;
      px(ctx, bx - 2, by - flap, 2, 1, '#241a52');
      px(ctx, bx + 1, by - flap, 2, 1, '#241a52');
      px(ctx, bx, by, 1, 1, '#241a52');
    }
    // halo de lune qui respire
    ctx.globalAlpha = 0.08 + 0.06 * Math.sin(t / 50);
    ctx.fillStyle = th.sunGlow;
    circleFill(ctx, 392, 50, 18);
    ctx.globalAlpha = 1;
    // braises montantes
    for (const e of BG.embers) {
      const ex = (e.x + Math.sin(t * 0.02 + e.p) * 8) % VIEW_W;
      const ey = 260 - ((t * e.v * 0.1 + e.p * 30) % 240);
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.05 + e.p));
      px(ctx, ex, ey, 2, 2, e.p > 3 ? '#ff7a45' : '#ffb36b');
    }
    ctx.globalAlpha = 1;
    // cendres qui retombent lentement
    for (const p of BG.petals) {
      const px2 = (p.x + Math.sin(t * 0.015 + p.ph) * 10) % VIEW_W;
      const py = (p.y + t * p.v * 0.045) % (VIEW_H + 20) - 10;
      ctx.globalAlpha = 0.16 + 0.2 * (0.5 + 0.5 * Math.sin(t * 0.05 + p.ph));
      px(ctx, px2, py, p.s, p.s, '#8f84c9');
      ctx.globalAlpha = 1;
    }
  }
}

/* ---------- Arène ---------- */
function drawStage(ctx, th, t) {
  if (!BG) initArt(th);
  const m = STAGE.main;
  if (BG.stage) {
    ctx.drawImage(BG.stage, 0, 0);
  } else {
    // secours sans DOM
    px(ctx, m.x, m.y + 5, m.w, m.h - 5, th.ground);
    px(ctx, m.x, m.y, m.w, 5, th.groundTop);
    px(ctx, m.x, m.y, m.w, 1, th.groundTopHi);
    px(ctx, m.x, m.y + m.h - 2, m.w, 2, th.groundDark);
    for (const p of STAGE.plats) {
      px(ctx, p.x, p.y, p.w, 6, th.slabDark);
      px(ctx, p.x, p.y, p.w, 2, th.slab);
      px(ctx, p.x, p.y, p.w, 1, th.slabHi);
    }
  }
  // décor vivant
  if (th.particles === 'clouds') {
    for (const d of BG.decos) {
      const sw = Math.sin(t / 16 + d.x * 0.3) > 0 ? 1 : -1;
      px(ctx, d.x, m.y - 3, 1, 3, th.groundTopHi);
      px(ctx, d.x + sw, m.y - 2, 1, 2, th.groundTopHi);
      if (d.t > 0.72) {
        px(ctx, d.x, m.y - 5, 1, 2, th.groundTopHi);
        px(ctx, d.x - 1, m.y - 7, 3, 2, d.t > 0.86 ? th.deco2 : th.deco);
        px(ctx, d.x, m.y - 6, 1, 1, '#ffffff');
      }
    }
  } else {
    for (const d of BG.decos) {
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t / 8 + d.x);
      px(ctx, d.x, m.y - 3, 1, 3, th.deco);
      px(ctx, d.x, m.y - 4, 1, 1, d.t > 0.5 ? th.deco2 : th.deco);
      ctx.globalAlpha = 1;
      if (d.t > 0.8) {
        const fh = (t % 6 < 3) ? 2 : 1;
        px(ctx, d.x, m.y - 4 - fh, 1, fh, th.deco2);
      }
    }
    // halo pulsant des cristaux des plateformes
    for (const cr of BG.crys) {
      ctx.globalAlpha = 0.16 + 0.14 * Math.sin(t / 9 + cr.x);
      ctx.fillStyle = th.deco;
      circleFill(ctx, cr.x, cr.y + 2, 3.5);
      ctx.globalAlpha = 1;
    }
  }
}

/* ---------- Sprite KOJO : l'image pixel art fournie par le joueur, intégrée TELLE QUELLE ----------
   Le personnage est celui de l'image donnée (fond, éclairs d'ambiance et texte rognés,
   personnage intact). VRAIE ANIMATION MULTI-FRAMES : au chargement, l'image source est
   déclinée en frames par découpage par lignes — chevelure d'argent et bas du manteau qui
   ondulent (idle), jambes en ciseaux avec rebond du corps (course), flexion arrière puis
   propulsion avant (attaque), rassemblement puis libération (spéciale), accroupissement
   pulsé (charge). Chaque frame n'est qu'un décalage géométrique de l'image originale :
   JAMAIS un redessin du personnage. Le rendu est réduit (échelle 0,52, ~28 px de haut)
   pour coller au gabarit des autres combattants ; la version blanche de chaque frame
   sert de flash de dégât. */
var KOJO_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB0AAAA2CAYAAAA7+JL6AAAIC0lEQVR4nLWYbYycVRXHf/fe53Xedju77Xa3a0u3SBE3tJRGIGmEiIZEEmLwA5oQFFQgpkYTjbw0JAJGbVRMFIN8QDTGLwQTgn5APhglbRWEpkJ5s5Vu6XZZui+zMzszz/u9fhhmuku7b93lJJNMZu49v+d/zj3nnjyCVdrA4LA53+9jo0fFQnustYAIy6Wr1EXOzXFs4hj51F7Ux4qgbWCkA9JUY3sSV/kE4Qz1U2dQm4fIhQlYawgFaEQBUkqOvHqQY0fG0NS55Uu3YaSFmK3w51cOcdNVn13Uh1wurK0yTSL27buPE8dGmHyviu/5/PRHv+Bjg/3UJiaXBK4IClBrzGCM5vJPbuf023WyBPr6esjZG9n/g0c5fuwAWi7tckVQZVkc/OcBatMZqRYgMmzLJ6PKFVev57Lt1xAnzSX9LHisP2wDg8OmETaRSvH4r35LNJVx7Y1DvPGfCpmscdnwxzn68ih3ffurS/pakdK8l8PzbZ5++nX23ncXV+6+jsnaOMVuw2+e+B237b0FgDALOnu0UKRxE52EhHFl5Uq18BFacPdnNnHX/V9jaM/tdHv9VBtVLCFQChKdIpVCfVA2vpfjwFOPcPTgs3zz0efIQmd5SjsNQUTs/O4D/OypA5x58y3efP5xXvzLg1wx+H2E0GitsYRCZIYsisiiiHq1wvsnjnDr/meoVSNgGeFtAxvBDEa7GG2wC+vZdfM9TI2MAvDa6I8766MoYMeWh7j0yof53L7HuGzwDu595Cn+9eR+7rj+8qXDO7cDZdpggpg0yfjU9od4bfQJsmwKzy7QDCsYEmzPxbVzNHQTFORNDs/ZSpqeINUQRiGe6y0NbSQ1bGHji41oramHp8jSDEPSCpV0KJR6iU0DV/pLBQ5YoA3ObepxPaBY7gUdIo2HZUs2rd+NtDJIPSrNU8xGYwC4nr/o7dK2hXNqw0x9Gs/tot6oMlM9TpbF6MwQxlOcqZ5Ei5BGOIbUIJValsrzQtsqK2cm0EYTRxWKpQEybVELRojCiJy7gQ2lbbw7dbizL2fnlw09b3iDJMLzXIr5QWamx+nL3cC0eBNjDNqknBw/hLQcHOOiZdrZt5zQngPt5FJnaCRCC7YN3kzO2dRZo5Siq9SLwMGSDtPhGFrrZavsQOcenDCroYWklC/Ta2+ksAuO/uNhjPmgPwjBTH0CKSVSSjIDtuOsCNrJaaIDtAjwHR+MJKc2ktu9hWMvPEcmUj6x7cs4pW6MVq1NGsg0CoFv5VYGbat0ZJ5SPsfj37qBeCpDeAH/O/g8AHoWNn3lCxT89awrD1EuXUSWQhwlmCxjdnZ6RVAxMDhs3FzKr79xHa5fYvr4O' +
  'ziFIrf9/u/kTetEFlQftt1DI36HiakRLCtHFNUY6BtmqnacODasW7d+nuPFDpUEGB9vsnn3Hk6fOE4iDRuHh7DDqLOoklSQZLhqPeXuzSRxEzeXZyp4l0JuC+WubdRrE1Qr75HRul0GBodN+3NepUkWEDUrHH7hD1z9+b0kMfzx59/jzvsfA8BEDTb33cvk7J+Yrv8XpMEYgzCKOJzBGIWfzzNbncEueHh5GzKFVArbzM/32OhRIQFs5VMoDvDpG+/BEXnybr4DbMXXZeudWwhFhTiJUFhgBIYYpRyUgoHyDrxSFzYuWUOShXBJz4NkKiBIqyTa6kTAWqqgBwaHDdoh04JMJ6A1QVynp7CVicobSNEql5HpI6h55Wp4/d19AFi+i2Eamd+IbjSXd4kbIBUGBx/lBFzcewNTleNY0uus0c0mWicgDUoIhDz7BGkQs/OiH3LJ9Te1croUcGBw2OQ29JMWC5RyPlt23s3ffvlFwGA5OdK4Nf0ZY1C2S6YThDbYhSIk2TxfmRAU/eLyoEZJEq24dPcuDv/1GXp6t2MZC4Nmcvo4fve6c/Y1Z1pdS9mtaGgJAzv2UHv71eVB299To3DI0eX1I6XFqYlDlEqD1ONp1IeuNoGgGc2im02EEAjXo9vvQguxsmmw/d2yN1GQRRrRaRIhEEIQZ2e7UhI0ENIQB61R1O8q4cizpbNs6Fz4ld/ZT/NwDd6KeHnkAZSQaK1x8nmiRoQQGWkcYIzBLXXhqdYY066UC4IaJJX6aXYMfp2RM88SpSHGRCAEGIUkIwwDhBB0l/vnAWGFE37bBJpCMY9rb8e2esiQrcc3hiwJiOMEx/bOC7wgpW21AI6To1IdxcIiSRx8v0gjmUApl7w7P6Rz7YKUth2lWrGhOIwQhp0X306Yvo+l1KLAC4a2bbY+ztjEK/SVd/DqiSdRRpI0G4sCVw2VSiGE5OTYiyAb8/5b6K3LqqG+7WHlC0iRp788TColWkCSBIuCLxjaCZ+WeH4JYYoADPVfSxxFhFljwb2rUgqQc338wgZOT/0bqWFs8iUGendidEvkeSeH1ULbTmMT0GX34TsDnBw7BCbBLpXO6UawBkrbzhzhU0vfZ2xygkxH4HkYY2gm54Z51dC5YBsf32swNLiHi8pXoaOkM6TPtVWHd661Q12tjANguw7ryluJwuq8h1sTpW1rO7Uc/wOFFpXpUzTi+rx1awptm9Od0dV7KUJIhJCotDUvtSPxkUDtpMxsbQRDQu+6ITIlic3ZhvGRQGMTkOiURGsqsyMEjRoI0LjABbx6XY45wqen5FOtnCHREds3XYs2klr2HlkSre3pnWvt/IVpSJe3C8Q4kQ4gCz6anMLc8ihSz15ioHwr1+z9CbDGdfphW+iW+T8TH6Hw3BJA/wAAAABJRU5ErkJggg==';
var KOJOSPR = {
  ready: false, cv: null, flashCv: null, w: 0, h: 0,
  dw: 0, dh: 0,            // dimensions affichées (réduites)
  scaled: null,            // sprite mis à l'échelle (base des frames)
  idle: null, run: null, jump: null, fall: null,
  attack: null, special: null, charge: null, block: null, hurt: null,
  _tried: false
};
function initKojoSprite() {
  if (KOJOSPR._tried || typeof document === 'undefined' || typeof Image === 'undefined') return;
  KOJOSPR._tried = true;
  const img = new Image();
  img.onload = function () {
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(img, 0, 0);
    const fc = document.createElement('canvas');
    fc.width = img.width; fc.height = img.height;
    const fcx = fc.getContext('2d');
    fcx.drawImage(cv, 0, 0);
    fcx.globalCompositeOperation = 'source-in';
    fcx.fillStyle = '#ffffff';
    fcx.fillRect(0, 0, fc.width, fc.height);
    KOJOSPR.cv = cv; KOJOSPR.flashCv = fc; KOJOSPR.w = img.width; KOJOSPR.h = img.height;
    buildKojoFrames();          // VRAIE animation : décline l'image en frames
    KOJOSPR.ready = true;
  };
  img.src = KOJO_PNG;
}

/* Décline le sprite en frames animées : découpage par lignes de l'image originale,
   avec pour chaque ligne un décalage horizontal (ondulation, ciseaux de jambes,
   inclinaison), un étirement vertical ancré aux pieds et un décalage vertical global.
   Aucun pixel du personnage n'est redessiné — seuls des décalages géométriques. */
function buildKojoFrames() {
  const K = KOJOSPR;
  K.dw = Math.round(K.w * 0.52);            // rendu plus petit : 29x54 → 15x28
  K.dh = Math.round(K.h * 0.52);
  const S = document.createElement('canvas');
  S.width = K.dw; S.height = K.dh;
  const sc = S.getContext('2d');
  sc.imageSmoothingEnabled = false;
  sc.drawImage(K.cv, 0, 0, K.dw, K.dh);
  K.scaled = S;

  const legY = Math.round(K.dh * 0.70);      // ligne des jambes
  const hairEnd = Math.round(K.dh * 0.42);   // bas de la chevelure d'argent
  const coatY0 = Math.round(K.dh * 0.60);    // haut du bas du manteau

  /* une frame : sx (largeur centrée), sy (hauteur ancrée aux pieds), dyAll (offset vertical),
     dxFn(yd) → décalage horizontal de la ligne yd (nombre, ou {l, r} pour ciseaux jambes) */
  function frame(sx, sy, dyAll, dxFn) {
    const F = document.createElement('canvas');
    F.width = K.dw + 12; F.height = K.dh + 4;
    const c = F.getContext('2d');
    c.imageSmoothingEnabled = false;
    const ox = 6, oy = 2 + (dyAll | 0);
    const w = Math.max(1, Math.round(K.dw * (sx || 1)));
    const x0 = ox + Math.round((K.dw - w) / 2);
    for (let yd = 0; yd < K.dh; yd++) {
      const ys = Math.max(0, Math.min(K.dh - 1, Math.round((K.dh - 1) - (K.dh - 1 - yd) / (sy || 1))));
      const o = dxFn(yd) || 0;
      const isPair = typeof o === 'object';
      const dl = isPair ? o.l : (o | 0);
      const dr = isPair ? o.r : (o | 0);
      if (dl === dr) {
        c.drawImage(S, 0, ys, K.dw, 1, x0 + dl, oy + yd, w, 1);
      } else {
        const half = Math.max(1, w >> 1);
        c.drawImage(S, 0, ys, half, 1, x0 + dl, oy + yd, half, 1);
        c.drawImage(S, half, ys, K.dw - half, 1, x0 + half + dr, oy + yd, w - half, 1);
      }
    }
    const FL = document.createElement('canvas');
    FL.width = F.width; FL.height = F.height;
    const fc2 = FL.getContext('2d');
    fc2.drawImage(F, 0, 0);
    fc2.globalCompositeOperation = 'source-in';
    fc2.fillStyle = '#ffffff';
    fc2.fillRect(0, 0, FL.width, FL.height);
    return { cv: F, flash: FL };
  }

  /* ondulation : chevelure (phase rapide) + bas du manteau (phase lente décalée) */
  function waveDx(p) {
    return (yd) => {
      let dx = 0;
      if (yd < hairEnd) dx += Math.sin(p + yd * 0.5) * 1.9 * Math.sin(Math.PI * yd / hairEnd);
      else if (yd >= coatY0) dx += Math.sin(p * 0.72 + yd * 0.4 + 2.0) * 1.6 * ((yd - coatY0) / (K.dh - coatY0));
      return Math.round(dx);
    };
  }

  /* idle : chevelure + manteau qui ondulent — cycle de 8 frames (~10 fps) */
  K.idle = [];
  for (let i = 0; i < 8; i++) K.idle.push(frame(1, 1, 0, waveDx(i / 8 * Math.PI * 2)));

  /* course : jambes en ciseaux + rebond du corps, calé sur stateT/4 comme les autres persos */
  K.run = [];
  for (let cph = 0; cph < 4; cph++) {
    const st = [-1, 0, 1, 0][cph];
    K.run.push(frame(1, 1, -(cph % 2), (yd) => (yd >= legY ? { l: -st, r: st } : Math.round((1 - yd / K.dh) * 1.5))));
  }

  /* saut / chute : jambes resserrées ou écartées (l'inclinaison aérienne est au rendu) */
  K.jump = [frame(1, 1, 0, (yd) => (yd >= legY ? { l: -1, r: 1 } : Math.round(-(1 - yd / K.dh))))];
  K.fall = [frame(1, 1, 0, (yd) => (yd >= legY ? { l: 1, r: -1 } : Math.round(1 - yd / K.dh)))];

  /* attaque : flexion arrière (préparation) puis propulsions avant (4 frames) */
  K.attack = [
    frame(1, 1, 0, (yd) => Math.round(-(1 - yd / K.dh) * 1.5)),
    frame(1, 1, 1, (yd) => Math.round((1 - yd / K.dh) * 2)),
    frame(1, 1, 1, (yd) => Math.round((1 - yd / K.dh) * 3)),
    frame(1, 1, 0, (yd) => Math.round((1 - yd / K.dh) * 2))
  ];

  /* spéciale : rassemblement (chevelure/manteau en arrière) puis libération montante */
  K.special = [
    frame(0.98, 1, -1, (yd) => (yd < hairEnd || yd >= coatY0 ? -1 : 0)),
    frame(1, 1, -1, (yd) => Math.round((1 - yd / K.dh) * 2)),
    frame(1, 1, -2, (yd) => Math.round((1 - yd / K.dh) * 3)),
    frame(1, 1, -1, (yd) => Math.round((1 - yd / K.dh) * 4))
  ];

  /* charge : accroupissement pulsé (4 frames) */
  K.charge = [];
  for (let i = 0; i < 4; i++) K.charge.push(frame(1.04, i % 2 ? 0.93 : 0.96, 2, waveDx(i / 4 * Math.PI * 2)));

  /* parade : légère contraction + flottement du manteau (2 frames) */
  K.block = [frame(0.94, 0.97, 1, waveDx(0)), frame(0.96, 0.97, 1, waveDx(Math.PI * 0.9))];

  /* touché : inclinaison arrière */
  K.hurt = [frame(1, 1, 0, (yd) => Math.round(-(1 - yd / K.dh) * 2.5))];
}

/* pose animée : la frame choisie fait l'animation (ondulations, ciseaux, propulsion) ;
   le rendu n'ajoute que les inclinaisons aériennes et le flottement divin à l'arrêt */
function drawKojoSprite(ctx, f, t, s, flash, running) {
  const K = KOJOSPR;
  if (!K.ready || !K.idle) return;
  let set, idx, dy = 0, rot = 0;
  if (running) { set = K.run; idx = Math.floor(f.stateT / 4) % K.run.length; }
  else if (s === 'jump') { set = K.jump; idx = 0; rot = -0.08; }
  else if (s === 'fall') { set = K.fall; idx = 0; rot = 0.06; }
  else if (s === 'attack') { set = K.attack; idx = f.stateT < f.ASU ? 0 : 1 + (Math.floor((f.stateT - f.ASU) / 3) % (K.attack.length - 1)); }
  else if (s === 'special') { set = K.special; idx = f.stateT < f.SSU ? 0 : 1 + (Math.floor((f.stateT - f.SSU) / 3) % (K.special.length - 1)); }
  else if (s === 'charge') { set = K.charge; idx = Math.floor(t / 5) % K.charge.length; }
  else if (s === 'block') { set = K.block; idx = Math.floor(t / 12) % K.block.length; }
  else if (s === 'hurt') { set = K.hurt; idx = 0; rot = -0.06; }
  else { set = K.idle; idx = Math.floor(t / 6) % K.idle.length; dy = Math.sin(t / 24) * 0.8; rot = Math.sin(t / 33) * 0.02; }   // idle : flottement divin
  const fr = flash ? set[idx].flash : set[idx].cv;
  ctx.save();
  ctx.translate(0, dy);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(fr, -K.dw / 2 - 6, -K.dh);
  ctx.restore();
}

/* ---------- Combattant pixel art (8 personnages) ----------
   NOVA (0) : combattant équilibré d'origine — écharpe flottante.
   TITAN (1) : colosse de pierre — torse massif, épaulières, poings larges.
   VORTEX (2) : tempête — robe de mage, chapeau pointu, onde et laser fragiles.
   VOLT (3) : éclair — antenne-foudre, visière électrique.
   ORION (4) : chasseur — queue de cheval, épaulière, spécial au corps à corps.
   GAÏA (5) : gardienne — cuirasse, jupe de feuillage, couronne de ronces.
   PRISME (6) : arcaniste — robe évasée, capuche, orbe flottant, onde et laser puissants.
   ÉCLIPSE (7) : divin — cape d'ombre, couronne d'éclipse.
   KOJO (8) : sorcier infini — combinaison sombre à col haut, chevelure d'argent couvrant les yeux, éclairs violets et cyan. */
function drawFighter(ctx, f, t) {
  if (!f || f.state === 'ko') return;
  if (f.invuln > 0 && Math.floor(t / 5) % 2 === 0) return;
  const col = f.palOverride || fighterPalette(f.charIdx || 0, f.pid || 0);
  const flash = f.hurtFlash > 0;
  const C = (c) => (flash ? '#ffffff' : c);
  ctx.save();
  // position interpolée (rx/ry préparée par Game.render) : mouvement fluide entre les pas de simulation
  ctx.translate(Math.round(f.rx !== undefined ? f.rx : f.x), Math.round(f.ry !== undefined ? f.ry : f.y));
  ctx.scale(f.facing, 1);
  let squash = 0;
  if ((f.state === 'idle' || f.state === 'run') && f.onGround && f.stateT < 6) squash = 1;
  if (f.onGround) { ctx.globalAlpha = 0.25; px(ctx, squash ? -7 : -6, -1, squash ? 14 : 12, 2, '#10121f'); ctx.globalAlpha = 1; }

  const R = [];
  let bob = 0, lean = 0, crouch = 0;
  const s = f.state;
  const running = s === 'run';
  if (running) bob = Math.floor(f.stateT / 4) % 2;
  else if (s === 'idle') bob = Math.floor(t / 22) % 2;
  else if (s === 'charge') crouch = 1;

  const ci = f.charIdx || 0;
  const big = ci === 1 || ci === 5;       // TITAN et GAÏA : silhouettes massives
  const cw = big ? 3 : 2;     // largeur des jambes
  const lbx = big ? 0 : 1;
  const kojoSpr = ci === 8 && KOJOSPR.ready;   // KOJO : sprite image (corps procédural en secours)

  // jambes
  if (!kojoSpr) {
  let la = { x: -3, y: -5, w: cw, h: 5 }, lb = { x: lbx, y: -5, w: cw, h: 5 };
  if (running) {
    const c = Math.floor(f.stateT / 4) % 4;
    const st = [-1, 0, 1, 0][c];
    la = { x: -3 + st, y: -5, w: cw, h: 5 - (c % 2) };
    lb = { x: lbx - st, y: -5, w: cw, h: 5 - ((c + 1) % 2) };
  } else if (s === 'jump') { la = { x: -3, y: -4, w: cw, h: 4 }; lb = { x: big ? 1 : 2, y: -5, w: cw, h: 3 }; }
  else if (s === 'fall') { la = { x: -4, y: -5, w: cw, h: 4 }; lb = { x: big ? 1 : 2, y: -4, w: cw, h: 4 }; }
  else if (s === 'block') { la = { x: -4, y: -5, w: cw, h: 5 }; lb = { x: 0, y: -5, w: cw, h: 5 }; }
  for (const l of [la, lb]) R.push({ x: l.x, y: l.y, w: l.w, h: l.h, c: C(col.mainD) });
  }

  const ty = -11 - bob - crouch + squash;
  const hy = ty - 6;

  if (ci === 1) {
    // TITAN : torse massif + épaulières de pierre + fissures
    R.push({ x: -4, y: ty, w: 8, h: 7, c: C(col.main) });
    R.push({ x: 2, y: ty + 1, w: 2, h: 6, c: C(col.mainD) });
    R.push({ x: -4, y: ty, w: 8, h: 1, c: C(col.mainHi) });
    R.push({ x: -4, y: ty + 6, w: 8, h: 1, c: C(col.accent) });
    R.push({ x: -6, y: ty, w: 3, h: 3, c: C(col.mainD) });
    R.push({ x: 4, y: ty, w: 3, h: 3, c: C(col.mainHi) });
    R.push({ x: -1, y: ty + 3, w: 1, h: 2, c: C(col.hair) });
    R.push({ x: -3, y: ty + 2, w: 1, h: 1, c: C(col.hair) });
    // tête de pierre, sourcil lourd
    R.push({ x: -2, y: hy, w: 6, h: 5, c: C(col.skin) });
    R.push({ x: -2, y: hy, w: 6, h: 1, c: C(col.skinHi) });
    R.push({ x: -3, y: hy - 2, w: 8, h: 3, c: C(col.hair) });
    R.push({ x: -3, y: hy - 2, w: 8, h: 1, c: C(col.hairHi) });
    R.push({ x: -3, y: hy + 1, w: 1, h: 2, c: C(col.hair) });
    R.push({ x: 3, y: hy + 1, w: 1, h: 2, c: C(col.hair) });
    if (!flash) R.push({ x: 1, y: hy + 2, w: 2, h: 1, c: col.eye });
  } else if (ci === 5) {
    // GAÏA : cuirasse de terre + gemme + jupe de feuillage + couronne de ronces
    R.push({ x: -4, y: ty, w: 8, h: 7, c: C(col.main) });
    R.push({ x: 2, y: ty + 1, w: 2, h: 6, c: C(col.mainD) });
    R.push({ x: -4, y: ty, w: 8, h: 1, c: C(col.mainHi) });
    R.push({ x: -1, y: ty + 2, w: 2, h: 2, c: C(col.accent) });
    R.push({ x: -6, y: ty, w: 3, h: 3, c: C(col.mainD) });
    R.push({ x: 4, y: ty, w: 3, h: 3, c: C(col.mainHi) });
    R.push({ x: -5, y: ty + 6, w: 10, h: 2, c: C(col.hair) });
    R.push({ x: -4, y: ty + 8, w: 8, h: 1, c: C(col.hairHi) });
    R.push({ x: -2, y: ty + 3, w: 1, h: 2, c: C(col.hair) });
    R.push({ x: -2, y: hy, w: 6, h: 5, c: C(col.skin) });
    R.push({ x: -2, y: hy, w: 6, h: 1, c: C(col.skinHi) });
    R.push({ x: -3, y: hy - 2, w: 8, h: 3, c: C(col.hair) });
    R.push({ x: -3, y: hy - 2, w: 8, h: 1, c: C(col.hairHi) });
    R.push({ x: -1, y: hy - 4, w: 1, h: 2, c: C(col.accent) });
    R.push({ x: 1, y: hy - 5, w: 1, h: 3, c: C(col.accent) });
    R.push({ x: 3, y: hy - 4, w: 1, h: 2, c: C(col.accent) });
    if (!flash) R.push({ x: 2, y: hy + 2, w: 1, h: 1, c: col.eye });
  } else if (ci === 2 || ci === 6) {
    // PRISME / VORTEX : robe évasée à deux étages, capuche, visage dans l'ombre
    R.push({ x: -2, y: ty, w: 5, h: 6, c: C(col.main) });
    R.push({ x: 1, y: ty + 1, w: 2, h: 5, c: C(col.mainD) });
    R.push({ x: -2, y: ty, w: 5, h: 1, c: C(col.mainHi) });
    R.push({ x: -3, y: ty + 6, w: 7, h: 3, c: C(col.main) });
    R.push({ x: -4, y: ty + 9, w: 9, h: 2, c: C(col.mainD) });
    R.push({ x: -4, y: ty + 9, w: 9, h: 1, c: C(col.accent) });
    // tête pâle + capuche enveloppante
    R.push({ x: -2, y: hy, w: 6, h: 6, c: C(col.skin) });
    R.push({ x: -2, y: hy, w: 6, h: 1, c: C(col.skinHi) });
    R.push({ x: -3, y: hy - 2, w: 8, h: 3, c: C(col.hair) });
    R.push({ x: -3, y: hy - 2, w: 8, h: 1, c: C(col.hairHi) });
    R.push({ x: -3, y: hy + 1, w: 1, h: 4, c: C(col.hair) });
    R.push({ x: 3, y: hy + 1, w: 1, h: 4, c: C(col.hair) });
    R.push({ x: -1, y: hy + 1, w: 4, h: 3, c: C('#241a3e') });
    if (!flash) R.push({ x: 1, y: hy + 2, w: 1, h: 1, c: col.eye });
  } else if (ci === 8) {
    // KOJO : corps procédural utilisé seulement si le sprite image n'est pas encore chargé
    if (!KOJOSPR.ready) {
    R.push({ x: -3, y: ty, w: 6, h: 6, c: C(col.main) });
    R.push({ x: 1, y: ty + 1, w: 2, h: 5, c: C(col.mainD) });
    R.push({ x: -3, y: ty, w: 6, h: 1, c: C(col.mainHi) });
    R.push({ x: -1, y: ty + 4, w: 2, h: 1, c: C(col.accent) });   // boucle violette
    R.push({ x: -2, y: hy, w: 6, h: 6, c: C(col.skin) });
    R.push({ x: -2, y: hy, w: 6, h: 1, c: C(col.skinHi) });
    R.push({ x: -3, y: hy - 2, w: 8, h: 3, c: C(col.hair) });
    R.push({ x: -3, y: hy - 2, w: 8, h: 1, c: C(col.hairHi) });
    R.push({ x: -3, y: hy + 1, w: 1, h: 4, c: C(col.hair) });     // mèches latérales longues
    R.push({ x: 3, y: hy + 1, w: 1, h: 4, c: C(col.hair) });
    R.push({ x: -2, y: hy + 1, w: 6, h: 2, c: C(col.hair) });     // frange d'argent sur les yeux
    if (!flash) {                                                  // éclats violets percant la frange
      R.push({ x: -1, y: hy + 2, w: 1, h: 1, c: col.accent });
      R.push({ x: 2, y: hy + 2, w: 1, h: 1, c: col.accent });
    }
    R.push({ x: -2, y: hy + 4, w: 6, h: 1, c: C(col.mainD) });    // col haut (couvre le bas du visage)
    R.push({ x: -3, y: hy + 5, w: 7, h: 1, c: C(col.main) });     // col évasé sur les épaules
    }
  } else {
    // NOVA : torse + ceinture + tête + écharpe flottante en 5 segments
    R.push({ x: -3, y: ty, w: 6, h: 6, c: C(col.main) });
    R.push({ x: 1, y: ty + 1, w: 2, h: 5, c: C(col.mainD) });
    R.push({ x: -3, y: ty, w: 6, h: 1, c: C(col.mainHi) });
    R.push({ x: -3, y: ty + 5, w: 6, h: 1, c: C(col.accent) });
    const wob = Math.round(Math.sin(t / 6)), wob2 = Math.round(Math.sin(t / 6 + 0.9));
    R.push({ x: -2, y: ty - 1, w: 6, h: 1, c: C(col.accent) });
    R.push({ x: -5, y: ty - 1 + wob, w: 3, h: 1, c: C(col.accent) });
    R.push({ x: -7, y: ty + wob, w: 2, h: 1, c: C(col.accent) });
    R.push({ x: -9, y: ty + 1 + wob2, w: 2, h: 1, c: C(col.accent) });
    R.push({ x: -11, y: ty + 2 + wob2, w: 2, h: 1, c: C(col.accentHi) });
    R.push({ x: -2, y: hy, w: 6, h: 6, c: C(col.skin) });
    R.push({ x: -2, y: hy, w: 6, h: 1, c: C(col.skinHi) });
    R.push({ x: -3, y: hy - 2, w: 8, h: 3, c: C(col.hair) });
    R.push({ x: -3, y: hy - 2, w: 8, h: 1, c: C(col.hairHi) });
    R.push({ x: -3, y: hy + 1, w: 1, h: 3, c: C(col.hair) });
    R.push({ x: 3, y: hy + 1, w: 1, h: 2, c: C(col.hair) });
    if (!flash) R.push({ x: 2, y: hy + 2, w: 1, h: 2, c: col.eye });
  }

  // signatures des nouveaux personnages (VOLT / ORION / GAÏA / VORTEX / ÉCLIPSE)
  if (ci === 3) {
    // VOLT : antenne-foudre + visière électrique + étincelle vagabonde
    R.push({ x: 0, y: hy - 5, w: 1, h: 3, c: C(col.hair) });
    R.push({ x: 1, y: hy - 6, w: 1, h: 2, c: C(col.accent) });
    R.push({ x: -2, y: hy + 2, w: 6, h: 1, c: flash ? '#ffffff' : col.accentHi });
    if (!flash && t % 8 < 4) R.push({ x: -6, y: ty + 1 + (t % 16 < 8 ? 0 : 2), w: 1, h: 1, c: col.accentHi });
  } else if (ci === 4) {
    // ORION : queue de cheval + épaulière + plume d'étoile
    R.push({ x: -5, y: hy - 1, w: 3, h: 2, c: C(col.hair) });
    R.push({ x: -6, y: hy + 1, w: 2, h: 3, c: C(col.hair) });
    R.push({ x: -6, y: hy + 4, w: 1, h: 2, c: C(col.hairHi) });
    R.push({ x: 2, y: ty - 2, w: 3, h: 2, c: C(col.mainD) });
    if (!flash && t % 7 < 3) R.push({ x: -7, y: ty + 2, w: 1, h: 1, c: col.accent });
  } else if (ci === 5) {
    // GAÏA : graine lumineuse qui flotte près de l'épaule
    if (!flash && t % 6 < 3) R.push({ x: 5, y: ty - 2, w: 1, h: 1, c: col.accentHi });
  } else if (ci === 2) {
    // VORTEX : chapeau pointu + volute d'orage
    R.push({ x: -4, y: hy - 3, w: 10, h: 1, c: C(col.mainD) });
    R.push({ x: -2, y: hy - 5, w: 6, h: 2, c: C(col.main) });
    R.push({ x: 0, y: hy - 7, w: 2, h: 2, c: C(col.main) });
    R.push({ x: -3, y: hy - 3, w: 2, h: 1, c: C(col.accent) });
    if (!flash && t % 10 < 5) R.push({ x: 6, y: ty + 2, w: 1, h: 1, c: col.accentHi });
  } else if (ci === 7) {
    // ÉCLIPSE : cape d'ombre + couronne d'éclipse + lueur corona
    R.push({ x: -7, y: ty - 1, w: 3, h: 9, c: C(col.hair) });
    R.push({ x: -6, y: ty + 8, w: 2, h: 2, c: C(col.hairHi) });
    R.push({ x: -1, y: hy - 4, w: 4, h: 1, c: C(col.accent) });
    R.push({ x: 0, y: hy - 6, w: 1, h: 2, c: C(col.accent) });
    R.push({ x: 2, y: hy - 5, w: 1, h: 1, c: C(col.accentHi) });
    if (!flash && t % 9 < 4) R.push({ x: -8, y: ty + 3, w: 1, h: 1, c: col.accentHi });
  } else if (ci === 8) {
    // KOJO : chevelu hérissé du sprite de secours uniquement
    if (!KOJOSPR.ready) {
    const wq = Math.round(Math.sin(t / 6));
    R.push({ x: -2 + wq, y: hy - 5, w: 1, h: 3, c: C(col.hair) });
    R.push({ x: 0, y: hy - 6, w: 2, h: 4, c: C(col.hair) });
    R.push({ x: 2, y: hy - 5, w: 2, h: 3, c: C(col.hair) });
    R.push({ x: 1, y: hy - 7, w: 1, h: 2, c: C(col.hairHi) });
    R.push({ x: 4, y: hy - 4, w: 1, h: 2, c: C(col.hairHi) });
    }
  }

  // bras selon la pose (poings larges pour TITAN, manches sombres pour KOJO)
  if (!kojoSpr) {
  const fw = big ? 3 : 2, fh = big ? 3 : 2;
  const armC = ci === 8 ? col.main : col.skin;   // KOJO : sleeves de sa combinaison
  if (s === 'attack') {
    if (f.stateT < f.ASU) R.push({ x: 2, y: ty - 2, w: fw, h: fh, c: C(armC) });
    else { R.push({ x: 3, y: ty + 1, w: big ? 5 : 4, h: 2, c: C(armC) }); lean = big ? 2 : 1; }
  } else if (s === 'special') {
    if (f.stateT < f.SSU) {
      R.push({ x: -1, y: ty - 3, w: fw, h: fh, c: C(armC) });
      R.push({ x: 1, y: ty - 2, w: fw, h: fh, c: C(armC) });
    } else { R.push({ x: 3, y: ty, w: 5, h: 2, c: C(armC) }); lean = 2; }
  } else if (s === 'charge') {
    R.push({ x: -5, y: ty + 1, w: fw, h: fh, c: C(armC) });
    R.push({ x: 3, y: ty + 1, w: fw, h: fh, c: C(armC) });
  } else if (s === 'block') {
    R.push({ x: 3, y: ty, w: 2, h: 3, c: C(armC) });
  } else if (running) {
    const c = Math.floor(f.stateT / 4) % 4;
    const st = [-1, 0, 1, 0][c];
    R.push({ x: -4 + st, y: ty + 1, w: 1, h: 3, c: C(armC) });
    R.push({ x: 3 + st, y: ty + 1, w: 1, h: 3, c: C(armC) });
  } else if (s === 'jump' || s === 'fall') {
    R.push({ x: 3, y: ty - 1, w: 1, h: 3, c: C(armC) });
    R.push({ x: -4, y: ty, w: 1, h: 3, c: C(armC) });
  } else {
    R.push({ x: -4, y: ty + 1, w: 1, h: 3, c: C(armC) });
    R.push({ x: 3, y: ty + 1, w: 1, h: 3, c: C(armC) });
  }
  }

  // silhouette (contour) puis couleurs — sautée pour le sprite image de KOJO
  if (!kojoSpr) {
  for (const r of R) px(ctx, r.x - lean, r.y - 1, r.w + 2, r.h + 2, '#1a1c2c');
  for (const r of R) px(ctx, r.x - lean, r.y, r.w, r.h, r.c);
  } else {
    drawKojoSprite(ctx, f, t, s, flash, running);   // KOJO : l'image fournie, posée animée
  }

  // bouclier de parade
  if (s === 'block') {
    const gy = ty - 3, gh = 12;
    px(ctx, 4, gy - 1, 4, gh + 2, '#1a1c2c');
    px(ctx, 5, gy, 2, gh, flash ? '#ffffff' : col.accent);
    px(ctx, 5, gy, 1, gh, '#ffffff');
    px(ctx, 5, gy + gh - 1, 2, 1, col.mainD);
  }

  // mages (PRISME / VORTEX / ÉCLIPSE / KOJO) : orbe flottant près de la main + ligne de visée pendant la charge
  if ((ci === 2 || ci === 6 || ci === 7 || ci === 8) && !flash) {
    const ox = 6, oy2 = ty - 2 + Math.round(Math.sin(t / 9) * 1.5);
    px(ctx, ox, oy2, 3, 3, '#1a1c2c');
    px(ctx, ox, oy2, 2, 2, col.accent);
    px(ctx, ox, oy2, 1, 1, '#ffffff');
    if (s === 'charge') {
      const by = -9;
      for (let dx = 10; dx < 210; dx += 7) {
        if ((Math.floor(t / 3 + dx / 7) % 2) !== 0) continue;
        ctx.globalAlpha = 0.22 + 0.2 * Math.sin(t / 4 + dx * 0.3);
        px(ctx, dx, by, 3, 1, col.accentHi);
        ctx.globalAlpha = 1;
      }
    }
  }

  // KOJO : orbes jumeaux tournent autour de lui — couleurs du SKIN équipé
  // (braise MALÉFIQUE, lumière CÉLESTE, rouge et or de NOËL ; rouge et violet
  // en version de base) + éclairs qui crépitent (étincelles du skin)
  if (ci === 8 && !flash) {
    const kp = (typeof SKIN_DEFS !== 'undefined' && f.skin && SKIN_DEFS[f.skin]) ? SKIN_DEFS[f.skin].pal : null;
    const kc = (typeof SKIN_FX !== 'undefined' && f.skin && SKIN_FX[f.skin]) ? SKIN_FX[f.skin].spark : null;
    const oa = t / 9;
    px(ctx, Math.cos(oa) * 8 - 1, -9 + Math.sin(oa) * 4 - 1, 2, 2, kp ? kp.accent : '#ff5b4a');
    px(ctx, Math.cos(oa + 3.14) * 8 - 1, -9 + Math.sin(oa + 3.14) * 4 - 1, 2, 2, kp ? kp.accentHi : '#b06cff');
    const seq = Math.floor(t / 4);
    for (let i = 0; i < 3; i++) {
      const sd = (seq * 5 + i * 11) % 17;
      const side = (sd % 2 === 0) ? -1 : 1;
      const bx = side * (8 + (sd * 7) % 9);
      const by = -20 + (sd * 3) % 16;
      const lc = kc ? kc[((seq + i) % 2 === 0) ? 1 : 0] : (((seq + i) % 2 === 0) ? '#b06cff' : '#7cffea');
      ctx.globalAlpha = 0.36 + 0.36 * (((seq + i) % 3) / 2);
      px(ctx, bx, by, 1, 3, lc);
      px(ctx, bx - side, by + 2, 1, 3, lc);
      px(ctx, bx - side * 2, by + 4, 1, 2, lc);
      ctx.globalAlpha = 1;
    }
  }

  // aura de malédiction : la victime de KOJO crépite pendant les 3 s à 400 % —
  // aux couleurs du skin du KOJO qui a jeté la malédiction (curseSk)
  if (f.curseT > 0) {
    const cp = (typeof SKIN_DEFS !== 'undefined' && f.curseSk && SKIN_DEFS[f.curseSk]) ? SKIN_DEFS[f.curseSk].pal : null;
    const cA = cp ? cp.main : '#b06cff';
    const cB = cp ? cp.mainHi : '#e2ccff';
    const fl = Math.floor(t / 3) % 2;
    ctx.globalAlpha = 0.28 + 0.18 * fl;
    ctx.strokeStyle = cA;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -9, 11 + fl, 0, 6.2832);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = t / 7 + i * 2.09;
      px(ctx, Math.cos(a) * 10 - 1, -9 + Math.sin(a) * 10 - 1, 2, 2, i === fl ? cB : cA);
    }
    ctx.globalAlpha = 1;
  }

  // halo de charge de l'attaque spéciale (orbes + particules convergentes)
  if (s === 'charge') {
    const prog = Math.min(1, f.chargeT / f.CFR);
    const rr = 7 + prog * 8 + Math.sin(t / 2.5);
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t / 3);
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -9, rr, 0, 6.2832);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = t / 8 + i * 1.047;
      const orb = 2 + (i % 2);
      px(ctx, Math.cos(a) * rr - 1, -9 + Math.sin(a) * rr - 1, orb, orb, col.accent);
    }
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.06 + i * 0.33) % 1;
      const a2 = i * 2.1 + t / 30;
      const dd = (1 - k) * 16;
      const sz = prog > 0.6 ? 2 : 1;
      ctx.globalAlpha = k * 0.8;
      px(ctx, Math.cos(a2) * dd - 1, -9 + Math.sin(a2) * dd - 1, sz, sz, '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  // étincelles d'invulnérabilité après respawn
  if (f.invuln > 0) {
    const a = t / 10;
    px(ctx, Math.cos(a) * 8 - 1, -9 + Math.sin(a) * 10, 1, 1, '#ffffff');
    px(ctx, -Math.cos(a) * 8 - 1, -9 - Math.sin(a) * 10, 1, 1, col.accent);
  }

  // étoiles qui tournent au-dessus de la tête pendant l'étourdissement
  if (s === 'hurt' && f.stateT < 40) {
    const ot = f.stateT / 5;
    for (let i = 0; i < 3; i++) {
      const a = ot + i * 2.09;
      px(ctx, Math.cos(a) * 7 - 1, hy - 5 + Math.sin(a) * 3, 2, 2, i === 0 ? '#ffd76e' : '#fff3b0');
    }
  }
  ctx.restore();
}

/* ---------- Effets ---------- */
function drawEffect(ctx, e) {
  const p = e.t / e.life;
  // position interpolée si le jeu l'a préparée (ondes, particules) ; sinon position brute
  const X = (e.rx !== undefined) ? e.rx : e.x;
  const Y = (e.ry !== undefined) ? e.ry : e.y;
  if (e.kind === 'slash') {
    const col = e.acc || '#ffd76e';
    const n = 11;
    for (let i = 0; i <= n; i++) {
      const a = -1.35 + 2.7 * (i / n);
      const r = e.big ? 6 + p * 18 : 4 + p * 12;
      ctx.globalAlpha = (1 - p) * (0.45 + 0.55 * Math.sin(Math.PI * i / n));
      px(ctx, X + e.face * Math.cos(a) * r, Y - 9 + Math.sin(a) * r, e.big ? 3 : 2, e.big ? 3 : 2, p < 0.45 ? '#ffffff' : col);
    }
    ctx.globalAlpha = 1;
  } else if (e.kind === 'spark') {
    for (let i = 0; i < 8; i++) {
      const a = e.a + i * 0.785;
      const d = 2 + p * (e.big ? 16 : 9);
      ctx.globalAlpha = 1 - p;
      px(ctx, X + Math.cos(a) * d, Y + Math.sin(a) * d, 2, 2, p < 0.4 ? '#ffffff' : e.c);
    }
    // étoile centrale qui rétrécit
    const s0 = Math.max(1, Math.round(4 * (1 - p)));
    ctx.globalAlpha = 1 - p;
    px(ctx, X - s0, Y - 1, s0 * 2, 2, '#ffffff');
    px(ctx, X - 1, Y - s0, 2, s0 * 2, '#ffffff');
    ctx.globalAlpha = 1;
  } else if (e.kind === 'star') {
    // étoile à 4 branches qui gonfle puis se replie (impact réussi)
    const r = (e.big ? 9 : 6) * Math.sin(Math.min(1, p) * Math.PI);
    const c0 = p < 0.5 ? '#ffffff' : (e.big ? '#ffd76e' : '#cfeaff');
    ctx.globalAlpha = 1 - p * 0.7;
    px(ctx, X - r, Y - 1, r * 2, 2, c0);
    px(ctx, X - 1, Y - r, 2, r * 2, c0);
    px(ctx, X - r * 0.5, Y - r * 0.5 - 1, 1, 1, c0);
    px(ctx, X + r * 0.5, Y - r * 0.5 - 1, 1, 1, c0);
    px(ctx, X - r * 0.5, Y + r * 0.5, 1, 1, c0);
    px(ctx, X + r * 0.5, Y + r * 0.5, 1, 1, c0);
    ctx.globalAlpha = 1;
  } else if (e.kind === 'ring') {
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = p < 0.5 ? '#ffffff' : '#ff9d5c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(X, Y, 4 + p * 46, 0, 6.2832);
    ctx.stroke();
    ctx.globalAlpha = (1 - p) * 0.5;
    ctx.strokeStyle = '#ffd76e';
    ctx.beginPath();
    ctx.arc(X, Y, 4 + p * 30, 0, 6.2832);
    ctx.stroke();
    ctx.globalAlpha = 1 - p;
    for (let i = 0; i < 12; i++) {
      const a = i * 0.523 + e.a;
      const d = 6 + p * 44;
      px(ctx, X + Math.cos(a) * d, Y + Math.sin(a) * d, 3, 3, p < 0.5 ? '#ffd76e' : '#ff5b4a');
    }
    ctx.globalAlpha = 1;
  } else if (e.kind === 'burst') {
    // déflagration en rayons droits (KO, spéciale qui passe)
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i * 6.2832) / n + (e.a || 0);
      const r0 = 3 + p * (e.rad || 30);
      const r1 = r0 + (1 - p) * 7;
      ctx.globalAlpha = 1 - p;
      const c0 = p < 0.35 ? '#ffffff' : (e.c || '#ffd76e');
      for (let k = 0; k < 3; k++) {
        const rr = r0 + (r1 - r0) * k / 2;
        px(ctx, X + Math.cos(a) * rr, Y + Math.sin(a) * rr, 2, 2, c0);
      }
    }
    ctx.globalAlpha = 1;
  } else if (e.kind === 'wave') {
    // onde arcanique : croissant d'énergie filant devant PRISME
    const d = e.dir || 1;
    const m = SLOT_MAIN[(e.slot || 0) % 4];
    for (let k = 3; k >= 1; k--) {
      ctx.globalAlpha = 0.16 * (4 - k);
      px(ctx, X - d * (4 * k + 3), Y - 3 + k, 3, 7 - k * 2, m.mainD);
    }
    ctx.globalAlpha = 1;
    const cols = [[-3, 2], [-2, 4], [-1, 6], [0, 8], [1, 6], [2, 4], [3, 2]];
    for (const cc of cols) px(ctx, X + d * cc[0] - 1, Y - cc[1] / 2, 2, cc[1], m.main);
    px(ctx, X + d * 4 - 1, Y - 3, 2, 6, '#ffffff');
    px(ctx, X + d * 5 - 1, Y - 1, 2, 2, '#ffffff');
    ctx.globalAlpha = 0.8;
    px(ctx, X - d * 2, Y - 5, 1, 1, m.mainHi);
    px(ctx, X - d * 5, Y + 4, 1, 1, m.mainHi);
    ctx.globalAlpha = 1;
  } else if (e.kind === 'laser') {
    // rayon laser plein écran : lueur externe, faisceau coloré, cœur blanc,
    // impulsions qui filent le long du rayon, bouche d'émission et impact au bord
    const p = e.t / e.life;
    const hot = e.t <= (e.hot || 6);
    const m = SLOT_MAIN[(e.slot || 0) % 4];
    const x0 = Math.min(e.x0, e.x0 + e.dir * 600);
    const x1 = Math.max(e.x0, e.x0 + e.dir * 600);
    const jit = hot ? Math.round(Math.random() * 2 - 1) : 0;
    const coreH = hot ? 3 : Math.max(1, 3 * (1 - p));
    ctx.globalAlpha = hot ? 0.28 : 0.2 * (1 - p);
    px(ctx, x0, e.y - coreH - 2 + jit, x1 - x0, coreH * 2 + 4, m.mainD);
    ctx.globalAlpha = hot ? 0.9 : (1 - p);
    px(ctx, x0, e.y - coreH + jit, x1 - x0, coreH * 2, m.main);
    ctx.globalAlpha = 1;
    px(ctx, x0, e.y - 1 + jit, x1 - x0, 2, hot ? '#ffffff' : m.mainHi);
    if (hot) {
      for (let k = 0; k < 8; k++) {
        const dx = x0 + ((e.t * 9 + k * 37) % Math.max(1, x1 - x0));
        px(ctx, dx, e.y - 2 + jit, 3, 3, m.mainHi);
      }
    }
    // bouche d'émission : éclat carré qui rétrécit
    const mz = hot ? 7 : Math.max(1, 7 * (1 - p));
    ctx.globalAlpha = hot ? 0.9 : (1 - p);
    px(ctx, e.x0 - mz / 2 - 1, e.y - mz / 2 - 1, mz + 2, mz + 2, m.main);
    ctx.globalAlpha = 1;
    px(ctx, e.x0 - mz / 2, e.y - mz / 2, mz, mz, '#ffffff');
    // impact au bord de l'écran
    const ex = e.dir > 0 ? VIEW_W - 2 : 2;
    ctx.globalAlpha = hot ? 0.95 : (1 - p);
    px(ctx, ex - 2, e.y - coreH - 3 + jit, 5, coreH * 2 + 6, '#ffffff');
    ctx.globalAlpha = hot ? 0.6 : 0.5 * (1 - p);
    px(ctx, ex - 4, e.y - coreH - 5 + jit, 9, coreH * 2 + 10, m.main);
    ctx.globalAlpha = 1;
  } else if (e.kind === 'orb') {
    // orbe rouge de KOJO : bombe de feu pulsante, traînée de flammes
    const d = e.dir || 1;
    const hot = Math.floor((e.life || 0) / 2) % 2 === 0;
    ctx.globalAlpha = 0.7;
    px(ctx, X - d * 5, Y - 2, 3, 4, '#c93a2e');
    ctx.globalAlpha = 0.42;
    px(ctx, X - d * 8, Y - 1, 3, 2, '#a82a20');
    ctx.globalAlpha = 1;
    px(ctx, X - 3, Y - 4, 7, 9, '#8f2a20');
    px(ctx, X - 2, Y - 3, 5, 7, hot ? '#ff5b4a' : '#f04a3a');
    px(ctx, X - 1, Y - 2, 3, 5, hot ? '#ff9d7c' : '#ff8a6a');
    px(ctx, X - 1 + (d > 0 ? 1 : 0), Y - 1, 2, 2, '#ffffff');
  } else if (e.kind === 'curse') {
    // orbe maudit de KOJO : sphère violette qui tourbillonne, cœur blanc
    const d = e.dir || 1;
    const pu = Math.floor((e.life || 0) / 3) % 2;
    ctx.globalAlpha = 0.5 + 0.2 * pu;
    px(ctx, X - d * 5, Y - 2, 3, 4, '#6a3fa8');
    ctx.globalAlpha = 1;
    px(ctx, X - 3, Y - 4, 7, 9, '#3d2466');
    px(ctx, X - 2, Y - 3, 5, 7, pu ? '#b06cff' : '#9a54f0');
    px(ctx, X - 1, Y - 2, 3, 5, '#d9bfff');
    px(ctx, X - 1, Y - 1, 2, 2, '#ffffff');
    const a = (e.life || 0) / 2.5;
    px(ctx, X - 1 + Math.cos(a) * 5, Y - 1 + Math.sin(a) * 5, 1, 1, '#e2ccff');
    px(ctx, X - 1 - Math.cos(a) * 5, Y - 1 - Math.sin(a) * 5, 1, 1, '#b06cff');
  } else if (e.kind === 'dust') {
    ctx.globalAlpha = 0.8 * (1 - p);
    const sz = e.small ? 1 : 2;
    px(ctx, X - 3 - p * 6, Y - 2 - p * 2, sz, sz, '#e8e8f0');
    px(ctx, X + 1 + p * 6, Y - 2 - p * 2, sz, sz, '#e8e8f0');
    if (!e.small) px(ctx, X - p * 10, Y - p * 4, 1, 1, '#f4f4fa');
    ctx.globalAlpha = 1;
  } else if (e.kind === 'shock') {
    // onde de choc au sol : double lueur qui s'étale
    const r = 3 + p * (e.small ? 12 : 20);
    const c0 = p < 0.4 ? '#ffffff' : '#dfeafc';
    ctx.globalAlpha = (1 - p) * 0.9;
    px(ctx, X - r, Y - 1, r * 2, 1, c0);
    px(ctx, X - r * 0.6, Y - 2, r * 1.2, 1, c0);
    px(ctx, X - r * 0.35, Y - 3, r * 0.7, 1, c0);
    ctx.globalAlpha = 1;
  } else if (e.kind === 'dmg') {
    // dégâts flottants « +12 % »
    const rise = p * 16;
    ctx.globalAlpha = p < 0.7 ? 1 : (1 - p) / 0.3;
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1a1c2c';
    ctx.fillText(e.txt, X + 1, Y - rise + 1);
    ctx.fillStyle = p < 0.6 ? '#ffffff' : '#ffd76e';
    ctx.fillText(e.txt, X, Y - rise);
    ctx.globalAlpha = 1;
  } else if (e.kind === 'coin') {
    // pièce dorée gagnée : monte en oscillant, +1 au-dessus
    const rise = -p * 16;
    const wob = Math.round(Math.sin(e.t * 0.4) * 2);
    ctx.globalAlpha = 1 - p * 0.8;
    px(ctx, X - 4 + wob, Y - 5 + rise, 8, 8, '#1a1c2c');
    px(ctx, X - 3 + wob, Y - 4 + rise, 6, 6, '#c9962e');
    px(ctx, X - 2 + wob, Y - 3 + rise, 4, 4, '#ffd76e');
    px(ctx, X - 2 + wob, Y - 3 + rise, 1, 1, '#fff3c4');
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#1a1c2c';
    ctx.fillText('+1', X + wob + 1, Y - 8 + rise);
    ctx.fillStyle = '#ffd76e';
    ctx.fillText('+1', X + wob, Y - 9 + rise);
    ctx.globalAlpha = 1;
  } else if (e.kind === 'pt') {
    // particule libre (motes de charge, débris de KO)
    ctx.globalAlpha = p < 0.6 ? 1 : (1 - p) / 0.4;
    const sz = e.s || 1;
    px(ctx, X, Y, sz, sz, e.c || '#ffffff');
    ctx.globalAlpha = 1;
  }
}

/* ---------- Vignettage pixel (bords très légèrement assombris) ---------- */
function drawVignette(ctx) {
  const shade = 'rgba(12,10,28,0.30)';
  const shade2 = 'rgba(12,10,28,0.16)';
  const shade3 = 'rgba(12,10,28,0.08)';
  px(ctx, 0, 0, VIEW_W, 1, shade);
  px(ctx, 0, VIEW_H - 1, VIEW_W, 1, shade);
  px(ctx, 0, 0, 1, VIEW_H, shade);
  px(ctx, VIEW_W - 1, 0, 1, VIEW_H, shade);
  px(ctx, 1, 1, VIEW_W - 2, 1, shade2);
  px(ctx, 1, VIEW_H - 2, VIEW_W - 2, 1, shade2);
  px(ctx, 1, 1, 1, VIEW_H - 2, shade2);
  px(ctx, VIEW_W - 2, 1, 1, VIEW_H - 2, shade2);
  px(ctx, 2, 2, VIEW_W - 4, 1, shade3);
  px(ctx, 2, VIEW_H - 3, VIEW_W - 4, 1, shade3);
  px(ctx, 2, 2, 1, VIEW_H - 4, shade3);
  px(ctx, VIEW_W - 3, 2, 1, VIEW_H - 4, shade3);
}

/* ---------- Texte et HUD ---------- */
function drawCenter(ctx, text, y, size, color) {
  ctx.font = size + 'px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const x = VIEW_W / 2;
  ctx.fillStyle = '#1a1c2c';
  ctx.fillText(text, x + 1, y + 1);
  ctx.fillText(text, x - 1, y - 1);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
function dmgColor(d) {
  if (d < 40) return '#ffffff';
  if (d < 80) return '#ffd76e';
  if (d < 120) return '#ff9d3c';
  return '#ff4b3c';
}
/* portrait pixel du combattant dans son cadre (une variante par personnage) */
function drawMiniFace(ctx, x, y, col, facing, charIdx) {
  px(ctx, x - 1, y - 1, 22, 22, '#1a1c2c');
  px(ctx, x, y, 20, 20, '#141726');
  const fx = x + 4, fy = y + 3;
  const ci = charIdx || 0;
  if (ci === 1) {
    // TITAN : casque lourd, visage de pierre, yeux d'or
    px(ctx, fx - 1, fy, 14, 4, col.hair);
    px(ctx, fx - 1, fy, 14, 1, col.hairHi);
    px(ctx, fx, fy + 4, 12, 9, col.skin);
    px(ctx, fx, fy + 4, 12, 1, col.skinHi);
    px(ctx, fx - 1, fy + 3, 14, 2, col.main);
    px(ctx, fx - 1, fy + 3, 14, 1, col.mainHi);
    px(ctx, fx + 2, fy + 6, 8, 1, col.hair);
    const ex = facing > 0 ? fx + 6 : fx + 4;
    px(ctx, ex, fy + 7, 2, 2, col.accent);
    px(ctx, fx, fy + 1, 1, 1, col.mainHi);
    px(ctx, fx + 11, fy + 1, 1, 1, col.mainHi);
    px(ctx, fx + 2, fy + 11, 8, 1, col.mainD);
  } else if (ci === 2) {
    // VORTEX : chapeau pointu d'orage + éclair
    px(ctx, fx + 3, fy - 2, 4, 3, col.mainD);
    px(ctx, fx - 1, fy, 14, 4, col.mainD);
    px(ctx, fx - 1, fy, 14, 1, col.main);
    px(ctx, fx - 1, fy + 3, 14, 1, col.accent);
    px(ctx, fx, fy + 4, 12, 9, col.skin);
    px(ctx, fx, fy + 4, 12, 1, col.skinHi);
    px(ctx, fx - 1, fy + 4, 14, 1, col.main);
    px(ctx, facing > 0 ? fx + 6 : fx + 5, fy + 7, 1, 2, col.accentHi);
    px(ctx, fx + 2, fy + 11, 8, 1, col.mainD);
  } else if (ci === 3) {
    // VOLT : visière électrique + éclair d'antenne
    px(ctx, fx - 1, fy, 14, 4, col.hair);
    px(ctx, fx - 1, fy, 14, 1, col.hairHi);
    px(ctx, fx + 3, fy - 2, 2, 2, col.accent);
    px(ctx, fx, fy + 4, 12, 9, col.skin);
    px(ctx, fx, fy + 4, 12, 1, col.skinHi);
    px(ctx, fx - 1, fy + 3, 14, 2, col.main);
    px(ctx, fx, fy + 6, 12, 2, col.accentHi);
    px(ctx, facing > 0 ? fx + 7 : fx + 4, fy + 7, 2, 1, col.accent);
    px(ctx, fx + 2, fy + 11, 8, 1, col.mainD);
  } else if (ci === 4) {
    // ORION : queue de cheval + étoile du chasseur
    px(ctx, fx - 1, fy, 14, 4, col.hair);
    px(ctx, fx - 1, fy, 14, 1, col.hairHi);
    px(ctx, fx - 3, fy + 2, 2, 5, col.hair);
    px(ctx, fx - 3, fy + 4, 1, 2, col.hairHi);
    px(ctx, fx, fy + 4, 12, 9, col.skin);
    px(ctx, fx, fy + 4, 12, 1, col.skinHi);
    px(ctx, fx - 1, fy + 3, 14, 2, col.main);
    px(ctx, facing > 0 ? fx + 7 : fx + 4, fy + 7, 2, 2, col.eye);
    px(ctx, fx + 1, fy + 1, 1, 1, col.accent);
    px(ctx, fx + 2, fy + 11, 8, 1, col.mainD);
  } else if (ci === 5) {
    // GAÏA : couronne de gemmes dorées
    px(ctx, fx - 1, fy, 14, 4, col.hair);
    px(ctx, fx - 1, fy, 14, 1, col.hairHi);
    px(ctx, fx + 1, fy + 1, 1, 1, col.accent);
    px(ctx, fx + 5, fy, 1, 2, col.accent);
    px(ctx, fx + 9, fy + 1, 1, 1, col.accent);
    px(ctx, fx, fy + 4, 12, 9, col.skin);
    px(ctx, fx, fy + 4, 12, 1, col.skinHi);
    px(ctx, fx - 1, fy + 3, 14, 2, col.main);
    px(ctx, facing > 0 ? fx + 6 : fx + 4, fy + 7, 2, 2, col.eye);
    px(ctx, fx + 2, fy + 11, 8, 1, col.mainD);
  } else if (ci === 6) {
    // PRISME : capuche d'arcane, visage dans l'ombre, œil luisant, gemme
    px(ctx, fx - 1, fy, 14, 4, col.hair);
    px(ctx, fx - 1, fy, 14, 1, col.hairHi);
    px(ctx, fx, fy + 4, 12, 9, col.skin);
    px(ctx, fx, fy + 4, 12, 1, col.skinHi);
    px(ctx, fx - 1, fy + 3, 14, 2, col.main);
    px(ctx, fx, fy + 6, 12, 4, '#241a3e');
    const ex = facing > 0 ? fx + 7 : fx + 4;
    px(ctx, ex, fy + 7, 1, 2, '#7cffea');
    px(ctx, fx + 5, fy + 1, 2, 2, col.accent);
    px(ctx, fx + 2, fy + 11, 8, 1, col.mainD);
  } else if (ci === 7) {
    // ÉCLIPSE : couronne d'éclipse, visage d'ombre, œil d'or
    px(ctx, fx - 1, fy, 14, 4, col.hair);
    px(ctx, fx - 1, fy, 14, 1, col.hairHi);
    px(ctx, fx + 1, fy + 1, 1, 2, col.accent);
    px(ctx, fx + 5, fy, 1, 3, col.accent);
    px(ctx, fx + 9, fy + 1, 1, 2, col.accent);
    px(ctx, fx, fy + 4, 12, 9, col.skin);
    px(ctx, fx, fy + 4, 12, 1, col.skinHi);
    px(ctx, fx - 1, fy + 3, 14, 2, col.main);
    px(ctx, fx, fy + 6, 12, 4, '#241a3e');
    px(ctx, facing > 0 ? fx + 7 : fx + 4, fy + 7, 1, 2, col.eye);
    px(ctx, fx + 2, fy + 11, 8, 1, col.mainD);
  } else if (ci === 8) {
    // KOJO : mèches d'argent hérissées, frange couvrant les yeux, col haut sombre, éclat violet
    px(ctx, fx - 1, fy, 14, 4, col.hair);
    px(ctx, fx - 1, fy, 14, 1, col.hairHi);
    px(ctx, fx + 1, fy - 2, 2, 2, col.hair);          // mèches hérissées
    px(ctx, fx + 5, fy - 3, 2, 3, col.hair);
    px(ctx, fx + 9, fy - 2, 2, 2, col.hairHi);
    px(ctx, fx, fy + 4, 12, 9, col.skin);
    px(ctx, fx, fy + 4, 12, 1, col.skinHi);
    px(ctx, fx - 1, fy + 3, 14, 2, col.main);         // col haut sombre
    px(ctx, fx, fy + 6, 12, 3, col.hair);             // frange d'argent sur les yeux
    px(ctx, fx, fy + 8, 12, 1, '#cfc9b8');            // ombre de frange (sépare du teint)
    px(ctx, facing > 0 ? fx + 6 : fx + 4, fy + 7, 2, 1, '#6a3fc9');   // éclat violet sous la frange
    px(ctx, fx + 2, fy + 11, 8, 1, col.mainD);
  } else {
    // NOVA : visage d'origine
    px(ctx, fx - 1, fy, 14, 4, col.hair);
    px(ctx, fx - 1, fy, 14, 1, col.hairHi);
    px(ctx, fx, fy + 4, 12, 9, col.skin);
    px(ctx, fx, fy + 4, 12, 1, col.skinHi);
    px(ctx, fx - 1, fy + 3, 14, 2, col.main);
    px(ctx, fx - 1, fy + 3, 14, 1, col.mainHi);
    const ex = facing > 0 ? fx + 7 : fx + 3;
    if (facing > 0) { px(ctx, ex, fy + 7, 1, 3, '#ffffff'); px(ctx, ex + 1, fy + 7, 1, 3, col.eye); }
    else { px(ctx, ex, fy + 7, 1, 3, col.eye); px(ctx, ex + 1, fy + 7, 1, 3, '#ffffff'); }
    px(ctx, fx + 2, fy + 11, 8, 1, col.mainD);
  }
}
/* cristal de vie */
function drawStock(ctx, cx, cy, alive, col) {
  px(ctx, cx - 1, cy - 1, 2, 1, '#1a1c2c');
  px(ctx, cx - 2, cy, 4, 1, '#1a1c2c');
  px(ctx, cx - 3, cy + 1, 6, 2, '#1a1c2c');
  px(ctx, cx - 2, cy + 3, 4, 1, '#1a1c2c');
  px(ctx, cx - 1, cy + 4, 2, 1, '#1a1c2c');
  if (alive) {
    px(ctx, cx - 1, cy, 2, 1, col.accent);
    px(ctx, cx - 2, cy + 1, 4, 2, col.accent);
    px(ctx, cx - 1, cy + 3, 2, 1, col.accent);
    px(ctx, cx - 1, cy, 1, 1, '#ffffff');
  } else {
    px(ctx, cx - 2, cy + 1, 4, 2, '#3a3f5c');
  }
}
function drawPlayerHUD(ctx, f, x, label, right, oy) {
  const y0 = (oy === undefined) ? 5 : oy;
  const col = fighterPalette(f.charIdx || 0, f.pid || 0);
  const tx = right ? x - 24 : x + 24;
  // plaque de fond pour la lisibilité
  ctx.globalAlpha = 0.3;
  px(ctx, right ? x - 118 + 6 : x - 6, y0, 116, 47, '#0c0a1c');
  ctx.globalAlpha = 1;
  drawMiniFace(ctx, right ? x - 18 : x - 2, y0, col, right ? -1 : 1, f.charIdx || 0);
  ctx.font = '7px "Press Start 2P", monospace';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = right ? 'right' : 'left';
  ctx.fillStyle = '#1a1c2c';
  ctx.fillText(label, tx + 1, y0 + 11);
  ctx.fillStyle = '#e8ecff';
  ctx.fillText(label, tx, y0 + 10);
  // dégâts : le pourcentage « pop » quand il monte
  const dmg = Math.round(f.damage);
  if (f._dmgShown === undefined) f._dmgShown = dmg;
  if (dmg !== f._dmgShown) { f._dmgPop = 7; f._dmgShown = dmg; }
  if (f._dmgPop > 0) f._dmgPop--;
  const pop = f._dmgPop > 0 ? 1 + f._dmgPop * 0.14 : 1;
  ctx.font = Math.round(12 * pop) + 'px "Press Start 2P", monospace';
  const dtxt = dmg + '%';
  const dy = y0 + 24 + Math.round((pop - 1) * 6);
  ctx.fillStyle = '#1a1c2c';
  ctx.fillText(dtxt, tx + 1, dy + 1);
  // maudit : la jauge clignote aux couleurs du skin du KOJO qui a jeté la malédiction
  ctx.fillStyle = f.curseT > 0
    ? ((typeof SKIN_DEFS !== 'undefined' && f.curseSk && SKIN_DEFS[f.curseSk]) ? SKIN_DEFS[f.curseSk].col : '#b06cff')
    : dmgColor(f.damage);
  ctx.fillText(dtxt, tx, dy);
  // vies : cristaux
  for (let i = 0; i < 3; i++) {
    const cx2 = right ? x - 34 - i * 11 : x + 34 + i * 11;
    drawStock(ctx, cx2, y0 + 30, i < f.stocks, col);
  }
  // jauge de garde avec encoches (clignote en rouge sous 30)
  const gw = 40;
  const gx = right ? tx - gw : tx;
  px(ctx, gx - 1, y0 + 42, gw + 2, 6, '#1a1c2c');
  const gc = f.guard > 60 ? '#8fd0ff' : (f.guard > 30 ? '#ffd76e' : (((Date.now() / 140) | 0) % 2 ? '#ff6b6b' : '#ff9d9d'));
  px(ctx, gx, y0 + 43, Math.round(gw * Math.max(0, f.guard) / 100), 4, gc);
  ctx.globalAlpha = 0.35;
  px(ctx, gx + 13, y0 + 43, 1, 4, '#0c0a1c');
  px(ctx, gx + 26, y0 + 43, 1, 4, '#0c0a1c');
  ctx.globalAlpha = 1;
}

/* ---------- Aperçu des personnages pour les cartes du lobby (DOM) ----------
   Dessine le personnage en grand (x3) sur un petit canvas 64x64, avec sa
   palette signature : NOVA bleu, TITAN or, PRISME violet. */
function drawCharPreview(cv, charIdx) {
  if (!cv) return;
  const c = cv.getContext && cv.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, cv.width, cv.height);
  c.save();
  c.translate(cv.width / 2 + 2, cv.height - 3);
  const ksc = (charIdx === 8 && KOJOSPR.ready) ? 66 / KOJOSPR.dh : 3;   // KOJO image : même gabarit d'aperçu que les autres
  c.scale(ksc, ksc);
  const PREV = [
    fighterPalette(0, 0),      // NOVA
    fighterPalette(1, 3),      // TITAN
    fighterPalette(2, 3),      // VORTEX (tempête — azur d'orage)
    fighterPalette(3, 0),      // VOLT
    fighterPalette(4, 1),      // ORION
    fighterPalette(5, 2),      // GAÏA
    { skin: '#e2d4ff', skinHi: '#f2e9ff', main: '#9b6cff', mainD: '#6a3fc9', mainHi: '#c9b0ff', accent: '#7cffea', accentHi: '#c9fff2', hair: '#6a3fc9', hairHi: '#c9b0ff', eye: '#7cffea' },   // PRISME (arcane violet)
    fighterPalette(7, 0),      // ÉCLIPSE
    fighterPalette(8, 1)       // KOJO
  ];
  const f = {
    x: 0, y: 0, facing: 1, state: 'idle', stateT: 4, invuln: 0, hurtFlash: 0,
    onGround: true, pid: 0, charIdx: charIdx || 0, chargeT: 0,
    ASU: 3, AAC: 4, ARC: 9, SSU: 3, SAC: 5, SRC: 14, CFR: 34,
    palOverride: PREV[charIdx] || PREV[0]
  };
  drawFighter(c, f, 8);
  c.restore();
}

/* ---------- Sons chiptune (Web Audio) ---------- */
const Sfx = {
  ctx: null,
  muted: false,
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(f0, f1, dur, type, vol) {
    if (this.muted || !this.ctx) return;
    try {
      const t0 = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch (e) { /* audio indisponible */ }
  },
  jump() { this.tone(260, 520, 0.12, 'square', 0.16); },
  swing(big) { this.tone(big ? 220 : 420, big ? 90 : 180, big ? 0.18 : 0.07, 'square', 0.2); },
  hit(big) {
    this.tone(big ? 150 : 320, big ? 45 : 110, big ? 0.22 : 0.09, 'square', 0.3);
    this.tone(big ? 900 : 1400, 200, 0.045, 'square', 0.12);   // clic d'impact qui claque
  },
  block() { this.tone(680, 500, 0.07, 'square', 0.22); },
  charge() { this.tone(180, 460, 0.5, 'sine', 0.14); },
  special() { this.tone(120, 60, 0.3, 'sawtooth', 0.35); },
  guardBreak() { this.tone(160, 50, 0.35, 'square', 0.35); },
  ko() { this.tone(90, 28, 0.5, 'sawtooth', 0.5); },
  select() { this.tone(520, 760, 0.08, 'square', 0.2); },
  duelStart() { this.tone(220, 880, 0.35, 'square', 0.22); },
  duelTick() { this.tone(1200, 1100, 0.03, 'square', 0.09); },
  /* touche du combo : la note monte avec l'enchaînement (de plus en plus aigu) */
  duelHit(perfect, combo) {
    const c = Math.min(combo || 0, 10);
    const base = perfect ? 880 * (1 + c * 0.05) : 640 * (1 + c * 0.04);
    this.tone(base, perfect ? 1500 + c * 40 : 900, 0.09, 'square', 0.24);
    if (perfect) this.tone(base * 1.5, base * 2.2, 0.12, 'square', 0.12);
  },
  duelMiss() { this.tone(150, 70, 0.18, 'sawtooth', 0.3); },
  duelWin() { this.tone(520, 1180, 0.28, 'square', 0.3); },
  duelLose() { this.tone(320, 90, 0.4, 'sawtooth', 0.32); },
  /* économie : pièce gagnée, carte verrouillée, invocation et fanfare divine */
  coin() { this.tone(880, 1320, 0.07, 'square', 0.18); this.tone(1320, 1760, 0.1, 'square', 0.1); },
  locked() { this.tone(140, 70, 0.14, 'square', 0.2); },
  gacha() { this.tone(220, 880, 0.35, 'sine', 0.2); this.tone(440, 1760, 0.45, 'square', 0.09); },
  legend() { this.tone(523, 784, 0.16, 'square', 0.24); this.tone(659, 988, 0.16, 'square', 0.2); this.tone(784, 1568, 0.3, 'square', 0.26); },
  wave() { this.tone(760, 220, 0.12, 'square', 0.16); this.tone(1520, 440, 0.06, 'square', 0.07); },
  laser() { this.tone(90, 30, 0.5, 'sawtooth', 0.4); this.tone(1500, 180, 0.3, 'square', 0.2); this.tone(420, 90, 0.4, 'sawtooth', 0.22); },
  /* orbes de KOJO : l'orbe rouge part avec un coup sourd, l'orbe maudit monte
     en sifflant, et la malédiction qui prend claque avant de pourrir le son */
  orbFire() { this.tone(300, 90, 0.16, 'square', 0.22); this.tone(620, 180, 0.08, 'square', 0.1); },
  curseFire() { this.tone(980, 220, 0.35, 'sawtooth', 0.2); this.tone(1960, 660, 0.22, 'sine', 0.1); },
  curseOn() { this.tone(520, 1040, 0.12, 'square', 0.26); this.tone(1040, 130, 0.45, 'sawtooth', 0.3); },
  /* Boum 8-bit de secours (utilisé seulement si eplosion8bit.mp3 n'est pas chargé) :
     bruit blanc crénelé façon bitcrush (~7 kHz, caractère NES) + coup de caisse basse carré. */
  explosion() {
    if (this.muted || !this.ctx) return;
    try {
      const t0 = this.ctx.currentTime, dur = 0.45;
      const n = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      const hold = Math.max(1, Math.floor(this.ctx.sampleRate / 7000));
      let v = 0;
      for (let i = 0; i < n; i++) {
        if (i % hold === 0) v = Math.random() * 2 - 1;   // échantillonnage réduit : crunch 8-bit
        d[i] = v * Math.exp(-5 * i / n);                 // décroissance rapide façon explosion
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.5, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(g);
      g.connect(this.ctx.destination);
      src.start(t0);
      this.tone(150, 38, 0.35, 'square', 0.4);
    } catch (e) { /* audio indisponible */ }
  }
};

/* KOJO : préchargement du sprite image (sans effet hors navigateur) */
initKojoSprite();
