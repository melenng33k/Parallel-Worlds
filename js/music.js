'use strict';
/* Parallel Worlds — musiques :
   - fond sonore « Speed of Infinity » (Pink Sound / Pixabay) en boucle sur le menu et le combat ;
   - musique dédiée du duel « Phantom Overdrive » (Pink Sound / Pixabay), 120 BPM pile,
     flèches du combo calées sur les temps réels de la piste (boucle de 32 temps sans dérive).
   Les pistes (js/theme.mp3 et js/duel.mp3, à côté du code du jeu, et eplosion8bit.mp3
   à la racine du dépôt) sont chargées ici en AudioBuffers via Web Audio.
   Transition de duel : au déclenchement du COMBO, un bruit d'explosion 8-bit frappe pile
   sur la coupure du fond sonore, puis la musique du duel monte de 0 à 100 %
   en 1 seconde pendant que le temps du monde est gelé (le combo a 3 temps d'intro avant
   la première flèche, la montée se termine donc toujours avant le premier input).
   Chaque piste est autonome : si un fichier manque, l'autre continue. Fallback : fond sonore
   silencieux, duel sur le métronome chiptune, explosion synthétisée (Sfx.explosion, art.js). */

const Music = {
  themeBuf: null,
  duelBuf: null,
  boomBuf: null,          // « eplosion8bit.mp3 » (racine du dépôt) — bruit d'explosion du duel
  themeSrc: null,
  duelSrc: null,
  themeGain: null,
  duelGain: null,
  THEME_VOL: 0.45,
  DUEL_VOL: 0.8,

  load() {
    const decode = (ab) => new Promise((res) => {
      Sfx.ensure();
      if (!Sfx.ctx) { res(null); return; }
      Sfx.ctx.decodeAudioData(ab, (b) => res(b), () => res(null));
    });
    const grab = (url) => fetch(url)
      .then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
      .then(decode)
      .catch(() => null);   // piste absente : dégradation gracieuse, sans toucher à l'autre piste
    return Promise.all([grab('js/theme.mp3'), grab('js/duel.mp3'), grab('eplosion8bit.mp3')]).then((bufs) => {
      this.themeBuf = bufs[0];
      this.duelBuf = bufs[1];
      this.boomBuf = bufs[2];
      if (Sfx.ctx) {
        this.themeGain = Sfx.ctx.createGain();
        this.themeGain.gain.value = Sfx.muted ? 0 : this.THEME_VOL;
        this.themeGain.connect(Sfx.ctx.destination);
        this.duelGain = Sfx.ctx.createGain();
        this.duelGain.gain.value = Sfx.muted ? 0 : this.DUEL_VOL;
        this.duelGain.connect(Sfx.ctx.destination);
        this.ensureTheme();   // le fond sonore démarre (attend le premier geste si besoin)
      }
    }).catch(() => { /* audio indisponible : le jeu reste jouable */ });
  },

  setMuted(m) {
    if (!(Sfx.ctx && this.themeGain && this.duelGain)) return;
    try {
      const t = Sfx.ctx.currentTime;
      // cancelScheduledValues : reprend la main proprement même pendant la montée du duel
      this.themeGain.gain.cancelScheduledValues(t);
      this.themeGain.gain.setValueAtTime(this.themeGain.gain.value, t);
      this.themeGain.gain.setTargetAtTime(m ? 0 : this.THEME_VOL, t, 0.03);
      this.duelGain.gain.cancelScheduledValues(t);
      this.duelGain.gain.setValueAtTime(this.duelGain.gain.value, t);
      this.duelGain.gain.setTargetAtTime(m ? 0 : this.DUEL_VOL, t, 0.03);
    } catch (e) {}
  },

  ensureTheme() {
    if (!(this.themeBuf && Sfx.ctx && this.themeGain) || this.themeSrc) return;
    try {
      const src = Sfx.ctx.createBufferSource();
      src.buffer = this.themeBuf;
      src.loop = true;                       // boucle complète (74 s) sur le menu et le combat
      src.connect(this.themeGain);
      src.start(0, 0);
      this.themeSrc = src;
    } catch (e) { /* audio indisponible */ }
  },

  stopTheme(fade) {
    if (!this.themeSrc) return;
    const src = this.themeSrc, g = this.themeGain;
    this.themeSrc = null;
    const d = fade || 0.15;
    try {
      const t = Sfx.ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0.0001, t + d);
      src.stop(t + d + 0.05);
      setTimeout(() => { try { g.gain.value = Sfx.muted ? 0 : this.THEME_VOL; } catch (e) {} }, (d + 0.1) * 1000);
    } catch (e) { /* déjà arrêtée */ }
  },

  playDuel() {
    try {
      if (this.duelSrc) { try { this.duelSrc.stop(); } catch (e) {} this.duelSrc = null; }
      this.stopTheme(0.2);   // le fond sonore s'efface le temps du COMBO
      this.boom();           // BOOM 8-bit pile sur la coupure de la première musique
      if (!(this.duelBuf && Sfx.ctx && this.duelGain)) return;   // pas de piste : duel sur le chiptune
      const src = Sfx.ctx.createBufferSource();
      src.buffer = this.duelBuf;
      src.loop = true;
      src.loopStart = DUEL_MUSIC_START;                       // temps fort de la piste (2,000 s)
      src.loopEnd = DUEL_MUSIC_START + DUEL_LOOP_SECONDS;     // boucle de 32 temps pile : jamais de dérive
      src.connect(this.duelGain);
      src.start(0, DUEL_MUSIC_START);
      this.duelSrc = src;
      // Transition : volume 0 → 100 % en 1 s pile (respecte le mode muet), puis le duel démarre
      const t = Sfx.ctx.currentTime;
      const g = this.duelGain.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(Sfx.muted ? 0 : this.DUEL_VOL, t + 1.0);
    } catch (e) { /* audio indisponible */ }
  },

  boom() {
    if (Sfx.muted || !Sfx.ctx) return;
    try {
      if (this.boomBuf) {
        const src = Sfx.ctx.createBufferSource();
        src.buffer = this.boomBuf;
        const g = Sfx.ctx.createGain();
        g.gain.value = 1.0;   // le MP3 culmine à −1,1 dB : plein volume, zéro écrêtage
        src.connect(g);
        g.connect(Sfx.ctx.destination);
        src.start(0);
      } else {
        Sfx.explosion();      // secours : boum chiptune généré à la volée (art.js)
      }
    } catch (e) { /* audio indisponible */ }
  },

  /* VITESSE du combo : après 10 s, la musique (et les flèches) accélèrent
     progressivement — le playbackRate suit la vitesse du rythme à chaque pas
     de simulation. Sans effet si la piste n'est pas chargée. */
  setDuelRate(r) {
    if (!this.duelSrc) return;
    try { this.duelSrc.playbackRate.value = r; } catch (e) { /* déjà arrêtée */ }
  },

  stopDuel() {
    if (this.duelSrc) {
      const src = this.duelSrc;
      this.duelSrc = null;
      try {
        // courte descente (0,3 s) pour éviter la coupe brutale à la fin du combo
        const t = Sfx.ctx.currentTime;
        const g = this.duelGain.gain;
        g.cancelScheduledValues(t);
        g.setValueAtTime(g.value, t);
        g.linearRampToValueAtTime(0, t + 0.3);
        src.stop(t + 0.35);
        setTimeout(() => {
          try {
            if (!this.duelSrc) this.duelGain.gain.value = Sfx.muted ? 0 : this.DUEL_VOL;
          } catch (e) {}
        }, 450);
      } catch (e) { try { src.stop(); } catch (e2) {} }
    }
    this.ensureTheme();   // le fond sonore reprend dès la fin du combo
  }
};
