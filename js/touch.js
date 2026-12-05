'use strict';
/* Parallel Worlds — contrôles tactiles (mode MOBILE)
   Les boutons à l'écran n'ajoutent AUCUNE logique de jeu : ils écrivent les
   mêmes codes de touches que le clavier directement dans game.keys (touches
   maintenues) et game.edges (fronts montants consommés par buildInput() et par
   le combo de rythme updateDuel()). Résultat : déplacement, saut à hauteur
   variable, parade, attaques ET flèches du combo fonctionnent à l'identique,
   sans dupliquer une seule règle de gameplay. */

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
