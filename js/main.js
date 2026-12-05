'use strict';
/* Parallel Worlds — interface, salons (solo & en ligne), compte, gacha, boucle principale */

const canvas = document.getElementById('game');
const game = new Game(canvas);
const $ = (id) => document.getElementById(id);

const PANELS = ['mainPanel', 'onlinePanel', 'controlsPanel', 'soloPanel', 'lobbyNetPanel', 'gachaPanel', 'invPanel', 'adminPanel'];
function showOverlay(id, on) { $(id).classList.toggle('hidden', !on); }
function showPanel(id) {
  for (const p of PANELS) $(p).classList.toggle('hidden', p !== id);
}

/* ---------- fin de partie / reset ---------- */
game.onGameOver = (result) => {
  const w = $('winner');
  w.textContent = result === 'win' ? 'VICTOIRE !' : 'DÉFAITE...';
  w.className = 'big' + (result === 'win' ? '' : ' lose');
  if (result === 'win' && PWA.session()) PWA.recordWin();
  showOverlay('gameover', true);
};
game.onReset = () => {
  showOverlay('gameover', false);
  showOverlay('pause', false);
};

/* ---------- clavier ---------- */
window.addEventListener('keydown', (e) => {
  Sfx.ensure();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) !== -1) e.preventDefault();
  if (!e.repeat) game.edges[e.code] = true;
  game.keys[e.code] = true;
  if (e.code === 'KeyM' && !e.repeat) {
    Sfx.muted = !Sfx.muted;
    Music.setMuted(Sfx.muted);   // coupe aussi le fond sonore et la musique du duel
    game.addMsg(Sfx.muted ? 'SON : OFF' : 'SON : ON');
  }
  if (e.code === 'Escape' && !e.repeat) {
    if (game.mode === 'solo' && game.playing && !game.over) {
      game.paused = !game.paused;
      showOverlay('pause', game.paused);
    }
  }
});
window.addEventListener('keyup', (e) => { game.keys[e.code] = false; });
window.addEventListener('blur', () => { game.keys = {}; game.edges = {}; });
window.addEventListener('beforeunload', () => { if (game.net) game.net.send({ t: 'bye' }); });

/* ---------- appareil : PC (clavier) ou MOBILE (boutons tactiles) ----------
   Demandé au démarrage, AVANT le menu ; le choix est mémorisé (localStorage)
   et peut être changé à tout moment via le bouton du menu principal.
   Le mode mobile superpose des boutons au canvas pendant le combat : ils
   injectent les mêmes codes de touches que le clavier (voir js/touch.js). */
let isMobile = false;
function applyDevice(mode) {
  isMobile = mode === 'mobile';
  document.body.classList.toggle('mobile', isMobile);
  TouchUI.setVisible(false);   // la boucle l'affiche uniquement pendant un combat
  $('btnDevice').textContent = 'APPAREIL : ' + (isMobile ? 'MOBILE' : 'PC');
}
function chooseDevice(mode, save) {
  Sfx.ensure();
  applyDevice(mode);
  if (mode === 'mobile' && typeof Haptics !== 'undefined') Haptics.tap();   // petite confirmation sur le téléphone
  if (save) { try { localStorage.setItem('pw_device_v1', mode); } catch (e) {} }
  showOverlay('deviceSelect', false);
  showOverlay('menu', true);
}
$('devPc').onclick = () => chooseDevice('pc', true);
$('devMobile').onclick = () => chooseDevice('mobile', true);
$('btnDevice').onclick = () => { Sfx.ensure(); Sfx.select(); showOverlay('deviceSelect', true); };
let _dev = null;
try { _dev = localStorage.getItem('pw_device_v1'); } catch (e) {}
if (_dev === 'pc' || _dev === 'mobile') chooseDevice(_dev, false);   // choix mémorisé : menu direct
else {   // suggestion : sur écran tactile, le mode MOBILE est conseillé
  const tactile = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
  if (tactile) {
    $('devMobile').classList.add('sug');
    $('devHint').textContent = 'Appareil tactile détecté : le mode MOBILE est conseillé.';
  }
}

/* ---------- musiques : fond sonore (menu + combat) et musique du duel ---------- */
Music.load().then(() => {
  if (Music.duelBuf) game.duelMusic = { buf: Music.duelBuf };   // horloge audio du combo de rythme
});

/* ---------- cartes de personnages (lobby solo et en ligne) ----------
   Seuls les personnages POSSÉDÉS (compte connecté) sont sélectionnables :
   les autres sont grisés « VERROUILLÉ » et renvoient vers la gacha. */
function firstOwnedIdx() {
  const own = PWA.session() ? PWA.ownedIdx() : null;
  return (own && own.length) ? own[0] : 0;
}

function buildCharCards(containerId, onPick) {
  const cont = $(containerId);
  cont.innerHTML = '';
  const cards = [];
  const selIdx = firstOwnedIdx();
  CHAR_DEFS.forEach((c, i) => {
    const owned = PWA.session() ? PWA.has(c.id) : true;
    const card = document.createElement('div');
    card.className = 'charCard' + (i === selIdx ? ' sel' : '') + (owned ? '' : ' locked');
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    drawCharPreview(cv, i);
    const nm = document.createElement('div'); nm.className = 'charName'; nm.textContent = c.name;
    const tg = document.createElement('div'); tg.className = 'charTag'; tg.textContent = c.tag;
    const ds = document.createElement('div'); ds.className = 'charDesc'; ds.textContent = owned ? c.desc : 'Obtiens-le dans la gacha !';
    card.appendChild(cv); card.appendChild(nm); card.appendChild(tg); card.appendChild(ds);
    if (!owned) {
      const lk = document.createElement('div'); lk.className = 'lockTag'; lk.textContent = 'VERROUILLÉ';
      card.appendChild(lk);
    }
    card.onclick = () => {
      Sfx.ensure();
      if (!owned) { Sfx.locked(); card.classList.add('deny'); setTimeout(() => card.classList.remove('deny'), 380); return; }
      Sfx.select();
      cards.forEach((el, k) => el.classList.toggle('sel', k === i));
      onPick(i);
    };
    cont.appendChild(card);
    cards.push(card);
  });
  return cards;
}

function rebuildCharCards() {
  soloCharIdx = firstOwnedIdx();
  netCharIdx = soloCharIdx;
  buildCharCards('soloChars', (i) => { soloCharIdx = i; });
  buildCharCards('netChars', (i) => {
    netCharIdx = i;
    if (!game.net) return;
    if (netUI === 'host') {
      lobby.slots[0] = { id: 0, char: netCharIdx };
      broadcastLobby();
      renderLobby();
    } else {
      game.net.send({ t: 'lobbyChar', c: netCharIdx });
    }
  });
}

/* ---------- menu principal ---------- */
$('btnOnline').onclick = () => { Sfx.ensure(); Sfx.select(); showPanel('onlinePanel'); };
$('btnControls').onclick = () => { Sfx.select(); showPanel('controlsPanel'); };

$('btnBack1').onclick = () => {
  if (game.net && !game.net.connected()) {
    game.net.destroy();
    game.net = null;
  }
  resetNetUI();
  showPanel('mainPanel');
};
$('btnBack2').onclick = () => showPanel('mainPanel');

/* ---------- thème (menu + lobby solo) ---------- */
function updateThemeLabel() {
  const n = game.theme().name;
  $('themeLabel').textContent = n;
  $('themeLabel2').textContent = n;
}
function cycleTheme(d) {
  game.themeIdx = (game.themeIdx + d + WORLD_THEMES.length) % WORLD_THEMES.length;
  initArt(game.theme());
  updateThemeLabel();
  Sfx.select();
}
$('themePrev').onclick = () => cycleTheme(-1);
$('themeNext').onclick = () => cycleTheme(1);
$('themePrev2').onclick = () => cycleTheme(-1);
$('themeNext2').onclick = () => cycleTheme(1);

/* ---------- lobby SOLO : nombre d'IA + personnage ---------- */
let soloAIs = 1;
let soloCharIdx = 0;

function updateAiLabel() { $('aiLabel').textContent = 'ADVERSAIRES IA : ' + soloAIs; }
$('aiPrev').onclick = () => { soloAIs = Math.max(1, soloAIs - 1); updateAiLabel(); Sfx.select(); };
$('aiNext').onclick = () => { soloAIs = Math.min(3, soloAIs + 1); updateAiLabel(); Sfx.select(); };

$('btnSolo').onclick = () => { Sfx.ensure(); Sfx.select(); showPanel('soloPanel'); };
/* skins exclusifs équipés : applique l'état du compte local aux combattants
   (solo et en ligne — chaque machine rend les auras d'après son propre compte) */
function applyLocalSkins() {
  if (!PWA.session()) return;
  const fs = game.fighters || [];
  for (const f of fs) {
    const c = CHAR_DEFS[f.charIdx || 0];
    f.skinOn = !!(c && PWA.skinOn(c.id));
  }
}

$('btnStartSolo').onclick = () => {
  Sfx.ensure(); Sfx.select();
  game.startSolo(soloAIs, soloCharIdx);
  applyLocalSkins();
  showOverlay('menu', false);
};
$('btnBack3').onclick = () => showPanel('mainPanel');

/* ---------- pause ---------- */
$('btnResume').onclick = () => { game.paused = false; showOverlay('pause', false); };
$('btnQuit').onclick = () => quitToMenu();

/* pause et son tactiles (mode MOBILE) — mêmes effets que Échap et M */
$('tcPause').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  Sfx.ensure();
  if (typeof Haptics !== 'undefined') Haptics.tap();
  if (game.mode === 'solo' && game.playing && !game.over) {
    game.paused = !game.paused;
    showOverlay('pause', game.paused);
  }
});
$('tcSound').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  Sfx.ensure();
  if (typeof Haptics !== 'undefined') Haptics.tap();
  Sfx.muted = !Sfx.muted;
  Music.setMuted(Sfx.muted);   // coupe aussi la musique de fond et du duel
  game.addMsg(Sfx.muted ? 'SON : OFF' : 'SON : ON');
  $('tcSound').textContent = Sfx.muted ? 'MUET' : 'SON';
});

/* ---------- fin de partie ---------- */
$('btnRematch').onclick = () => {
  if (game.mode === 'online' && game.net) game.net.send({ t: 'rematch' });
  game.resetMatch();
};
$('btnMenu2').onclick = () => quitToMenu();
$('btnMenu3').onclick = () => quitToMenu();

function quitToMenu() {
  game.abortDuel();
  if (game.net) {
    game.net.send({ t: 'bye' });
    game.net.destroy();
    game.net = null;
  }
  game.mode = 'menu';
  game.playing = false;
  game.paused = false;
  game.fighters = [];
  netUI = null;
  lobby.slots = [];
  showOverlay('pause', false);
  showOverlay('gameover', false);
  showOverlay('netlost', false);
  showOverlay('menu', true);
  showPanel('mainPanel');
  resetNetUI();
}

/* ---------- multijoueur en ligne : salon jusqu'à 4 joueurs ---------- */
let netUI = null;                 // 'host' | 'guest'
let netCharIdx = 0;
let lobby = { slots: [] };        // slots[i] = { id, char } (index = numéro de slot)

function resetNetUI() {
  $('btnHost').disabled = false;
  $('btnJoin').disabled = false;
  $('joinStatus').textContent = '';
  $('joinCode').value = '';
}

function renderLobby() {
  const cont = $('netSlots');
  cont.innerHTML = '';
  const myId = game.net ? game.net.myId : 0;
  for (let i = 0; i < 4; i++) {
    const s = lobby.slots[i];
    const row = document.createElement('div');
    row.className = 'slotRow' + (s && s.id === myId ? ' me' : '');
    const who = document.createElement('span');
    if (!s) who.textContent = 'LIBRE — en attente...';
    else if (s.id === myId) who.textContent = (s.id === 0 ? 'TOI (HÔTE)' : 'TOI');
    else if (s.id === 0) who.textContent = 'HÔTE';
    else who.textContent = 'JOUEUR ' + (s.id + 1);
    const what = document.createElement('span');
    what.className = s ? 'slotChar' : 'slotEmpty';
    what.textContent = s ? ((CHAR_DEFS[s.char] || CHAR_DEFS[0]).name) : '·';
    row.appendChild(who);
    row.appendChild(what);
    cont.appendChild(row);
  }
  const n = lobby.slots.filter(Boolean).length;
  if (netUI === 'host') {
    $('btnLaunch').classList.remove('hidden');
    $('btnLaunch').disabled = n < 2;
    $('lobbyStatus').textContent = n < 2
      ? 'En attente de joueurs... partage le code !'
      : n + ' joueur' + (n > 1 ? 's' : '') + ' dans le salon. C\'est parti quand tu veux !';
  } else {
    $('btnLaunch').classList.add('hidden');
    $('lobbyStatus').textContent = 'Connecté ! Choisis ton personnage, l\'hôte lance la partie.';
  }
}

function broadcastLobby() {
  if (game.net && netUI === 'host') game.net.send({ t: 'lobby', slots: lobby.slots, theme: game.themeIdx });
}

$('btnHost').onclick = () => {
  Sfx.ensure();
  if (typeof Peer === 'undefined') {
    $('joinStatus').textContent = 'Réseau indisponible (CDN PeerJS bloqué).';
    return;
  }
  $('btnHost').disabled = true;
  $('btnJoin').disabled = true;
  netUI = 'host';
  game.net = new Net(4);
  wireNet();
  game.net.host();
  lobby = { slots: [{ id: 0, char: netCharIdx }] };
  $('joinCode').value = '';
};

$('btnJoin').onclick = () => {
  Sfx.ensure();
  const code = $('joinCode').value.trim().toUpperCase();
  if (code.length !== 5) {
    $('joinStatus').textContent = 'Entre un code à 5 caractères.';
    return;
  }
  if (typeof Peer === 'undefined') {
    $('joinStatus').textContent = 'Réseau indisponible (CDN PeerJS bloqué).';
    return;
  }
  $('btnHost').disabled = true;
  $('btnJoin').disabled = true;
  netUI = 'guest';
  game.net = new Net(4);
  wireNet();
  game.net.join(code);
  $('joinStatus').textContent = 'Connexion...';
};

$('btnLaunch').onclick = () => {
  const n = lobby.slots.filter(Boolean).length;
  if (netUI !== 'host' || n < 2 || !game.net) return;
  Sfx.ensure(); Sfx.select();
  const count = Math.max(2, Math.min(4, lobby.slots.filter(Boolean).length));
  const chars = [];
  for (let i = 0; i < count; i++) chars.push(lobby.slots[i] ? (lobby.slots[i].char | 0) : 0);
  game.net.send({ t: 'start', theme: game.themeIdx, chars: chars });
  showOverlay('menu', false);
  game.startOnlineMatch(game.themeIdx, chars, game.net.myId, game.net);
  applyLocalSkins();
};

$('btnBack4').onclick = () => {
  if (game.net) game.net.send({ t: 'bye' });
  quitLobby('Salon quitté.');
};

$('btnCopy2').onclick = () => {
  const code = $('roomCode2').textContent;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(() => {
      $('btnCopy2').textContent = 'COPIÉ !';
      setTimeout(() => { $('btnCopy2').textContent = 'COPIER'; }, 1200);
    }).catch(() => {});
  }
};

function quitLobby(msg) {
  if (game.net) {
    game.net.destroy();
    game.net = null;
  }
  netUI = null;
  lobby = { slots: [] };
  game.fighters = [];
  showPanel('onlinePanel');
  resetNetUI();
  if (msg) $('joinStatus').textContent = msg;
}

$('joinCode').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') $('btnJoin').click();
});

function wireNet() {
  const net = game.net;
  net.onStatus = (kind, data) => {
    if (kind === 'waiting') {
      showPanel('lobbyNetPanel');
      $('roomCode2').textContent = data;
      renderLobby();
      broadcastLobby();
    } else if (kind === 'joined') {
      // un invité vient d'arriver : slot attribué, personnage par défaut (NOVA)
      lobby.slots[data.id] = { id: data.id, char: 0 };
      renderLobby();
      broadcastLobby();
    } else if (kind === 'connected') {
      showPanel('lobbyNetPanel');
      $('roomCode2').textContent = net.code || '·····';
      game.net.send({ t: 'lobbyChar', c: netCharIdx });
      renderLobby();
    } else if (kind === 'error') {
      quitLobby('Erreur : ' + data);
    } else if (kind === 'lost') {
      game.abortDuel();
      if (game.mode === 'online') {
        showOverlay('netlost', true);
      } else if (netUI) {
        quitLobby('Connexion perdue.');
      }
    }
  };
  net.onMessage = (m, from) => {
    if (!m) return;
    if (m.t === 'bye') {
      game.abortDuel();
      if (game.mode === 'online') showOverlay('netlost', true);
      else quitLobby('Un joueur a quitté le salon.');
      return;
    }
    if (m.t === 'lobby') {
      if (netUI === 'guest' && game.net) {
        lobby = { slots: m.slots || [] };
        if (m.theme !== undefined && game.mode !== 'online') {
          game.themeIdx = m.theme | 0;
          initArt(game.theme());
          updateThemeLabel();
        }
        renderLobby();
      }
      return;
    }
    if (m.t === 'lobbyChar') {
      if (netUI === 'host' && game.net) {
        const id = from | 0;
        lobby.slots[id] = { id: id, char: m.c | 0 };
        renderLobby();
        broadcastLobby();
      }
      return;
    }
    if (m.t === 'start') {
      if (game.net && game.mode !== 'online') {
        showOverlay('menu', false);
        const chars = (m.chars && m.chars.length) ? m.chars : [0, 0];
        game.startOnlineMatch(m.theme | 0, chars, game.net.myId, game.net);
        applyLocalSkins();
      }
      return;
    }
    game.onNetMsg(m);
  };
}

/* ---------- compte, pièces, gacha et inventaire ----------
   Comptes locaux (localStorage) : pseudo + code à 4 chiffres, inventaire de
   personnages, pièces gagnées par KO (1/kill) et invocations gacha (10 pièces). */
PWA.load();

function showAuth(on) { $('auth').classList.toggle('hidden', !on); }
let authMode = 'login';

function setAuthMode(m) {
  authMode = m;
  $('tabLogin').classList.toggle('on', m === 'login');
  $('tabCreate').classList.toggle('on', m === 'create');
  $('authTitle').textContent = m === 'login' ? 'CONNEXION' : 'NOUVEAU COMPTE';
  $('btnAuthGo').textContent = m === 'login' ? 'SE CONNECTER' : 'CRÉER LE COMPTE';
  $('authErr').textContent = '';
}

$('tabLogin').onclick = () => { Sfx.ensure(); Sfx.select(); setAuthMode('login'); };
$('tabCreate').onclick = () => { Sfx.ensure(); Sfx.select(); setAuthMode('create'); };

function tryAuth() {
  const p = $('authPseudo').value.trim();
  const pin = $('authPin').value.trim();
  const r = (authMode === 'login') ? PWA.login(p, pin) : PWA.register(p, pin);
  if (r.err) { $('authErr').textContent = r.err; Sfx.locked(); return; }
  Sfx.ensure(); Sfx.select();
  $('authPin').value = '';
  showAuth(false);
  onAccountChanged();
}

$('btnAuthGo').onclick = tryAuth;
$('authPseudo').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') $('authPin').focus(); });
$('authPin').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') tryAuth(); });

$('btnLogout').onclick = () => {
  PWA.logout();
  setAuthMode('login');
  $('authPseudo').value = '';
  showAuth(true);
  onAccountChanged();
};

function updateAccountBar() {
  if (!PWA.session()) return;
  $('accName').textContent = PWA.session();
  $('accCoins').textContent = PWA.coins() + ' PIÈCES';
  $('gachaCoins').textContent = 'PIÈCES : ' + PWA.coins();
  $('btnPull').textContent = 'INVOQUER — ' + PWA.cost() + ' PIÈCES';
  $('invCoins').textContent = 'PIÈCES : ' + PWA.coins();
  const st = PWA.stats();
  $('invStats').textContent = 'KO : ' + st.kills + ' · Invocations : ' + st.pulls + ' · Victoires : ' + st.wins;
}

function charIdxOf(id) {
  for (let i = 0; i < CHAR_DEFS.length; i++) if (CHAR_DEFS[i].id === id) return i;
  return 0;
}

function renderRates() {
  const cont = $('gachaRates');
  cont.innerHTML = '';
  for (const c of PWA.pool()) {
    const row = document.createElement('div');
    row.className = 'rateRow';
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    drawCharPreview(cv, charIdxOf(c.id));
    const nm = document.createElement('span'); nm.className = 'rrName'; nm.textContent = c.name;
    const rar = document.createElement('span'); rar.className = 'rrRar'; rar.textContent = c.rarity; rar.style.color = c.col;
    const own = document.createElement('span'); own.className = 'rrOwn'; own.textContent = PWA.has(c.id) ? 'OBTENU' : '·';
    const rate = document.createElement('span'); rate.className = 'rrRate'; rate.textContent = c.rate + ' %';
    row.appendChild(cv); row.appendChild(nm); row.appendChild(rar); row.appendChild(own); row.appendChild(rate);
    cont.appendChild(row);
  }
}

function buildInvGrid() {
  const cont = $('invGrid');
  cont.innerHTML = '';
  const adminOn = PWA.admin().on;
  CHAR_DEFS.forEach((c, i) => {
    const owned = PWA.session() ? PWA.has(c.id) : i === 0;
    const viaAdmin = PWA.session() && adminOn && !PWA.hasReal(c.id);
    const skinUnlocked = PWA.session() && PWA.hasSkin(c.id);
    const skinOn = skinUnlocked && PWA.skinOn(c.id);
    const card = document.createElement('div');
    card.className = 'charCard' + (owned ? '' : ' locked') + (skinOn ? ' skinOn' : '');
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    drawCharPreview(cv, i, skinOn);
    const nm = document.createElement('div'); nm.className = 'charName'; nm.textContent = c.name;
    const tg = document.createElement('div'); tg.className = 'charTag'; tg.textContent = c.tag;
    card.appendChild(cv); card.appendChild(nm); card.appendChild(tg);
    const tag = document.createElement('div'); tag.className = 'lockTag';
    if (owned && !viaAdmin) { tag.style.color = '#7cff6e'; tag.textContent = 'POSSÉDÉ'; }
    else if (viaAdmin) { tag.style.color = '#ffd76e'; tag.textContent = 'ADMIN'; }
    else { tag.textContent = 'GACHA !'; }
    card.appendChild(tag);
    /* skin exclusif : badge doré + bouton activer/désactiver */
    if (skinUnlocked) {
      const info = PWA.skinInfo(c.id);
      const skb = document.createElement('button');
      skb.className = 'skinBtn' + (skinOn ? ' on' : '');
      skb.textContent = skinOn ? 'SKIN : ON' : 'SKIN : OFF';
      skb.title = info ? info.name + ' — ' + info.fx : '';
      skb.onclick = (ev) => {
        ev.stopPropagation();
        Sfx.ensure(); Sfx.select();
        PWA.setSkin(c.id, !PWA.skinOn(c.id));
        buildInvGrid();
      };
      card.appendChild(skb);
    }
    cont.appendChild(card);
  });
}

$('btnGacha').onclick = () => { Sfx.ensure(); Sfx.select(); updateAccountBar(); renderRates(); showPanel('gachaPanel'); };
$('btnInv').onclick = () => { Sfx.ensure(); Sfx.select(); updateAccountBar(); buildInvGrid(); showPanel('invPanel'); };
$('btnBack5').onclick = () => showPanel('mainPanel');
$('btnBack6').onclick = () => showPanel('mainPanel');

$('btnPull').onclick = () => {
  Sfx.ensure();
  const r = PWA.pull();
  const res = $('gachaResult');
  res.classList.remove('hidden');
  updateAccountBar();
  if (r.err) {
    $('gachaName').textContent = '···';
    $('gachaName').style.color = '';
    $('gachaRarity').textContent = '';
    $('gachaNote').textContent = r.err;
    Sfx.locked();
    return;
  }
  res.classList.remove('reveal');
  void res.offsetWidth;   // relance l'animation d'apparition
  res.classList.add('reveal');
  drawCharPreview($('gachaCv'), charIdxOf(r.id), false);
  $('gachaName').textContent = r.name;
  $('gachaName').style.color = r.col;
  $('gachaRarity').textContent = r.rarity + (r.dup ? ' — DOUBLON' : ' — NOUVEAU !');
  $('gachaRarity').style.color = r.col;
  if (r.skinNew) {
    $('gachaRarity').textContent += ' — SKIN EXCLUSIF DÉBLOQUÉ !';
    $('gachaNote').textContent = '+' + r.refund + ' pièces, et le skin « ' + r.skinName + ' » est à toi ! (activable dans l\'inventaire)';
  } else {
    $('gachaNote').textContent = r.dup ? '+' + r.refund + ' pièces rendues pour ce doublon.' : 'Ajouté à ton inventaire !';
  }
  if (r.skinNew) Sfx.legend();
  else if (!r.dup && (r.rarity === 'DIVIN' || r.rarity === 'LÉGENDAIRE')) Sfx.legend();
  else if (!r.dup) Sfx.gacha();
  else Sfx.coin();
  renderRates();
  rebuildCharCards();   // débloque la carte dans les lobbys tout de suite
};

function onAccountChanged() {
  updateAdminUI();
  rebuildCharCards();
  buildInvGrid();
  renderRates();
  updateAccountBar();
}

/* ---------- mode admin : code 4 chiffres → tous les personnages ----------
   Le code débloque le compte une seule fois ; ensuite le mode s'active et se
   désactive librement depuis ce panneau (badge doré dans la barre de compte). */
function updateAdminUI() {
  const st = PWA.admin();
  const badge = $('accAdmin');
  badge.classList.toggle('hidden', !st.unlocked);
  badge.classList.toggle('on', st.on);
  badge.textContent = st.on ? 'MODE ADMIN' : 'ADMIN OFF';
  $('adminLocked').classList.toggle('hidden', st.unlocked);
  $('adminUnlocked').classList.toggle('hidden', !st.unlocked);
  if (st.unlocked) {
    $('adminState').textContent = st.on
      ? 'MODE ADMIN : ACTIVÉ — les 9 personnages sont débloqués.'
      : 'MODE ADMIN : désactivé — retour à ta collection gacha.';
    $('btnAdminToggle').textContent = st.on ? 'DÉSACTIVER LE MODE ADMIN' : 'ACTIVER LE MODE ADMIN';
  }
  $('adminErr').textContent = '';
}

$('btnAdmin').onclick = () => { Sfx.ensure(); Sfx.select(); updateAdminUI(); showPanel('adminPanel'); };
$('btnBack7').onclick = () => { showPanel('mainPanel'); updateAccountBar(); };

$('btnAdminUnlock').onclick = () => {
  Sfx.ensure();
  const r = PWA.adminUnlock($('adminCode').value);
  if (r.err) { $('adminErr').textContent = r.err; Sfx.locked(); return; }
  Sfx.legend();
  $('adminCode').value = '';
  updateAdminUI();
  onAccountChanged();   // reconstruit cartes + inventaire avec les 9 perso débloqués
};

$('adminCode').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') $('btnAdminUnlock').click();
});

$('btnAdminToggle').onclick = () => {
  const r = PWA.adminSet(!PWA.admin().on);
  if (r.err) { $('adminState').textContent = r.err; Sfx.locked(); return; }
  Sfx.select();
  updateAdminUI();
  onAccountChanged();
};

/* KO attribué au joueur local → 1 pièce + effet doré (câblé par game.js) */
game.onKill = (f) => {
  if (!PWA.session()) return;
  PWA.addCoins(1);
  PWA.recordKill();
  const c = PWA.coins();
  const fx = Math.max(30, Math.min(VIEW_W - 30, f ? f.x : VIEW_W / 2));
  const fy = Math.max(50, Math.min(VIEW_H - 30, f ? (f.y - 26) : 100));
  game.addFx({ kind: 'coin', x: fx, y: fy, life: 46, t: 0 });
  game.addMsg('+1 PIÈCE (TOTAL : ' + c + ')', 55);
  Sfx.coin();
  updateAccountBar();
};

/* ---------- boucle principale : simulation 60 FPS à pas fixe + rendu interpolé ----------
   La simulation avance par pas exacts de 1/60 s ; le rendu, lui, tourne à la
   fréquence de l'écran et interpole chaque position entre les deux derniers pas
   (alpha = fraction du pas restante). Résultat : déplacements, ondes, particules
   et mascottes glissent de façon parfaitement continue, y compris en 120/144 Hz. */
let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;
function loop(now) {
  requestAnimationFrame(loop);
  acc += Math.min(100, now - last);
  last = now;
  let steps = 0;
  while (acc >= STEP && steps < 4) {
    if (!game.paused) game.update();
    acc -= STEP;
    steps++;
  }
  const alpha = Math.max(0, Math.min(1, acc / STEP));
  // boutons tactiles visibles uniquement en combat mobile (menu, pause et fin cachés)
  TouchUI.setVisible(isMobile && game.mode !== 'menu' && game.playing && !game.over);
  if (game.mode === 'menu') game.renderMenuScene(alpha);
  else game.render(alpha);
}

updateAiLabel();
updateThemeLabel();
initArt(game.theme());
onAccountChanged();
if (!PWA.session()) { showAuth(true); setAuthMode('login'); }
requestAnimationFrame(loop);
