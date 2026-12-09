# PARALLEL WORLDS

Platform-fighter 2D en **pixel art**, inspiré de Brawlhalla, 100 % web et sans installation.
Menu de jeu, mode solo contre l'IA et **multijoueur en ligne** (P2P via WebRTC/PeerJS) —
tout tourne directement dans le navigateur depuis GitHub Pages.

## Jouer

Ouvre simplement : **https://melenng33k.github.io/Parallel-Worlds/**

- **Compte** : au lancement, crée un compte (pseudo + **code à 4 chiffres**) ou connecte-toi.
  Ta collection, tes pièces et tes stats sont sauvegardées sur cet appareil (localStorage).
- **Solo** : affronte 1 à 3 IA (tu choisis le nombre) avec le personnage de ton inventaire.
- **Combat en ligne** : un joueur clique "Créer un salon" (jusqu'à 4 joueurs) et
  partage le code à 5 caractères, les autres le saisissent dans "Rejoindre". La connexion
  est directe entre les navigateurs (P2P). Chacun choisit son personnage **parmi ceux qu'il
  possède**.
- **Monde Lumineux / Monde Sombre** : change l'ambiance de l'arène.

## Commandes (clavier)

| Action | Touches |
|---|---|
| Déplacement | Flèches gauche/droite — ou Q/D (ZQSD) / A/D (QWERTY) |
| Saut + double saut | Flèche haut / Z / W / Espace |
| Plongée / descendre d'une plateforme | Flèche bas / S |
| Attaque rapide | J |
| Attaque spéciale (charge ~0,6 s, déplacement très réduit pendant la charge) | K |
| Parade (protège **toutes** les directions, jauge de garde allongée) | L (maintenir) |
| Combo de rythme (déclenché par une spéciale bloquée) | Flèches / ZQSD-WASD sur le tempo |
| Pause (solo) | Échap |
| Son on/off | M |

**Attaques à distance selon le personnage** : PRISME / VORTEX / ÉCLIPSE tirent une
**onde** (J) et un **laser** plein écran (K) · ORION une **flèche d'énergie** (J) ·
**KOJO** un **orbe rouge explosif** (J) et un **orbe maudit violet** (K).

## Mobile (boutons tactiles)

Au premier lancement, le jeu demande **l'appareil** : `PC — CLAVIER` ou
`MOBILE — BOUTONS TACTILES` (le choix est mémorisé, et le bouton `APPAREIL` du
menu permet de le changer à tout moment).

En mode mobile, des boutons apparaissent pendant le combat :

- **Croix directionnelle** (à gauche) : déplacement ◀ ▶, saut ▲ (maintenu =
  saut à hauteur variable), plongée ▼ — ces mêmes flèches servent aussi au
  **combo de rythme** quand une spéciale est parée.
- **Actions** (à droite) : `ATK` attaque rapide (J), `SPÉ` spéciale chargée (K),
  `DEF` parade maintenue (L).
- **Pause** et **Son** : mêmes effets que Échap et M (pause en solo).

Disposition : en **portrait**, la barre de boutons passe sous le canvas (rien ne
masque l'action) ; en **paysage**, les boutons se superposent, semi-transparents,
aux coins de l'écran. Les boutons écrivent les mêmes codes de touches que le
clavier dans le jeu : aucune règle de gameplay n'est dupliquée.

## Règles

- 3 vies par joueur. Chaque coup inflige des dégâts en % : plus ton pourcentage est haut,
  plus tu voles loin. Sors de l'arène = KO.
- La parade protège désormais **toutes les directions** (face, dos, dessus, dessous) et sa
  jauge dure plus longtemps ; si elle se vide quand même, ta garde se brise et tu es étourdi.
- **L'attaque spéciale est mortelle** : si elle touche un joueur qui ne parde pas, il est
  éliminé **instantanément** (exception : l'orbe maudit de KOJO, qui maudit au lieu de tuer).
- **KOJO, le dieu déchu — les orbes divins** :
  - **J — orbe rouge explosif** : bombe filante qui **explose en zone** (au contact, sur un
    ennemi ou en fin de course) : dégâts et **souffle radial qui propulse** tous les
    ennemis dans le rayon — parfait pour éjecter quelqu'un de l'arène.
  - **K — orbe maudit** : la victime passe à **400 % pendant 3 s** — n'importe quel coup
    l'envoie voler ! Ses vrais dégâts s'accumulent « sous » la malédiction et reviennent à
    la fin du sort. **Parade (L) le bloque net** : pas de malédiction.
- **Le combo de rythme** : si la spéciale est bloquée par une parade, le temps s'arrête
  et un duel de rythme commence, avec une **transition sonore** : une **explosion 8-bit**
  frappe pile sur la coupure du fond sonore, puis la musique du duel **monte de 0 à 100 %
  en 1 seconde** pendant que le temps est gelé, et le duel démarre sur la musique dédiée
  (120 BPM). Des flèches (haut / bas / gauche / droite) convergent vers leur cible depuis
  les quatre directions : appuie sur la touche pile quand la flèche se superpose à sa
  cible, **sur le rythme**.
  - **Présentation cinématique** : **aucun fond noir** — le monde reste visible et la caméra
    **zoome sur les deux duellistes** (moitié gauche de l'écran, travelling d'entrée) pendant
    que le jeu de flèches occupe la **moitié droite**, avec cadre doré, anneaux qui pulsent
    sur chaque temps, traînées derrière les flèches, jugements qui rebondissent et
    **compteur de combo (x2, x3…)** — la note du `duelHit` **monte avec l'enchaînement**.
  - **Les duellistes se battent en direct** : chaque touche réussie lance une
    **onde de choc jaune** (telle une frappe) de ton personnage vers son ennemi, qui
    encaisse et grimace ; chaque **erreur** fait **reculer** ton personnage qui prend
    **+20 %** avec une **onde de choc rouge**.
  - **Retour visuel** : un **PARFAIT** fait gicler une gerbe d'étincelles jaunes depuis la
    touche réussie avec un **gros camera shake** ; un **BIEN** produit une petite gerbe
    d'étincelles, sans tremblement.
  - **Plus de limite de 10 secondes** : le combo dure jusqu'à ce que l'un des deux
    duellistes ait cumulé **3 ERREURS** (pips d'erreurs visibles en haut de la zone de
    flèches). **Au-delà de 10 s, la vitesse augmente progressivement** — la musique ET
    les flèches accélèrent ensemble (indicateur « VITESSE ×N »), jusqu'à la faute.
  - **Plus de one-shot** : le perdant du combo encaisse simplement **+100 %** (projection
    violente, mais pas d'élimination directe — s'il sort de l'arène ensuite, le KO est
    crédité au vainqueur du combo).
  - Égalité d'erreurs au moment de la fin : avantage au défenseur.
  - **Duel privé** : seuls les deux joueurs du combo voient l'écran du duel (annonces
    réseau envoyées uniquement à eux deux). Les autres reçoivent une bannière
    « DUEL EN COURS : Px vs Py », continuent de jouer, et voient la projection finale.
    En solo, un duel déclenché entre deux IA se joue en arrière-plan de la même façon.
- Plateformes fines : appuie sur Bas pour descendre.

## Compte, pièces et GACHA

- **Compte local** : pseudo + code à 4 chiffres (jamais stocké en clair). La session
  persiste : en relançant la page tu es reconnecté automatiquement. Bouton
  **DÉCONNEXION** pour changer de compte.
- **Inventaire** : tu commences avec **NOVA** seulement. Les cartes de personnage des
  lobbys (solo et en ligne) affichent les personnages verrouillés en gris — impossible
  de les sélectionner.
- **Pièces** : chaque KO attribué rapporte **1 pièce** (compteur doré en haut au centre
  en combat, effet « +1 » au point du KO). Les KO d'IA contre IA ne rapportent rien ;
  en ligne, seul le joueur crédité du KO (dernier agresseur) gagne la pièce — **le KO est
  signé par la machine de la victime** : hôte ou invité, à distance (onde, flèche, laser,
  orbe) ou au corps à corps, le kill est bien crédité sur la machine du tueur.
- **GACHA — Invocation stellaire** : **10 pièces = 1 invocation**, tirage pondéré par
  rareté. Doublon = **8 pièces rendues**... ou **JACKPOT** : chaque doublon a
  **5 % de chance d'offrir un des 3 skins du personnage** tiré (à la place de la
  compensation). Les taux exacts sont affichés dans le panneau.
- **SKINS — 3 familles pour CHAQUE personnage** : MALÉFIQUE, CÉLESTE et NOËL.
  Le skin change le look **et les effets d'attaque** :
  - **MALÉFIQUE** : cornes, ailes de démon battantes, flammèches qui s'élèvent —
    palette de braise sombre. Ondes et lasers rouge braise, et l'orbe de KOJO
    devient une **bombe de sang** ; l'orbe maudit une **sphère de sang** pourpre.
  - **CÉLESTE** : auréole dorée qui oscille, ailes d'ange de plumes, étincelles —
    palette d'azur et de blanc. Ondes et lasers bleu clair, orbe de KOJO en
    **orbe de lumière** dorée, orbe maudit en **givre divin**.
  - **NOËL** : sapin de Noël vivant — étoile dorée au sommet, ampoules qui
    clignotent sur le torse, guirlande et neige. Ondes et lasers vert de pin,
    orbe de KOJO en **cadeau explosif** (paquet, ruban doré, noeud rouge) et
    orbe maudit en **boule de Noël** rayée rouge et blanc.
  Déblocage : **5 % de chance sur chaque doublon gacha** (le skin remplace la
  compensation de 8 pièces ; s'il te manque plusieurs skins, le tirage en
  choisit un au hasard). **NOVA**, hors gacha, gagne les siens **par exploits de
  KO : 15 / 30 / 60 KO** (annoncés en combat au moment exact du seuil). Le skin
  gagné s'équipe automatiquement et se change librement dans l'inventaire
  (boutons BASE / DÉMON / ANGE / NOËL sur chaque carte ; les verrouillés
  affichent « 5 % » — ou les KO restants pour NOVA). Les skins restent liés aux
  doublons et aux exploits (le mode admin donne les personnages, pas les skins).
- **KOJO, les images fournies** : la pose « mains dans les poches » (manteau bleu) est le
  sprite de base du jeu ; la pose « chevelure hérissée » sert le skin MALÉFIQUE.
  Chacune est rendue de face (menus) et en **vue de côté générée** pour le jeu, avec de
  vraies animations multi-frames : les bras, les jambes et les cheveux bougent dans
  chaque état (course, saut, chute, attaque, spéciale, parade, touché). Les skins
  teintent le sprite (multiplication pixel : braise, azur ou vert de pin) et lui
  ajoutent cornes, auréole ou étoile. Ses **orbes jumeaux et éclairs** suivent
  aussi la palette du skin, et l'**aura de malédiction** prend les couleurs du
  skin du KOJO lanceur (la jauge « 400 % » du maudit change avec elle).
- **IA à la force de leur personnage** : chaque IA est skillée selon SON personnage
  (KOJO et ÉCLIPSE réagissent vite, parade souvent et décoiffent le combo ; TITAN reste
  plus lent et bourrin) — en combat comme en précision sur les flèches du combo.
- **Stats** : KO, invocations et victoires sont comptées par compte (panneau Inventaire).
- En solo, les IA tirent leurs personnages **parmi ton inventaire** : elles grandissent
  avec ta collection.

## Mode admin

- Un bouton **ADMIN** (barre de compte du menu principal) ouvre le panneau du mode admin.
- Le **code administrateur** (4 chiffres, réservé au développeur) débloque le compte
  **une seule fois** : ensuite, le mode s'**active** et se **désactive** librement depuis
  le panneau, sans jamais retaper le code.
- **Mode actif** : les **9 personnages du jeu** (NOVA + les 8 gacha, ÉCLIPSE et KOJO
  inclus) sont sélectionnables partout — solo, salon en ligne et inventaire (étiquette
  dorée « ADMIN » sur les persos non possédés réellement). Badge doré « MODE ADMIN »
  dans la barre de compte.
- L'économie est intacte : pièces, taux de gacha et stats ne changent pas. Le déblocage
  admin est mémorisé par compte (localStorage) ; la désactivation restaure ta collection.

## Personnages (9)

Ordre = rareté ET puissance croissantes — **plus un perso est rare, plus il est fort**,
et pas seulement via son IA : les dégâts infligés grimpent de **-10 % (TITAN) à
+45 % (KOJO)** et dopent TOUT (corps à corps, onde, laser, orbes et malédiction),
les rares **frappent et chargent plus vite** et **encaissent mieux**. Chaque perso
garde UNE signature hors catégorie — VOLT le sprint, GAÏA la carapace, VORTEX la
portée pas chère — mais il paie partout ailleurs : la puissance TOTALE suit toujours
la rareté. La note de puissance s'affiche **en étoiles (1 à 8)** sur les cartes.
Les 8 persos gacha se gagnent **uniquement** à la gacha. VORTEX et PRISME ont échangé
leurs places : VORTEX est le caster commun fragile, PRISME le LÉGENDAIRE blindé.

| Perso | Rareté (taux gacha) | Puissance | Particularités |
|---|---|---|---|
| **NOVA** | Départ | ★★★ | Polyvalent, aucune faiblesse ni force extrême (référence des dégâts). |
| **TITAN** | Commun (27 %) | ★ | Le moins rare et le plus faible : **-10 % de dégâts**, lent partout, IA naïve. Sa seule fierté : encaisser un peu mieux que NOVA. |
| **VORTEX** | Commun (23 %) | ★★ | Caster accessible : onde (J) + laser plein écran (K), mais **-4 % de dégâts** et canon de verre (**+42 % de dégâts encaissés**). |
| **VOLT** | Rare (17 %) | ★★★ | **Le sprinter** : la course la plus rapide du jeu (même les DIVIN ne le rattrapent pas), frappe et charge vite, +4 % de dégâts. |
| **ORION** | Épique (13 %) | ★★★★ | Flèche d'énergie à distance (J, courte portée mais rapide) et **spéciale écrasante au corps à corps** (K), **+14 % de dégâts**. |
| **GAÏA** | Mythique (9 %) | ★★★★★ | La signature « carapace » : **-38 % de dégâts encaissés** (la meilleure du jeu) et **+24 % de dégâts**. |
| **PRISME** | Légendaire (6 %) | ★★★★★★ | **Onde qui traverse l'écran** (J) + **laser renforcé** (K), **+32 % de dégâts**, rapide et résistant. |
| **ÉCLIPSE** | Divin (3 %) | ★★★★★★★ | Onde dévorante (×1,35), laser annihilateur (×1,2), **+40 % de dégâts**, charge ultra-rapide. |
| **KOJO** | Divin (2 %) | ★★★★★★★★ | **Orbe rouge** qui explose en zone (J) + **orbe maudit** qui fige l'ennemi à **400 % pendant 3 s** (K). La carte la plus rare — et la plus forte : **+45 % de dégâts sur TOUT** (orbes et malédiction compris), frappe et charge le plus vite du jeu, presque aussi rapide que VOLT. |

## Rendu (refonte visuelle)

Toujours du **pixel art procédural** (aucune image externe), mais beaucoup plus riche :

- **Ciel dégradé tramé** (dithering 2 px), soleil à halo et rayons / lune à cratères,
  **montagnes enneigées**, collines et **arbres** (Monde Lumineux), **château en silhouette**
  avec fenêtres allumées et brouillard (Monde Sombre). Les décors statiques sont
  **pré-rendus une fois par thème** dans des canvas hors écran : une seule `drawImage` par
  frame, aucun coût par pixel.
- **Vie ambiante** : nuages en deux couches, oiseaux (lumineux) / chauves-souris et
  étoile filante (sombre), pollen doré ou cendres, herbe qui ondule, fleurs, cristaux qui
  pulsent sous les plateformes.
- **Impacts juteux** : étoile à 4 branches sur chaque coup, déflagration en rayons,
  **dégâts flottants « +6 % »**, onde de choc au sol sur les grosses chutes et le double
  saut, poussière de course, **micro-gel d'impact** (hit-stop, solo uniquement — jamais en
  ligne pour préserver le netcode) et **confettis de KO**.
- **Combattants expressifs** : ombrage 2 tons, reflets dans les cheveux, écharpe en
  4 segments qui ondule, écrasement à la réception, aura de charge avec particules qui
  convergent, étincelles d'invulnérabilité et étoiles d'étourdissement. **Chaque personnage
  a sa silhouette signature** : antenne-foudre de VOLT, chapeau de VORTEX, couronne de
  GAÏA, cape et couronne d'éclipse d'ÉCLIPSE, **le sprite image de KOJO (celle fournie par
  le joueur) en VRAIE animation multi-frames** — chevelure d'argent et bas du manteau qui
  ondulent à l'arrêt, jambes en ciseaux et rebond du corps à la course, flexion arrière
  puis propulsion avant à l'attaque, rassemblement puis libération montante en spéciale,
  accroupissement pulsé à la charge : chaque frame est dérivée de l'image originale par
  découpage par lignes (personnage jamais redessiné), rendu réduit au gabarit des autres
  combattants (~28 px), entouré d'éclairs violets/cyan et suivi de ses orbes
  jumeaux rouge/violet (et l'**aura violette** qui crépite sur sa victime
  maudite à 400 %)… Les 3 mascottes du menu montrent tes personnages possédés.
- **HUD avec portraits pixel** (une variante de visage par personnage), pourcentages qui
  « pop » quand ils montent, vies en **cristaux**, jauge de garde qui clignote en rouge
  sous 30 %, **pièce dorée + total** en haut au centre.
- **Combo de rythme encore plus lisible** : cible et flèches sur la **moitié droite**
  (séparation dorée et coins, léger dégradé de lisibilité — le monde et les duellistes
  restent visibles à gauche en zoom), **pips d'erreurs** (3 par duelliste), jugements qui
  rebondissent, **compteur de combo (x2, x3…)** et indicateur **« VITESSE ×N »** qui
  s'illumine pendant l'accélération — et la note du `duelHit` **monte avec
  l'enchaînement**.

## Technique

- HTML5 / Canvas 480x270 (upscale "pixelated"), JavaScript vanilla, aucun build.
- Pixel art généré procéduralement (aucune image externe), **sauf KOJO** : le personnage
  provient des deux images pixel art fournies par le joueur (base « mains dans les
  poches » et pose « chevelure hérissée » pour le skin MALÉFIQUE), intégrées en base64
  dans `js/kojo.js` — module autonome chargé après `art.js` qui surcharge proprement le
  rendu KOJO. Au chargement, `buildKojoFramesFrom()` décline chaque image en frames par
  découpage par lignes (ondulation de la chevelure et du manteau, ciseaux de jambes à la
  course, inclinaisons d'attaque/spéciale, accroupissement de charge et de parade) — chaque
  frame n'est qu'un décalage géométrique de l'original, jamais un redessin ; le rendu est
  réduit au gabarit des autres combattants (~28 px). Les **vues de côté** (17 frames :
  course, saut, chute, attaque, spéciale, parade, touché) sont dessinées dans la palette du
  skin d'origine et **recolorées pixel par pixel** (`kojoRecolor`) pour la version de base.
  Les skins (`js/skins.js`) **teintent** ensuite chaque frame par multiplication canvas
  (`kojoTintCv` : braise, azur ou vert de pin) et lui ajoutent les décorations (cornes,
  ailes de démon, auréole, ailes d'ange, étoile, guirlandes, neige) autour du sprite.
  Un corps procédural de secours assure le rendu avant le chargement et hors navigateur (tests).
- **Compte & sauvegarde** : `js/account.js` — comptes dans `localStorage`
  (`pw_accounts_v1`), session (`pw_session_v1`), code PIN haché (FNV-1a, jamais en clair),
  économie (pièces, tirage pondéré exactement conforme aux taux affichés, remboursement
  des doublons, **jackpot de skin à 5 % sur les doublons**, exploits de KO pour les skins
  NOVA). Sans serveur : la sauvegarde est locale à l'appareil, comme une
  sauvegarde de jeu console. La dépendance `PWA` est chargée avant `main.js` et le moteur
  y accède de façon défensive (`typeof PWA !== 'undefined'`).
- **KOJO, orbes et malédiction** : l'orbe rouge (`ORB_*`) vole jusqu'à 88 px puis
  **détonne en zone** (rayon 27 px) : dégâts + recul radial pour tous les ennemis dans le
  souffle (`detonate`). L'orbe maudit (`CURSE_*`) file jusqu'à 116 px et, s'il touche, la
  victime affiche **400 % pendant 180 cadres (3 s)** : ses vrais dégâts sont mis de côté
  (`curseSave`), chaque coup reçu s'y accumule, et tout revient à la fin du sort — la
  malédiction n'ajoute donc pas de vrais dégâts, elle rend la victime ultra sensible au
  moindre coup. Bloqué par la parade : rien du tout. En ligne, les orbes adverses
  détonnent en visuel pur et les dégâts réels arrivent par messages `hit` signés.
- **Attribution des pièces en ligne** : chaque source de dégâts (mêlée, onde, flèche,
  laser, orbe, souffle d'explosion) mémorise `lastHitBy` chez l'attaquant ET chez la
  victime ; au KO, la **machine de la victime signe le message** (`ko` avec `hb`) et la
  machine du tueur crédite la pièce même si le KO a eu lieu chez l'adversaire — c'est ce
  qui corrigeait le bug « mon ami me tue et ne gagne pas de pièces ». Repli compatible :
  sans signature, l'attaquant se fie à sa propre mémoire.
- Sons chiptune générés via Web Audio API ; **deux musiques instrumentales de Pink Sound
  (Pixabay)** servies en MP3 dans `js/` (à côté du code du jeu) et décodées par le navigateur
  (Web Audio) :
  - `js/theme.mp3` — « Speed of Infinity » : fond sonore en boucle (74 s) sur le menu
    et le combat normal ;
  - `js/duel.mp3` — « Phantom Overdrive » : musique dédiée du combo de rythme (BPM
    analysé = 120.00 pile ; le jeu démarre l'extrait sur un temps fort à 2 s et boucle sur
    32 temps exactement, pour que les flèches tombent pile sur les temps). Au déclenchement
    du combo, elle monte de 0 à 100 % en 1 s (et redescend en 0,3 s à la fin).
  Les deux MP3 sont déposés tels quels dans le dépôt (vérifiés par ffprobe : durées
  74,32 s et 25,31 s) puis servis par GitHub Pages.
  Fallback si un fichier manque : métronome chiptune pour le duel, silence pour le fond sonore.
- **Explosion 8-bit** : au déclenchement du duel, le bruit d'explosion `eplosion8bit.mp3`
  (0,47 s, déposé à la racine du dépôt) frappe à plein volume sur la coupure du fond sonore,
  juste avant la montée de la musique du duel. Si le fichier manque, un boum chiptune
  équivalent (bruit bitcrushé + carré grave) est synthétisé à la volée par `Sfx.explosion()`.
- **Étincelles et ondes du combo** : chaque touche réussie fait gicler des étincelles
  jaunes (`duelSparks`) depuis la flèche visée — gerbe de 22 particules (pixels 3x3,
  vie ~0,5 s, gravité légère) + **camera shake** d'amplitude 16 sur un **PARFAIT**, petite
  gerbe de 8 particules sans shake sur un **BIEN** — et une **onde de choc jaune**
  (`duelwave`) file du duelliste vers son ennemi (`duelStrike`). Chaque **erreur** fait
  reculer le fautif, lui inflige **+20 %** et déclenche un **anneau rouge** (`ring` variante
  `red`) + déflagration + dégâts flottants (`duelFail`). Les particules vivent dans l'état
  du duel et `drawDuelUI` applique le tremblement via `this.shake` (déjà atténué par
  `render()`).
- **Le combo accélère** : `duelSpeedAt(t)` donne la vitesse (x1 jusqu'à 10 s, puis
  +7 %/s). Les temps des notes sont **pré-calculés** par cette formule déterministe
  (même graine = mêmes temps sur les deux machines en ligne) et la **musique suit** :
  `Music.setDuelRate()` ajuste le `playbackRate` de la piste à chaque pas de simulation.
  La fin arrive dès que quelqu'un cumule **3 erreurs** (`DUEL_MAX_ERR`) — plafond de
  sécurité à 50 s si personne ne faute, et le perdant prend **+100 %** (`applyDuelEnd`)
  au lieu d'un one-shot.
- Le combo de rythme est synchronisé en ligne : le défenseur tire la graine (seed), les deux
  machines génèrent la même séquence de flèches (temps pré-calculés par la formule
  d'accélération — déterministes), puis échangent leurs compteurs d'erreurs (`duelres` dès
  qu'un côté cumule ses 3 fautes — l'autre machine interrompt son combo à la réception)
  pour désigner le gagnant de façon identique des deux côtés. L'annonce du duel
  (`duel`) est envoyée **en privé** aux deux protagonistes (`sendTo`) et un simple avis
  public (`dueln`) prévient les spectateurs.
- **Version mobile** : écran de choix de l'appareil au démarrage (PC ou MOBILE, mémorisé
  via `pw_device_v1`, bouton `APPAREIL` du menu pour changer) ; en mode mobile, boutons
  tactiles (`js/touch.js`) qui injectent les mêmes codes de touches que le clavier —
  croix directionnelle + ATK (J) / SPÉ (K) / DEF (L) + pause et son — affichés en barre
  sous le canvas en portrait et superposés aux coins en paysage ; le combo de rythme se
  joue avec les mêmes flèches tactiles.
- **Menu mobile plein écran** : en mode mobile, chaque panneau (menu, connexion, choix de
  l'appareil) devient `position: fixed` et couvre tout l'écran au lieu de la seule bande
  du canvas ; polices, boutons (~52 px) et cartes de personnages agrandis pour le doigt.
  Tous les textes de l'interface ont été raccourcis au maximum (aides sur une ligne,
  boutons d'un mot, descriptions de personnages en quelques mots).
- Multijoueur : WebRTC P2P avec signalisation PeerJS (serveur public gratuit) ;
  les échanges de jeu transitent en direct entre les navigateurs.
- Déploiement : GitHub Pages sert la branche `main` directement (dossier racine), sans build —
  chaque push sur `main` est en ligne en 1 à 2 minutes.

### Si la page affiche 404

1. Attends 1 à 2 minutes après le dernier push (GitHub Pages reconstruit le site à chaque push).
2. Vérifie **Settings -> Pages** : la source doit être « Deploy from a branch », branche `main`,
   dossier `/ (root)`.

### Si la musique ne se lance pas

1. Le navigateur ne démarre l'audio qu'après le premier appui de touche ou clic (politique
   d'autoplay) ; touche **M** pour couper / rétablir le son.
2. Vérifie que `js/theme.mp3` et `js/duel.mp3` existent dans le dépôt (ils y sont, à côté
   du code du jeu).
3. À défaut, dépose simplement les deux MP3 dans `js/` (**Add file -> Upload files**) :
   le jeu les charge automatiquement au coup d'après.
