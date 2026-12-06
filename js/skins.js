'use strict';
/* Parallel Worlds — SKINS : trois familles pour CHAQUE personnage.
   - MALÉFIQUE : cornes, ailes de démon, flammes — palette de braise sombre ;
   - CÉLESTE   : auréole, ailes d'ange, lumière — palette d'azur et de blanc ;
   - NOËL      : sapin de Noël vivant — étoile dorée, guirlandes qui
                 clignotent, ampoules sur le torse et neige qui tombe.
   Les skins changent AUSSI les effets d'attaque :
   - ondes et lasers prennent la palette du skin (art.js drawEffect est
     enveloppé ici) ;
   - les orbes de KOJO deviennent un CADEAU explosif en version NOËL,
     un orbe de lumière divine en version CÉLESTE, une bombe de braise
     en version MALÉFIQUE ; l'orbe maudit devient une boule de NOËL
     rayée, un orbe de givre ou une sphère de sang ;
   - gerbes d'impact, débris d'explosion et traînées suivent le skin.
   DÉBLOCAGE (logique dans js/account.js) :
   - chaque DOUBLON gacha a 5 % de chance d'offrir un des skins du
     personnage tiré (à la place de la compensation de 8 pièces) ;
   - NOVA, hors gacha, gagne les siens par exploits : 15 / 30 / 60 KO. */

/* Familles de skins — source unique pour le rendu (ici), l'économie
   (account.js) et l'interface (main.js). */
const SKIN_IDS = ['demon', 'ange', 'noel'];
const SKIN_CHANCE = 5;                        // % de chance de skin sur un doublon
const NOVA_SKIN_KO = { ange: 15, demon: 30, noel: 60 };   // exploits de KO pour NOVA

const SKIN_DEFS = {
  demon: {
    label: 'MALÉFIQUE', col: '#ff5b4a',
    pal: {
      skin: '#e8b0a0', skinHi: '#ffd0c0',
      main: '#a82638', mainD: '#6e1523', mainHi: '#e0455a',
      accent: '#ff6a3c', accentHi: '#ffb03c',
      hair: '#26101a', hairHi: '#8f2436', eye: '#ff5b4a'
    },
    fx: 'cornes, ailes de démon et flammes infernales'
  },
  ange: {
    label: 'CÉLESTE', col: '#8fd0ff',
    pal: {
      skin: '#fff2df', skinHi: '#ffffff',
      main: '#dcecff', mainD: '#7fa8d9', mainHi: '#ffffff',
      accent: '#ffd76e', accentHi: '#ffffff',
      hair: '#f2e2b0', hairHi: '#fffbe8', eye: '#3ec5ff'
    },
    fx: 'auréole, ailes d\'ange et lumière divine'
  },
  noel: {
    label: 'NOËL', col: '#7cff6e',
    pal: {
      skin: '#ffe3c4', skinHi: '#fff7e8',
      main: '#2f8f57', mainD: '#1d5c38', mainHi: '#63d98a',
      accent: '#ff5b5b', accentHi: '#ffd76e',
      hair: '#4a2c1a', hairHi: '#8f5c34', eye: '#ffd76e'
    },
    fx: 'sapin de Noël : étoile, guirlandes et neige'
  }
};

/* Couleurs des effets d'attaque par skin (impact, explosion, débris) */
const SKIN_FX = {
  demon: {
    burst: '#ff5b4a', debris: ['#ff5b4a', '#ffb03c', '#6e1523', '#ffd76e'],
    spark: ['#ffb03c', '#ff5b4a'], curse: ['#8f1a2a', '#ff5b4a', '#ffcf7c', '#4a0c14']
  },
  ange: {
    burst: '#8fd0ff', debris: ['#ffffff', '#8fd0ff', '#dcecff', '#ffd76e'],
    spark: ['#ffffff', '#8fd0ff'], curse: ['#8fd0ff', '#ffffff', '#dcecff', '#ffd76e']
  },
  noel: {
    burst: '#7cff6e', debris: ['#ff5b5b', '#7cff6e', '#ffd76e', '#ffffff'],
    spark: ['#ffffff', '#7cff6e'], curse: ['#ff5b5b', '#ffffff', '#ffd76e', '#7cff6e']
  }
};

/* ---------- palettes d'effets (traînées, slash, motes de charge) ---------- */
function fxAccent(f) {
  const sk = f && f.skin;
  if (sk && SKIN_DEFS[sk]) return SKIN_DEFS[sk].pal.accent;
  return fighterPalette((f ? f.charIdx : 0) || 0, (f ? f.pid : 0) || 0).accent;
}
function fxPalette(f) {
  const sk = f && f.skin;
  if (sk && SKIN_DEFS[sk]) return SKIN_DEFS[sk].pal;
  return fighterPalette((f ? f.charIdx : 0) || 0, (f ? f.pid : 0) || 0);
}
function shotPal(s) {
  if (s && s.sk && SKIN_DEFS[s.sk]) return SKIN_DEFS[s.sk].pal;
  return fighterPalette((s ? s.charIdx : 0) || 0, (s ? s.slot : 0) || 0);
}

/* ---------- décorations : couche ARRIÈRE (sous le corps) ----------
   Origine aux pieds du combattant, +x vers l'avant (comme drawFighter). */
function drawSkinBack(ctx, f, t, sk, ci) {
  const kojo = ci === 8;
  const wy = kojo ? -21 : -16;   // ancrage vertical des ailes
  if (sk === 'demon') {
    // ailes de démon battantes (membrane sombre, liseré de braise)
    const fl = Math.round(Math.sin(t / 4) * 1.5);
    px(ctx, -15, wy - 4 + fl, 2, 2, '#6e1523');
    px(ctx, -14, wy - 2 + fl, 3, 2, '#5c1424');
    px(ctx, -12, wy + (fl >> 1), 3, 2, '#8f2436');
    px(ctx, -10, wy + 2, 3, 2, '#8f2436');
    px(ctx, -11, wy + 4, 2, 1, '#ff6a3c');
    // flammèches qui s'élèvent dans le sillage
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.5 + i * 29) % 18;
      ctx.globalAlpha = Math.max(0, 0.75 - ph / 20);
      px(ctx, -12 + ((i * 17) % 7), wy - 6 - ph, 1, 2, i % 2 ? '#ff6a3c' : '#ffb03c');
    }
    ctx.globalAlpha = 1;
  } else if (sk === 'ange') {
    // ailes d'ange : trois rangées de plumes qui ondulent doucement
    const fl = Math.round(Math.sin(t / 6) * 1.2);
    px(ctx, -18, wy - 6 + fl, 3, 2, '#ffffff');
    px(ctx, -17, wy - 3 + fl, 6, 3, '#ffffff');
    px(ctx, -18, wy + (fl >> 1), 7, 3, '#eaf6ff');
    px(ctx, -17, wy + 3, 6, 2, '#dcecff');
    if (Math.floor(t / 14) % 3 === 0) px(ctx, -14, wy - 7, 1, 1, '#ffffff');
  } else if (sk === 'noel') {
    // guirlande suspendue derrière, ampoules qui défilent
    px(ctx, -14, wy - 2 + Math.round(Math.sin(t / 8) * 1.2), 8, 1, '#1d5c38');
    const cols = ['#ff5b5b', '#ffd76e', '#7cffea'];
    for (let i = 0; i < 4; i++) {
      const on = ((Math.floor(t / 7) + i) % 3) !== 0;
      ctx.globalAlpha = on ? 1 : 0.28;
      px(ctx, -14 + i * 2, wy - 1 + Math.round(Math.sin(t / 8 + i) * 1.5), 1, 1, cols[i % 3]);
    }
    ctx.globalAlpha = 1;
  }
}

/* ---------- décorations : couche AVANT (sur le corps) ---------- */
function drawSkinFront(ctx, f, t, sk, ci) {
  const kojo = ci === 8;
  const top = kojo ? -28 : -20;   // sommet de la tête
  const ty = kojo ? -20 : -15;    // ligne du torse (ampoules de NOËL)
  if (sk === 'demon') {
    // cornes noires à pointes de braise
    px(ctx, -5, top - 1, 2, 3, '#3a0c14');
    px(ctx, -6, top - 3, 2, 2, '#3a0c14');
    px(ctx, -7, top - 4, 1, 1, '#8f2436');
    px(ctx, 3, top - 1, 2, 3, '#3a0c14');
    px(ctx, 4, top - 3, 2, 2, '#3a0c14');
    px(ctx, 6, top - 4, 1, 1, '#8f2436');
    // braise dans les yeux + flammèches au ras du sol
    if (Math.floor(t / 9) % 2 === 0) { px(ctx, -3, -13, 1, 1, '#ffb03c'); px(ctx, 2, -13, 1, 1, '#ffb03c'); }
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.6 + i * 23) % 16;
      ctx.globalAlpha = Math.max(0, 0.7 - ph / 18);
      px(ctx, -5 + ((i * 13) % 11), -3 - ph, 1, 2, i % 2 ? '#ff6a3c' : '#ffd76e');
    }
    ctx.globalAlpha = 1;
  } else if (sk === 'ange') {
    // auréole dorée qui oscille au-dessus de la tête
    const bob = Math.round(Math.sin(t / 12) * 1.2);
    px(ctx, -3, top - 3 + bob, 6, 1, '#ffd76e');
    px(ctx, -4, top - 4 + bob, 1, 1, '#ffd76e');
    px(ctx, 3, top - 4 + bob, 1, 1, '#ffd76e');
    px(ctx, -4, top - 2 + bob, 1, 1, '#fff3b0');
    // étincelles bienveillantes qui tournent
    const a1 = t / 11;
    px(ctx, Math.cos(a1) * 9 - 1, -12 + Math.sin(a1) * 6, 1, 1, '#ffffff');
    px(ctx, -Math.cos(a1) * 9 - 1, -14 - Math.sin(a1) * 6, 1, 1, '#fff3b0');
  } else if (sk === 'noel') {
    // étoile dorée au sommet (qui scintille)
    const tw = Math.floor(t / 5) % 2;
    px(ctx, -1, top - 2, 3, 1, '#ffd76e');
    px(ctx, 0, top - 3, 1, 3, tw ? '#fff3b0' : '#ffd76e');
    px(ctx, -2, top - 1, 5, 1, '#fff3b0');
    // ampoules clignotantes sur le torse
    const cols = ['#ff5b5b', '#ffd76e', '#7cffea'];
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = ((Math.floor(t / 6) + i) % 3) === 0 ? 1 : 0.3;
      px(ctx, -3 + i * 3, ty, 1, 1, cols[(i + Math.floor(t / 20)) % 3]);
    }
    ctx.globalAlpha = 1;
    // flocons qui tombent autour du sapin
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.4 + i * 31) % 22;
      ctx.globalAlpha = Math.max(0, 0.8 - ph / 26);
      px(ctx, -8 + ((i * 19) % 16), -3 - ph, 1, 1, '#eaf6ff');
    }
    ctx.globalAlpha = 1;
  }
}

/* ---------- enveloppe de drawFighter : ailes SOUS le corps, palette du
   skin, cornes/auréole/étoile PAR-DESSUS ---------- */
(function () {
  const base = drawFighter;
  drawFighter = function (ctx, f, t) {
    if (!f || !f.skin || !SKIN_DEFS[f.skin] || f.state === 'ko') { base(ctx, f, t); return; }
    const sk = f.skin;
    const ci = f.charIdx || 0;
    const show = !(f.hurtFlash > 0) && !(f.invuln > 0 && Math.floor(t / 5) % 2 === 0);
    if (show) {
      ctx.save();
      ctx.translate(Math.round(f.rx !== undefined ? f.rx : f.x), Math.round(f.ry !== undefined ? f.ry : f.y));
      ctx.scale(f.facing, 1);
      drawSkinBack(ctx, f, t, sk, ci);
      ctx.restore();
    }
    const oldPal = f.palOverride;
    f.palOverride = SKIN_DEFS[sk].pal;   // tout le corps prend la palette du skin
    base(ctx, f, t);
    f.palOverride = oldPal;
    if (show) {
      ctx.save();
      ctx.translate(Math.round(f.rx !== undefined ? f.rx : f.x), Math.round(f.ry !== undefined ? f.ry : f.y));
      ctx.scale(f.facing, 1);
      drawSkinFront(ctx, f, t, sk, ci);
      ctx.restore();
    }
  };
})();

/* ---------- enveloppe de drawEffect : ondes, lasers et orbes skinnés ----------
   Les effets sans skin passent dans la version d'origine (art.js/kojo.js). */
(function () {
  const base = drawEffect;
  drawEffect = function (ctx, e) {
    const p = e.t / e.life;
    const X = (e.rx !== undefined) ? e.rx : e.x;
    const Y = (e.ry !== undefined) ? e.ry : e.y;
    const sk = e.sk && SKIN_DEFS[e.sk] ? e.sk : '';

    /* onde arcanique : même tracé que la version de base, palette du skin */
    if (e.kind === 'wave' && sk) {
      const d = e.dir || 1;
      const m = SKIN_DEFS[sk].pal;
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
      return;
    }

    /* laser plein écran : lueur et faisceau dans la couleur du skin */
    if (e.kind === 'laser' && sk) {
      const hot = e.t <= (e.hot || 6);
      const m = SKIN_DEFS[sk].pal;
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
      const mz = hot ? 7 : Math.max(1, 7 * (1 - p));
      ctx.globalAlpha = hot ? 0.9 : (1 - p);
      px(ctx, e.x0 - mz / 2 - 1, e.y - mz / 2 - 1, mz + 2, mz + 2, m.main);
      ctx.globalAlpha = 1;
      px(ctx, e.x0 - mz / 2, e.y - mz / 2, mz, mz, '#ffffff');
      const ex = e.dir > 0 ? VIEW_W - 2 : 2;
      ctx.globalAlpha = hot ? 0.95 : (1 - p);
      px(ctx, ex - 2, e.y - coreH - 3 + jit, 5, coreH * 2 + 6, '#ffffff');
      ctx.globalAlpha = hot ? 0.6 : 0.5 * (1 - p);
      px(ctx, ex - 4, e.y - coreH - 5 + jit, 9, coreH * 2 + 10, m.main);
      ctx.globalAlpha = 1;
      return;
    }

    /* orbe de KOJO : une bombe différente par skin */
    if (e.kind === 'orb' && sk) {
      const d = e.dir || 1;
      const flick = Math.floor((e.life || 0) / 2) % 2 === 0;
      if (sk === 'noel') {
        // CADEAU DE NOËL : paquet de pin, ruban doré, noeud rouge, étiquette
        ctx.globalAlpha = 0.7;
        px(ctx, X - d * 5, Y - 2, 3, 4, '#1d5c38');
        ctx.globalAlpha = 0.42;
        px(ctx, X - d * 8, Y - 1, 3, 2, '#143c26');
        ctx.globalAlpha = 1;
        px(ctx, X - 4, Y - 6, 8, 11, '#1d5c38');
        px(ctx, X - 3, Y - 5, 6, 9, '#2f8f57');
        px(ctx, X - 1, Y - 6, 2, 11, '#ffd76e');
        px(ctx, X - 3, Y - 3, 6, 2, '#ffd76e');
        px(ctx, X - 1, Y - 8, 3, 2, '#ff5b5b');
        px(ctx, X + 0, Y - 7, 1, 1, '#ffd76e');
        if (flick) { px(ctx, X - 2, Y - 4, 1, 1, '#fff3b0'); px(ctx, X + 1, Y - 2, 1, 1, '#fff3b0'); }
      } else if (sk === 'ange') {
        // ORBE DE LUMIÈRE : sphère dorée éclatante, croix de rayons
        ctx.globalAlpha = 0.7;
        px(ctx, X - d * 5, Y - 2, 3, 4, '#7fa8d9');
        ctx.globalAlpha = 0.42;
        px(ctx, X - d * 8, Y - 1, 3, 2, '#5a86c9');
        ctx.globalAlpha = 1;
        px(ctx, X - 3, Y - 4, 7, 9, '#c9a24d');
        px(ctx, X - 2, Y - 3, 5, 7, flick ? '#ffd76e' : '#f0c04d');
        px(ctx, X - 1, Y - 2, 3, 5, '#fff3b0');
        px(ctx, X - 1, Y - 1, 2, 2, '#ffffff');
        if (flick) { px(ctx, X - 5, Y - 6, 1, 3, '#ffffff'); px(ctx, X + 4, Y - 1, 1, 3, '#ffffff'); }
      } else {
        // BOMBE DE BRAISE : sphère de sang sombre, cœur orange
        ctx.globalAlpha = 0.7;
        px(ctx, X - d * 5, Y - 2, 3, 4, '#6e1523');
        ctx.globalAlpha = 0.42;
        px(ctx, X - d * 8, Y - 1, 3, 2, '#4a0c14');
        ctx.globalAlpha = 1;
        px(ctx, X - 3, Y - 4, 7, 9, '#4a0c14');
        px(ctx, X - 2, Y - 3, 5, 7, flick ? '#8f1a2a' : '#7a1622');
        px(ctx, X - 1, Y - 2, 3, 5, flick ? '#ff5b4a' : '#e0453a');
        px(ctx, X - 1, Y - 1, 2, 2, '#ffd76e');
        if (flick) px(ctx, X + 2, Y - 5, 1, 2, '#ffb03c');
      }
      return;
    }

    /* orbe maudit de KOJO : givre, sang ou boule de NOËL rayée */
    if (e.kind === 'curse' && sk) {
      const d = e.dir || 1;
      const pu = Math.floor((e.life || 0) / 3) % 2;
      const a = (e.life || 0) / 2.5;
      if (sk === 'noel') {
        // BOULE DE NOËL : rayures rouge et blanc, bague dorée, éclat
        ctx.globalAlpha = 0.5 + 0.2 * pu;
        px(ctx, X - d * 5, Y - 2, 3, 4, '#8f1626');
        ctx.globalAlpha = 1;
        px(ctx, X - 3, Y - 4, 7, 9, '#c92a2a');
        for (let row = 0; row < 7; row++) {
          if (row % 2 === 0) px(ctx, X - 2, Y - 3 + row, 5, 1, '#ffffff');
        }
        px(ctx, X - 1, Y - 5, 2, 1, '#ffd76e');
        px(ctx, X + 0, Y - 6, 1, 1, '#ffd76e');
        px(ctx, X - 1, Y - 2, 1, 1, '#ffffff');
      } else if (sk === 'ange') {
        // GIVRE DIVIN : sphère de glace, coeur blanc, halo de givre
        ctx.globalAlpha = 0.5 + 0.2 * pu;
        px(ctx, X - d * 5, Y - 2, 3, 4, '#5a86c9');
        ctx.globalAlpha = 1;
        px(ctx, X - 3, Y - 4, 7, 9, '#5a86c9');
        px(ctx, X - 2, Y - 3, 5, 7, pu ? '#8fd0ff' : '#7ab8f0');
        px(ctx, X - 1, Y - 2, 3, 5, '#dcecff');
        px(ctx, X - 1, Y - 1, 2, 2, '#ffffff');
        px(ctx, X - 1 + Math.cos(a) * 5, Y - 1 + Math.sin(a) * 5, 1, 1, '#ffffff');
        px(ctx, X - 1 - Math.cos(a) * 5, Y - 1 - Math.sin(a) * 5, 1, 1, '#dcecff');
      } else {
        // SPHÈRE DE SANG : pourpre noir, veines qui battent
        ctx.globalAlpha = 0.5 + 0.2 * pu;
        px(ctx, X - d * 5, Y - 2, 3, 4, '#4a0c14');
        ctx.globalAlpha = 1;
        px(ctx, X - 3, Y - 4, 7, 9, '#2a060e');
        px(ctx, X - 2, Y - 3, 5, 7, pu ? '#a82638' : '#8f1a2a');
        px(ctx, X - 1, Y - 2, 3, 5, '#ff5b4a');
        px(ctx, X - 1, Y - 1, 2, 2, '#ffcf7c');
        px(ctx, X - 1 + Math.cos(a) * 5, Y - 1 + Math.sin(a) * 5, 1, 1, '#ff5b4a');
        px(ctx, X - 1 - Math.cos(a) * 5, Y - 1 - Math.sin(a) * 5, 1, 1, '#8f2436');
      }
      return;
    }

    base(ctx, e);
  };
})();
