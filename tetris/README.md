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
  Jaune acide `#D4FF00` en accent, blanc cassé `#F0EEE3`. Titres Big Shoulders Display, chiffres Doto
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

1. Accueil, dock et panneaux branchés sur l'imprimante.
2. Toutes les rubriques et réglages.
3. Rubriques détachables + mémorisation de la disposition.
4. Script d'installation (`install_tetris.sh`, Mainsail d'origine gardé sur le port 8080, retour arrière)
   et PDF détaillé pour débutant.

## Publier une version

Onglet **Actions** › « Tetris — publier une version » › **Run workflow**, numéro du type `2.19.0-tetris.1`.
Le fichier `mainsail.zip` est publié dans les Releases ; le Pi le récupère via les mises à jour de Mainsail.
