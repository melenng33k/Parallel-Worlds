'use strict';
/* Parallel Worlds — contrôles tactiles (mode MOBILE)
   Les boutons à l'écran n'ajoutent AUCUNE logique de jeu : ils écrivent les
   mêmes codes de touches que le clavier directement dans game.keys (touches
   maintenues) et game.edges (fronts montants consommés par buildInput() et par
   le combo de rythme updateDuel()). Résultat : déplacement, saut à hauteur
   variable, parade, attaques ET flèches du combo fonctionnent à l'identique,
   sans dupliquer une seule règle de gameplay.

   Haptics — petites vibrations via l'API Vibration du navigateur, uniquement
   en mode MOBILE et si l'appareil en est capable (iOS/Safari ne l'implémente
   pas → no-op silencieux, rien ne casse). Chaque événement de jeu a son
   propre petit motif : tap des boutons, coup reçu, PARFAIT, erreur, KO... */

const Haptics = (() => {
  const supported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  let enabled = true;

  /* le mode est posé par main.js (let isMobile) : typeof + try/catch pour
     rester inoffensif même avant l'évaluation de main.js (zone morte TDZ) */
  function mobileOn() {
    try { return typeof isMobile !== 'undefined' && isMobile; } catch (e) { return false; }
  }

  function buzz(p) {
    if (!supported || !enabled || !mobileOn()) return;
    if (typeof document !== 'undefined' && document.hidden) return;   // rien en arrière-plan
    try { navigator.vibrate(p); } catch (e) {}
  }

  return {
    /* nombre = durée du tap (ms) · tableau = [vibre, pause, vibre, ...] (ms) */
    tap()         { buzz(10); },                              // bouton tactile pressé
    hit()         { buzz(15); },                              // coup donné / touche « BIEN » du combo
    perfect()     { buzz([12, 40, 26]); },                    // PARFAIT : double pulsation
    alert()       { buzz([18, 70, 18]); },                    // début d'un combo de rythme
    miss()        { buzz([30, 40, 30]); },                    // erreur de combo / combo perdu
    hurt(big)     { buzz(big ? [20, 30, 60] : 35); },         // coup reçu (plus fort sur une spéciale)
    block()       { buzz([8, 30, 8]); },                      // parade
    kill()        { buzz([20, 60, 90]); },                    // KO infligé
    death()       { buzz([70, 50, 70, 50, 140]); },           // KO subi
    win()         { buzz([30, 60, 30, 60, 30, 60, 150]); },   // victoire du match
    lose()        { buzz([150, 70, 150]); },                  // défaite
    setEnabled(v) { enabled = !!v; },
    get enabled()   { return enabled; },
    get supported() { return supported; }
  };
})();

const TouchUI = (() => {
  let built = false;
  let visible = null;

  function build() {
    if (built) return;
    built = true;
    const ctl = document.getElementById('touchControls');
    const btns = ctl.querySelectorAll('.tBtn[data-k]');
    for (const b of btns) {
      const k = b.getAttribute('data-k');
      const hold = b.getAttribute('data-hold') === '1';   // maintenu (direction, DEF, saut)
      const down = (e) => {
        e.preventDefault();
        Sfx.ensure();                 // débloque l'audio au premier contact tactile
        Haptics.tap();                // petit retour physique à chaque bouton
        /* capture explicite du pointeur : si le pouce dérive de quelques
           pixels hors du bouton pendant l'appui, le bouton reste pressé
           (sinon certains navigateurs émettent pointerleave et lâchent la
           touche en plein déplacement). Try/catch : jamais bloquant. */
        try { b.setPointerCapture(e.pointerId); } catch (err) {}
        b.classList.add('on');
        if (hold) game.keys[k] = true;
        game.edges[k] = true;         // consommé au prochain pas de simulation
      };
      const up = (e) => {
        if (e) e.preventDefault();
        b.classList.remove('on');
        game.keys[k] = false;
      };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);   // le doigt glisse hors du bouton
      b.addEventListener('contextmenu', (e) => e.preventDefault());   // appui long
      /* anti double-tap / scroll : le doigt ne bouge jamais la page depuis un bouton */
      b.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
      b.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    }
  }

  return {
    /* affiché uniquement pendant un combat (piloté par la boucle de main.js) */
    setVisible(on) {
      if (on === visible) return;
      visible = on;
      build();
      document.getElementById('touchControls').classList.toggle('hidden', !on);
    }
  };
})();
