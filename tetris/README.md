# Tetris — interface personnalisée basée sur Mainsail

Ce dépôt est une copie (fork) de [Mainsail](https://github.com/mainsail-crew/mainsail).
On y ajoute la mise en page « Tetris » validée le 13/12/2026, sans retirer aucune fonction de Mainsail.

## Maquette validée

- Canevas en ligne : https://claude.ai/artifact/6sD4qQ8KT9Lcy6efmfsZmX (page « Version finale », planche 07)
- Copie dans ce dépôt : `tetris/maquette/` (le `.dc.html` est la planche, `logique-maquette.js` sa logique,
  `generer-maquette.py` le générateur)

### Ce qui est validé

- **Accueil « orbite »** : sphère mate et granuleuse au centre (progression), anneau jaune, 4 cartes autour
  (Buse, Plateau, T0, T1). En pause : sphère et anneau orange.
- **Style** : fond dégradé sombre → gris chaud, brume claire, grain ; objet géométrique 3D flou (cage
  d'hexagones + cube) qui voyage dans tout le fond, avance (plus grand, plus net) et recule (plus petit, flou).
  Jaune acide `#D4FF00` en accent, blanc cassé `#F0EEE3` (remplacés le 17/12/2026 par la couleur sodium, voir étape 5). Titres Big Shoulders Display, chiffres Doto
  (points ronds et fins : `wght` ≈ 520, `ROND` 100), libellés JetBrains Mono, texte Urbanist.
- **Dégradé de température** : ardoise `#5B6B8C` → sauge `#A7B89A` → jaune `#D4FF00` → orange `#FF8A1F`.
- **Dock en bas** : Accueil, Impression, Chauffe, Outils & filament, Plateau, Entretien, Fichiers, Machine,
  Courbes, Console (+ bouton Personnaliser). Chaque rubrique ouvre un panneau avec ses sous-menus à gauche.
- **Réglages en cours d'impression** par curseurs (vitesse M220, débit M221, ventilateur M106, buse M104,
  plateau M140) + décalage Z (pas 0,005 / 0,01 / 0,025 / 0,05, remise à zéro, Z_OFFSET_APPLY_PROBE).
- **Courbes** : buse & plateau (+ consignes en pointillés), cartes SKR / Pi ; périodes 10 min, 30 min, 1 h,
  depuis le début ; survol = valeurs ; légende cliquable.
- **Rubriques détachables** : ↗ détache dans le fond (incrustée, sans cadre, halo sans bord), ⠿ glisse,
  ⤧ emplacement suivant, ↙ retour au dock, × masque. Jamais de chevauchement (la rubrique s'écarte vers la
  place libre la plus proche, en évitant la sphère, les cartes et le dock). Disposition à mémoriser côté
  imprimante (base de données Moonraker).
- **Garde-fous pendant l'impression** : G28, maillage, palpage, nettoyages, déchargement, flash et redémarrages
  refusés (boutons grisés dans la vraie version).
- **Fonctionnement identique à Mainsail** : toutes les fonctions d'origine restent accessibles
  (éditeur de config, webcam, historique, timelapse, mises à jour, macros, etc.), habillées en Tetris.

### Nouveau firmware du buffer (à venir)

- Le poids restant des bobines est prêt mais masqué tant que le firmware ne l'envoie pas : il s'affichera
  automatiquement dès que `rp2040_buffer` le publie.
- Tout champ nouveau publié par `rp2040_buffer` / `filament_tracker` s'affiche tout seul dans
  Outils & filament › Buffer ; toute nouvelle commande du buffer / tracker y devient un bouton.
- La version du firmware XIAO est comparée et une mise à jour est proposée (comme `FLASH_XIAO`).

## Étapes

Les étapes 1 à 7 décrivent l'interface d'avant (jusqu'à 2.20.0-tetris.8, branche `develop`) ; l'étape 8 la remplace.

1. ✅ Accueil, dock et panneaux branchés sur l'imprimante (13/12/2026).
2. ✅ Toutes les rubriques habillées (planche 08) : Fichiers (gestionnaire complet, visionneuse, historique &
   statistiques), Plateau › Maillage 3D, Machine › Système (Pi, services, limites, fins de course, journaux),
   mises à jour bouton par bouton, Macros (groupes, paramètres, favoris, variables), Caméra (direct, timelapse),
   Console (journal filtrable, aide). Les fenêtres Mainsail encore utilisées (éditeur, mises à jour, palpage…)
   prennent le style Tetris (`tetris-skin.css`) (14/12/2026).
3. ✅ Rubriques détachables dans le fond de l'accueil, déplaçables, 3 tailles, jamais par-dessus la sphère, les cartes,
   l'en-tête ou le dock ; « grand panneau » (la sphère passe en pastille dans l'en-tête) ; disposition gardée sur
   l'imprimante (base Moonraker, espace `tetris`, clé `layout`) (14/12/2026).
4. ✅ **Accueil organique (2.19.0-tetris.3, planche 10, 17/12/2026)** :
   - couleur « lampe à vapeur de sodium » (589 nm) : accent `#FFB01F`, cœur `#FFD27A`, ambre `#F08A00`, braise
     `#FF5E1A`, texte `#F3EBDD` ; dégradé température ardoise `#5B6B8C` → `#9A8F78` → `#FFB01F` → `#FF5E1A` ;
   - survol (ou appui long au doigt, ou ⋯) de la sphère, de la Buse, du Plateau, de T0 / T1 : les sous-menus
     sortent en pétales, reliés par un fil fin ; une bille de lumière ne parcourt le fil qu'à son apparition ;
     un pétale ouvre son sous-menu, qui monte à travers un voile (⤢ grand panneau, ↗ détacher, × fermer) ;
   - sphère = commandes : Pause / Impression, Vitesse & débit, Extrudeur, Macros, Entretien, Machine, Toolhead ;
     sphère d'état (impression, pause, terminée, erreur, hors ligne, au repos) ;
   - température réglée sur la carte : curseur glissable, double-clic sur la valeur pour la taper, courbe
     10 min quand la carte est ouverte ; plus de rubrique Chauffe ni Filament (Outils T0 / T1 à la place) ;
   - dock réduit à Fichiers, Caméra, Courbes, Historique, Console ;
   - fenêtres détachées en fondu (opaque → invisible), taille libre au coin (double-clic = taille d'origine),
     aimantées aux bords et entre elles avec lignes guides ;
   - nom de la machine en haut à gauche, renommable par un clic (même réglage que le nom d'imprimante de
     Mainsail) ; palette « / » ou Ctrl+K ; lucioles (messages fugaces) ; veilleuse après 10 min sans geste.
5. ✅ **Planche 11, partie accueil (2.19.0-tetris.6, 21/12/2026)** :
   - règle d'espace : les pétales des cartes partent vers le bord de l'écran (fil long), ceux de la sphère en deux
     arcs au-dessus et en dessous, sans toucher les cartes ; un sous-menu s'ouvre hors de la scène, contre le bord,
     relié par un seul fil ; si la place manque, la scène se réduit (jusqu'à 62 %), sinon grand panneau ;
     plus de flou : le reste baisse à 70 %, les fenêtres détachées passent en arrière-plan ;
   - chiffres en direct (F) : au survol (ou toucher) de la sphère pendant l'impression, vitesse réelle, débit
     volumique, heure de fin et temps restant au bout d'un fil, à droite de la scène ;
   - sphère : une bille fait le tour de l'anneau en 20 s pendant l'impression (arrêtée au survol) ; « ! » rouge
     sur erreur (clic = console), « ✓ » et halo vert ≈ 4 s quand une impression se termine ;
   - « Annuler » 5 s au lieu des confirmations (températures, nettoyage « garder par défaut ») ; annulation
     d'impression avec « Annuler l'impression » / « Continuer » ;
   - au doigt : cibles de 44 px ; pétales et sous-menus : 280 ms à l'aller, 160 ms au retour.
6. ✅ **Planche 11, partie réglages (2.20.0-tetris.7, 21/12/2026)** — fork remis à niveau sur Mainsail 2.20.0 :
   - carte Plateau : babystep Z en règle à glisser (molette, ↑ ↓, 1 cran = 0,005 mm, double-clic = 0) et pompe à
     vide `ssr_vacuum` (grains de lumière quand elle tourne, confirmation pour la couper en impression) ;
     Impression › Décalage Z devient Plateau › Décalage Z (garder le babystep pour les prochaines) ;
   - Machine › Mouvement et Tête › Réglages extrudeur : tableau config / en cours / nouveau, commandes SET_ affichées,
     Appliquer (avec Annuler 5 s), Revenir à la config, ligne à coller (printer.cfg ou _MATERIAUX) ;
   - Courbes : point braise quand la buse ou le plateau s'écarte de plus de 8 °C pendant plus de 10 s après avoir
     atteint sa consigne ; bouton Pause pour figer la courbe.
7. ✅ **Interface « Poussière », version 1 (planches 14 à 17, branche `tetris-poussiere`, 22/12/2026)** — remplace
   l'orbite, les pétales, le dock et les rubriques détachées :
   - une sphère de poussière lumineuse (l'avancement), quatre chiffres (buse, plateau, ventilateur, vitesse) et cinq
     rubriques en bas : Impression, Matière, Plateau, Machine, Fichiers ; un filament relie la sphère à la page
     ouverte, dont le contour est éclairé à contre-jour ; un clic dans le vide ou Échap referme ;
   - lancer une pièce : heure de fin, préchauffe, contrôle de la matière chargée ; préparation (START_PRINT) suivie
     étape par étape avec le temps restant ; erreurs expliquées en clair ; fin d'impression et refroidissement ;
   - fenêtres (caméra, courbes, relief…) gardées sur l'accueil, recherche (« / » ou Ctrl+K), G-code déposé
     n'importe où, éditeur de configuration qui garde une copie dans `sauvegardes/` avant chaque enregistrement ;
   - Machine › Système › Essentiel : lien vers Mainsail classique ;
   - version 2 : arrêter une seule pièce, file « À la suite », filament utilisé.
8. ✅ **La matière derrière le verre (planches 18 et 19, 2.20.0-tetris.10, 23/12/2026)** — des gouttes de matière en
   fusion se déplacent derrière un verre satiné (flou 50, opacité 75) : `glass.ts` (WebGL, image réduite puis floutée).
   Opacité réglable dans Machine › Système ; couleur selon l'état ; un ordinateur trop lent perd d'abord des grains,
   puis de la netteté, puis la matière.
9. ✅ **Tout l'écran (planches 20 et 21, 2.20.0-tetris.12, 24/12/2026)** — `matter.ts` : la matière se sépare en 1 à 4
   morceaux, voyage et fusionne au hasard, sur tout l'écran ; accueil plus étalé, textes de la scène réduits de 15 %
   (jamais sous 14 px) ; « Pièce retirée » efface l'impression finie (`SDCARD_RESET_FILE`) et rend la couleur sodium.
10. ✅ **Préparation et Configuration (2.20.0-tetris.13, 24/12/2026)** — l'attente du plateau est comptée à partir du
    moment où plateau puis buse tiennent leur consigne (`settledAt` dans `status.ts`), plus à partir du message « Soak » :
    Klipper évalue toute la macro avant de l'exécuter, ce message part donc au lancement. Fichiers › Configuration montre
    les vrais dossiers et permet d'exporter, dupliquer, renommer, déplacer et supprimer (copie dans `sauvegardes` avant).
11. ✅ Script d'installation (`tetris/install/install_tetris.sh`, Mainsail d'origine gardé sur le port 8080 — ou le
    premier libre parmi 8081, 8082, 8888 si la webcam occupe 8080 —, retour arrière avec `--retour`) et PDF
    détaillé pour débutant (13/12/2026).

## Où est le code

- `src/pages/Tetris.vue` : la page, sur `/`. Le tableau de bord Mainsail d'origine est sur `/dashboard`, toutes les
  autres pages Mainsail sont inchangées (lien « Tetris » en tête du menu de gauche pour revenir).
- `src/App.vue` : les routes marquées `tetris: true` s'affichent en plein écran, sans la barre latérale ni la barre du
  haut de Mainsail (les fenêtres globales — éditeur, mises à jour, palpage manuel, macros prompt — restent actives).
- `src/components/tetris/` : `stage.ts` (où chaque chose se place, sans affichage), `dust.ts` (sphère, filament et
  contours, dessinés sur un canvas), `status.ts` (état de l'impression, étapes de préparation, erreurs expliquées),
  `rubriques.ts` (la liste des rubriques, sous-menus et vues), `launch.ts` (contrôles avant de lancer), `editor.ts`
  (éditeur et sauvegardes), `buffer.ts` (T0 / T1), `helpers.ts` (couleurs, garde-fous) ; `TetrisView.vue` aiguille
  vers les vues de `views/`.
- `layout.ts` : fenêtres gardées, favoris et matières, dans la base Moonraker (espace `tetris`, clé `accueil`). La clé
  `layout` des versions précédentes n'est jamais modifiée : revenir à tetris.8 retrouve sa disposition.
- `tetris-skin.css` : habillage des fenêtres Mainsail, actif seulement sur la page Tetris.
- `src/components/mixins/tetris.ts` : accès imprimante, existence des commandes, garde-fou pendant l'impression.
- Polices embarquées (paquets `@fontsource`) : pas besoin d'internet sur le Pi.
- Les textes de Tetris sont écrits directement en français (interface personnelle, pas de traduction).

### Règles de fonctionnement

- Un bouton dont la commande n'existe pas dans la config Klipper est masqué (avec la liste des commandes absentes).
- Pendant une impression, les commandes de `PRINT_GUARD` (`helpers.ts`) sont grisées et refusées par la console de
  Tetris. En plus de la liste validée : `T0` / `T1` / `TOOL_T*`, `RP2040_LOAD` / `UNLOAD`, `SAVE_CONFIG`.
- Redémarrages, flash, annulation, extinction du Pi : deuxième clic de confirmation (4 s).
- Curseurs : une seule commande envoyée au relâchement (ou à chaque − / +).
- Courbes « Depuis le début » : limitées par `[data_store] temperature_store_size` de Moonraker (1200 s ≈ 20 min,
  validé tel quel).
- T0 / T1 : au 13/12/2026, `rp2040_buffer`, `_FT_STATE` et `save_variables` ne publient aucun champ. L'outil actif
  est donc lu sur l'angle du servo (`servo …` : valeur PWM → angle, 175° = T0, 5° = T1). Dès que le buffer publiera
  des champs, `buffer.ts` essaie plusieurs noms (`active_tool`, `t0.mode`, `t0_mode`…) et tous les champs publiés
  sont listés tels quels dans Outils & filament › Buffer. Le poids restant ne s'affiche que s'il vient de
  `rp2040_buffer` (pas du tracker).
- « Garder sur l'accueil » pose une page en fenêtre ; elle refuse de couvrir la sphère, un chiffre ou une autre fenêtre.
- Échap ou un clic dans le vide ferme la page ouverte (l'éditeur demande avant s'il reste des changements).

### Tester sans imprimante

`tetris/outils/faux-moonraker.mjs` (Node + `ws`) sert `dist/` et répond aux appels de Mainsail ; scénarios
`printing`, `prep`, `paused`, `idle`, `standby`, `shutdown`. `/_etat` change l'état en direct, `/_journal` liste les
commandes reçues, `/_coupure?s=10` coupe la connexion.
`tetris/outils/captures.py` (Playwright) ouvre toutes les pages, prend une capture de chacune et signale les textes
trop petits, les boutons trop petits et les débordements.

## Installation sur le Pi

Le guide pas à pas est le PDF `tetris/install/Installer Tetris.pdf` (source : `tetris/install/guide/`). En résumé, en SSH sur le Pi :

```bash
curl -fsSL -o install_tetris.sh https://github.com/Tesla31180/mainsail-tetris/releases/latest/download/install_tetris.sh
bash install_tetris.sh            # installer
bash install_tetris.sh --retour   # revenir à Mainsail d'origine
```

Mises à jour ensuite : section `[update_manager mainsail-tetris]` (ajoutée par le script) → Moonraker télécharge
`mainsail-tetris.zip` de la dernière Release.

## Publier une version

Onglet **Actions** › « Tetris — publier une version » › **Run workflow**, choisir la branche, puis un numéro du type
`2.20.0-tetris.9` ; ou
pousser une étiquette `v2.19.0-tetris.N`.
Les fichiers `mainsail-tetris.zip`, `mainsail.zip` et `install_tetris.sh` sont publiés dans les Releases ; le Pi le récupère via les mises à jour de Mainsail.

`release_info.json` contient `"asset_name": "mainsail-tetris.zip"` : sans ce champ, Moonraker télécharge la première
pièce jointe de la Release (`install_tetris.sh`, rangée avant par ordre alphabétique), vide le dossier puis échoue
avec « File is not a zip file » (arrivé le 14/12/2026 en passant de tetris.1 à tetris.2). Le script d'installation
ajoute aussi ce champ s'il manque.
