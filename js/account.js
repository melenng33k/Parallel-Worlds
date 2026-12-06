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
   - doublon = 8 pièces rendues en compensation... OU SKIN : chaque doublon a
     5 % de chance d'offrir un des skins du personnage (MALÉFIQUE / CÉLESTE /
     NOËL — js/skins.js) au lieu de la compensation ;
   - NOVA, hors gacha, gagne ses skins par exploits : 15 / 30 / 60 KO.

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

  /* Pool gacha : taux en % (total = 100 pile). Force STRICTEMENT croissante
     du bas vers le haut : PLUS UN PERSO EST RARE, PLUS IL EST FORT.
     VORTEX et PRISME ont échangé leurs places — VORTEX est le caster COMMUN
     fragile (23 %), PRISME le LÉGENDAIRE blindé (6 %). KOJO le dieu déchu
     reste la carte la plus rare du jeu (2 %, divin comme ÉCLIPSE). */
  const POOL = [
    { id: 'titan',   name: 'TITAN',   rarity: 'COMMUN',      rate: 27, col: '#c9a24d' },
    { id: 'vortex',  name: 'VORTEX',  rarity: 'COMMUN',      rate: 23, col: '#3ec5ff' },
    { id: 'volt',    name: 'VOLT',    rarity: 'RARE',        rate: 17, col: '#ffe14d' },
    { id: 'orion',   name: 'ORION',   rarity: 'ÉPIQUE',      rate: 13, col: '#7cff6e' },
    { id: 'gaia',    name: 'GAÏA',    rarity: 'MYTHIQUE',    rate: 9,  col: '#52d273' },
    { id: 'prisme',  name: 'PRISME',  rarity: 'LÉGENDAIRE', rate: 6,  col: '#b06cff' },
    { id: 'eclipse', name: 'ÉCLIPSE', rarity: 'DIVIN',      rate: 3,  col: '#ff6ea8' },
    { id: 'kojo',    name: 'KOJO',    rarity: 'DIVIN',      rate: 2,  col: '#ff9d3c' }
  ];

  /* Skins : 3 familles par personnage (définitions complètes dans js/skins.js —
     palettes, décorations et effets d'attaque). Déblocage :
     - gacha : chaque DOUBLON a 5 % de chance d'offrir un skin du perso tiré ;
     - NOVA (hors gacha) : 15 / 30 / 60 KO.
     Stockage : skins[perso] = { demon: true, ange: true, noel: true } ;
     skinEq[perso] = skin équipé ('' = version de base). */
  const SKIN_IDS_REF = (typeof SKIN_IDS !== 'undefined') ? SKIN_IDS : ['demon', 'ange', 'noel'];
  const SKIN_CHANCE_REF = (typeof SKIN_CHANCE !== 'undefined') ? SKIN_CHANCE : 5;
  const NOVA_KO_REF = (typeof NOVA_SKIN_KO !== 'undefined') ? NOVA_SKIN_KO : { ange: 15, demon: 30, noel: 60 };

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
      /* skins (familles MALÉFIQUE / CÉLESTE / NOËL) — migration des vieux
         comptes : l'ancien format booléen (skin exclusif unique des LÉGENDAIRES
         et DIVINS) devient la version MALÉFIQUE du personnage */
      if (!a.skins || typeof a.skins !== 'object') a.skins = {};
      if (!a.skinEq || typeof a.skinEq !== 'object') a.skinEq = {};
      for (const id of Object.keys(a.skins)) {
        if (a.skins[id] === true) {
          a.skins[id] = { demon: true };
          a.skinEq[id] = 'demon';
        } else if (Array.isArray(a.skins[id])) {
          const o = {};
          for (const k of a.skins[id]) o[k] = true;
          a.skins[id] = o;
        } else if (!a.skins[id] || typeof a.skins[id] !== 'object') {
          a.skins[id] = {};
        }
      }
      /* NOVA gagne aussi ses skins par exploits de KO (rétroactif) */
      if (a.skins && a.stats) {
        if (!a.skins.nova) a.skins.nova = {};
        for (const sk of SKIN_IDS_REF) {
          if (NOVA_KO_REF[sk] && a.stats.kills >= NOVA_KO_REF[sk] && !a.skins.nova[sk]) a.skins.nova[sk] = true;
        }
      }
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
    /* un KO de plus pour le joueur local — renvoie la liste des skins NOVA
       fraîchement débloqués (exploits 15 / 30 / 60 KO), pour l'annonce */
    recordKill() {
      const a = me();
      if (!a) return [];
      a.stats.kills++;
      if (!a.skins.nova) a.skins.nova = {};
      const fresh = [];
      for (const sk of SKIN_IDS_REF) {
        if (NOVA_KO_REF[sk] && a.stats.kills >= NOVA_KO_REF[sk] && !a.skins.nova[sk]) {
          a.skins.nova[sk] = true;
          fresh.push(sk);
        }
      }
      save();
      return fresh;
    },

    /* une invocation : débit, tirage pondéré, doublon remboursé... OU SKIN :
       chaque doublon a 5 % de chance d'offrir un des skins du personnage tiré
       (au lieu de la compensation) — s'il en reste un à débloquer */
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
        const owned = a.skins[picked.id] || {};
        const missing = SKIN_IDS_REF.filter(function (sk) { return !owned[sk]; });
        if (missing.length && Math.random() * 100 < SKIN_CHANCE_REF) {
          /* JACKPOT : un skin du personnage tiré remplace la compensation */
          const win = missing[(Math.random() * missing.length) | 0];
          if (!a.skins[picked.id]) a.skins[picked.id] = {};
          a.skins[picked.id][win] = true;
          a.skinEq[picked.id] = win;               // équipé automatiquement
          res = {
            dup: true, id: picked.id, name: picked.name, rarity: picked.rarity,
            col: picked.col, refund: 0, skinNew: true, skinId: win,
            skinCol: SKIN_DEFS[win].col
          };
        } else {
          a.coins += DUP_REFUND;
          res = { dup: true, id: picked.id, name: picked.name, rarity: picked.rarity, col: picked.col, refund: DUP_REFUND, allSkins: missing.length === 0 };
        }
      } else {
        a.chars.push(picked.id);
        res = { dup: false, id: picked.id, name: picked.name, rarity: picked.rarity, col: picked.col };
      }
      a.stats.pulls++;
      save();
      return res;
    },

    /* ---------- skins (MALÉFIQUE / CÉLESTE / NOËL) ---------- */
    /* skins possédés d'un personnage : liste d'identifiants */
    skinsOf(id) {
      const a = me();
      if (!a || !a.skins || !a.skins[id]) return [];
      return SKIN_IDS_REF.filter(function (sk) { return !!a.skins[id][sk]; });
    },
    hasSkin(id, sk) {
      const a = me();
      return !!a && !!a.skins && !!a.skins[id] && !!a.skins[id][sk || ''];
    },
    /* skin équipé d'un personnage : '' = version de base */
    skinEq(id) {
      const a = me();
      if (!a || !a.skins || !a.skins[id]) return '';
      const sk = a.skinEq[id];
      return (sk && a.skins[id][sk]) ? sk : '';
    },
    skinInfo(sk) {
      if (!sk || typeof SKIN_DEFS === 'undefined' || !SKIN_DEFS[sk]) return null;
      return { label: SKIN_DEFS[sk].label, col: SKIN_DEFS[sk].col, fx: SKIN_DEFS[sk].fx };
    },
    /* nom complet du skin d'un personnage (ex. « TITAN NOËL ») */
    skinName(id, sk) {
      let name = id;
      for (const c of POOL) if (c.id === id) name = c.name;
      if (id === 'nova') name = 'NOVA';
      const info = (typeof SKIN_DEFS !== 'undefined' && SKIN_DEFS[sk]) ? SKIN_DEFS[sk].label : '';
      return name + (info ? ' ' + info : '');
    },
    /* seuil de KO pour un skin NOVA (affichage de progression) */
    novaNeeds(sk) { return NOVA_KO_REF[sk] || 0; },
    /* équiper un skin débloqué ('' = revenir à la version de base). Les skins
       restent liés aux doublons et aux exploits, même en mode admin :
       l'admin donne les personnages, pas les skins */
    setSkin(id, sk) {
      const a = me();
      if (!a) return { err: 'CONNECTE-TOI D\'ABORD' };
      if (sk && (!a.skins[id] || !a.skins[id][sk])) return { err: 'SKIN NON DÉBLOQUÉ' };
      a.skinEq[id] = sk || '';
      save();
      return { ok: true, on: a.skinEq[id] };
    },

    pool() { return POOL.slice(); },
    cost() { return GACHA_COST; }
  };
})();
