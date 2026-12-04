'use strict';
/* Parallel Worlds — comptes, inventaire, pièces et GACHA
   GitHub Pages n'offre pas de serveur : les comptes sont sauvegardés dans le
   navigateur (localStorage, clé pw_accounts_v1) et la session courante dans
   pw_session_v1. Le code à 4 chiffres n'est jamais stocké en clair (empreinte
   FNV-1a) ; c'est un compte local à l'appareil, comme une sauvegarde de jeu.

   Économie :
   - chaque KO réalisé par le joueur local rapporte 1 pièce ;
   - 10 pièces = 1 invocation (gacha) ;
   - tirage pondéré : plus le personnage est fort, plus son taux est bas ;
   - doublon = 8 pièces rendues en compensation ;
   - doublon LÉGENDAIRE ou DIVIN = en plus, le SKIN EXCLUSIF du personnage
     (variante stylée avec une aura visuelle unique — flamme, vide, tempête...).

   MODE ADMIN : bouton ADMIN du menu principal. Le code administrateur (4 chiffres,
   connu du développeur) débloque le compte UNE SEULE FOIS ; ensuite la personne peut
   activer ou désactiver le mode à volonté. Mode actif = les 9 personnages du jeu
   (NOVA + les 8 gacha) sont tous jouables, sans toucher à l'économie (pièces, gacha). */

const PWA = (function () {
  const KEY_ACC = 'pw_accounts_v1';
  const KEY_SES = 'pw_session_v1';
  const GACHA_COST = 10;
  const DUP_REFUND = 8;

  /* Code administrateur : débloque le mode admin (tous les personnages).
   * Comparé en clair côté client uniquement au moment de la saisie — jamais stocké. */
  const ADMIN_CODE = '5485';

  /* Pool gacha : taux en % (total = 100 pile). Force croissante du bas vers le haut.
     KOJO le dieu déchu est la carte la plus rare du jeu (2 %, divin comme ÉCLIPSE). */
  const POOL = [
    { id: 'titan',   name: 'TITAN',   rarity: 'COMMUN',      rate: 27, col: '#c9a24d' },
    { id: 'prisme',  name: 'PRISME',  rarity: 'COMMUN',      rate: 23, col: '#b06cff' },
    { id: 'volt',    name: 'VOLT',    rarity: 'RARE',        rate: 17, col: '#ffe14d' },
    { id: 'orion',   name: 'ORION',   rarity: 'ÉPIQUE',      rate: 13, col: '#7cff6e' },
    { id: 'gaia',    name: 'GAÏA',    rarity: 'MYTHIQUE',    rate: 9,  col: '#52d273' },
    { id: 'vortex',  name: 'VORTEX',  rarity: 'LÉGENDAIRE', rate: 6,  col: '#3ec5ff' },
    { id: 'eclipse', name: 'ÉCLIPSE', rarity: 'DIVIN',      rate: 3,  col: '#ff6ea8' },
    { id: 'kojo',    name: 'KOJO',    rarity: 'DIVIN',      rate: 2,  col: '#ff9d3c' }
  ];

  /* Skins exclusifs : débloqués UNIQUEMENT en doublon d'un LÉGENDAIRE ou d'un DIVIN.
     Chaque skin a une aura visuelle unique (aucune ne se ressemble) et un nom propre. */
  const SKIN_RARITY = ['LÉGENDAIRE', 'DIVIN'];
  const SKINS = {
    vortex:  { name: 'VORTEX PRIMORDIAL', col: '#3effb0', fx: 'spirales d\'émeraude et rafales orbitales' },
    eclipse: { name: 'ÉCLIPSE TOTALE',    col: '#ff4a3c', fx: 'couronne carmin et braises sombres' },
    kojo:    { name: 'KOJO INFINI',       col: '#b06cff', fx: 'sphère du vide, orbes en ∞ et crépitement violet' }
  };

  let accounts = {};
  let current = null;   // pseudo connecté, ou null

  /* stockage sûr : localStorage indisponible (navigation privée, tests) → mémoire */
  let memAcc = null, memSes = null;
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return k === KEY_ACC ? memAcc : memSes; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { if (k === KEY_ACC) memAcc = v; else memSes = v; } }

  /* empreinte FNV-1a 32 bits : hygiène de stockage (pas de code en clair) */
  function hashPin(pin) {
    let h = 0x811c9dc5;
    const s = 'pw:' + String(pin);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16);
  }

  function load() {
    try { accounts = JSON.parse(lsGet(KEY_ACC) || '{}') || {}; } catch (e) { accounts = {}; }
    for (const k of Object.keys(accounts)) {
      const a = accounts[k];
      if (!a || typeof a !== 'object' || typeof a.pin !== 'string') { delete accounts[k]; continue; }
      if (typeof a.coins !== 'number' || !(a.coins >= 0)) a.coins = 0;
      if (!Array.isArray(a.chars)) a.chars = ['nova'];
      if (a.chars.indexOf('nova') === -1) a.chars.unshift('nova');
      if (!a.stats || typeof a.stats !== 'object') a.stats = { kills: 0, pulls: 0, wins: 0 };
      if (!a.admin || typeof a.admin !== 'object') a.admin = { unlocked: false, on: false };
      a.admin.unlocked = !!a.admin.unlocked;
      a.admin.on = !!a.admin.unlocked && !!a.admin.on;
      /* skins exclusifs (doublons légendaires/divins) — migration des vieux comptes */
      if (!a.skins || typeof a.skins !== 'object') a.skins = {};
      if (!a.skinEq || typeof a.skinEq !== 'object') a.skinEq = {};
    }
    current = lsGet(KEY_SES) || null;
    if (current && !accounts[current]) { current = null; lsSet(KEY_SES, ''); }
  }
  function save() { lsSet(KEY_ACC, JSON.stringify(accounts)); }
  function setSession(p) { current = p; lsSet(KEY_SES, p || ''); }

  function validPseudo(p) { return typeof p === 'string' && /^[A-Za-z0-9_-]{3,12}$/.test(p); }
  function validPin(p) { return typeof p === 'string' && /^[0-9]{4}$/.test(p); }
  function me() { return current ? accounts[current] : null; }

  return {
    load: load,
    GACHA_COST: GACHA_COST,
    DUP_REFUND: DUP_REFUND,
    validPseudo: validPseudo,
    validPin: validPin,
    session() { return current; },
    me: me,

    register(pseudo, pin) {
      load();
      if (!validPseudo(pseudo)) return { err: 'PSEUDO : 3 À 12 LETTRES/CHIFFRES ( - _ OK )' };
      if (!validPin(pin)) return { err: 'LE CODE DOIT ÊTRE EXACTEMENT 4 CHIFFRES' };
      if (accounts[pseudo]) return { err: 'CE PSEUDO EXISTE DÉJÀ — CONNECTE-TOI !' };
      accounts[pseudo] = {
        pin: hashPin(pin), coins: 0, chars: ['nova'],
        stats: { kills: 0, pulls: 0, wins: 0 }, admin: { unlocked: false, on: false },
        skins: {}, skinEq: {},
        created: Date.now()
      };
      save();
      setSession(pseudo);
      return { ok: true };
    },

    login(pseudo, pin) {
      load();
      if (!validPseudo(pseudo)) return { err: 'PSEUDO INVALIDE' };
      if (!validPin(pin)) return { err: 'LE CODE DOIT ÊTRE EXACTEMENT 4 CHIFFRES' };
      const a = accounts[pseudo];
      if (!a) return { err: 'COMPTE INTROUVABLE — CRÉE-LE !' };
      if (a.pin !== hashPin(pin)) return { err: 'CODE À 4 CHIFFRES INCORRECT' };
      setSession(pseudo);
      return { ok: true };
    },

    logout() { setSession(null); },

    coins() { const a = me(); return a ? a.coins : 0; },

    addCoins(n) {
      const a = me();
      if (!a) return 0;
      a.coins = Math.max(0, a.coins + (n | 0));
      save();
      return a.coins;
    },

    owned() {
      const a = me();
      if (!a) return ['nova'];
      /* mode admin actif : les 9 personnages du jeu sont jouables (NOVA + pool gacha) */
      if (a.admin.on) {
        const ids = ['nova'];
        for (const c of POOL) if (c.id !== 'nova') ids.push(c.id);
        return ids;
      }
      return a.chars.slice();
    },
    has(id) {
      const a = me();
      if (!a) return false;
      if (a.admin.on) return true;
      return a.chars.indexOf(id) !== -1;
    },
    /* possession RÉELLE (ignoré le mode admin) : pour l'étiquette « ADMIN » de l'inventaire */
    hasReal(id) { const a = me(); return !!a && a.chars.indexOf(id) !== -1; },

    /* ---------- mode admin ---------- */
    admin() {
      const a = me();
      if (!a) return { unlocked: false, on: false };
      return { unlocked: !!a.admin.unlocked, on: !!a.admin.unlocked && !!a.admin.on };
    },

    /* première saisie du code : débloque le compte et active le mode tout de suite.
     * Une fois débloqué, plus jamais besoin de retaper le code (activer/désactiver librement). */
    adminUnlock(code) {
      const a = me();
      if (!a) return { err: 'CONNECTE-TOI POUR UTILISER LE MODE ADMIN !' };
      if (String(code).trim() !== ADMIN_CODE) return { err: 'CODE ADMIN INCORRECT' };
      a.admin.unlocked = true;
      a.admin.on = true;
      save();
      return { ok: true };
    },

    /* activer / désactiver (réservé aux comptes déjà débloqués) */
    adminSet(on) {
      const a = me();
      if (!a || !a.admin.unlocked) return { err: 'CODE ADMIN REQUIS D\'ABORD' };
      a.admin.on = !!on;
      save();
      return { ok: true, on: a.admin.on };
    },

    /* index CHAR_DEFS des personnages possédés (pour le choix solo / IA) */
    ownedIdx() {
      const ids = this.owned();
      const out = [];
      if (typeof CHAR_DEFS !== 'undefined') {
        for (let i = 0; i < CHAR_DEFS.length; i++) {
          if (ids.indexOf(CHAR_DEFS[i].id) !== -1) out.push(i);
        }
      }
      return out.length ? out : [0];
    },

    stats() { const a = me(); return a ? a.stats : { kills: 0, pulls: 0, wins: 0 }; },
    recordWin() { const a = me(); if (a) { a.stats.wins++; save(); } },
    recordKill() { const a = me(); if (a) { a.stats.kills++; save(); } },

    /* une invocation : débit, tirage pondéré, doublon remboursé,
       et SKIN EXCLUSIF débloqué si le doublon est un LÉGENDAIRE ou un DIVIN */
    pull() {
      const a = me();
      if (!a) return { err: 'CONNECTE-TOI POUR INVOQUER !' };
      if (a.coins < GACHA_COST) return { err: 'PAS ASSEZ DE PIÈCES (' + a.coins + '/' + GACHA_COST + ')' };
      a.coins -= GACHA_COST;
      const r = Math.random() * 100;
      let acc = 0, picked = POOL[POOL.length - 1];
      for (const c of POOL) { acc += c.rate; if (r < acc) { picked = c; break; } }
      let res;
      if (a.chars.indexOf(picked.id) !== -1) {
        a.coins += DUP_REFUND;
        res = { dup: true, id: picked.id, name: picked.name, rarity: picked.rarity, col: picked.col, refund: DUP_REFUND };
        /* doublon légendaire/divin : déblocage du skin exclusif (une seule fois par perso) */
        if (SKIN_RARITY.indexOf(picked.rarity) !== -1 && SKINS[picked.id]) {
          res.skin = true;
          if (!a.skins[picked.id]) {
            a.skins[picked.id] = true;
            a.skinEq[picked.id] = true;      // équipé automatiquement au déblocage
            res.skinNew = true;
            res.skinName = SKINS[picked.id].name;
            res.skinCol = SKINS[picked.id].col;
          }
        }
      } else {
        a.chars.push(picked.id);
        res = { dup: false, id: picked.id, name: picked.name, rarity: picked.rarity, col: picked.col };
      }
      a.stats.pulls++;
      save();
      return res;
    },

    /* ---------- skins exclusifs ---------- */
    hasSkin(id) { const a = me(); return !!a && !!a.skins && !!a.skins[id]; },
    skinOn(id) { const a = me(); return !!a && !!a.skins && !!a.skins[id] && !!a.skinEq[id]; },
    skinInfo(id) { return SKINS[id] ? { name: SKINS[id].name, col: SKINS[id].col, fx: SKINS[id].fx } : null; },
    skinRarities() { return SKIN_RARITY.slice(); },
    /* activer / désactiver un skin débloqué (les skins restent liés aux doublons,
       même en mode admin : l'admin donne les personnages, pas les skins) */
    setSkin(id, on) {
      const a = me();
      if (!a || !a.skins || !a.skins[id]) return { err: 'SKIN NON DÉBLOQUÉ' };
      a.skinEq[id] = !!on;
      save();
      return { ok: true, on: a.skinEq[id] };
    },

    pool() { return POOL.slice(); },
    cost() { return GACHA_COST; }
  };
})();
