# Medieval RPG

RPG fantasy solo en pixel art, jouable dans le navigateur sur ordinateur et mobile. Titre provisoire.

Un paysan devient quelqu'un grâce à un métier, dans une France du XIIIe siècle où les légendes sont vraies.

## En bref

- Équipe fixe de 4 personnages : tank, DPS, soigneur, soutien
- 5 races et 8 classes, avec des affinités entre elles
- Exploration en vue du dessus, combat au tour par tour en face-à-face
- Un point de sort par niveau, pour apprendre ou améliorer un sort
- Passage obligatoire à l'auberge pour se reposer et valider ses niveaux
- Artisanat, donjons aléatoires et mode infini

## État du projet

Étape 2 de la feuille de route : le prototype de combat. Dix combats de difficulté croissante, 4 classes, 24 sorts et 3 monstres, avec des graphismes provisoires.

Règles, chapitre 1 et feuille de route : [docs/conception.md](docs/conception.md)

## Lancer le jeu

```bash
npm install
npm run dev      # serveur local, accessible aussi depuis le mobile sur le même réseau
npm test         # règles et équilibrage
npm run build    # un seul fichier : dist/index.html
```

## Organisation

- `src/engine` : règles du jeu, sans affichage ni dépendance
  - `data.ts` : classes, sorts, monstres, rencontres et réglages d'équilibrage
  - `combat.ts` : déroulé d'un combat
  - `progression.ts` : niveaux, points de sort, sauvegarde
- `src/scenes` : l'auberge et l'écran de combat, avec [Phaser](https://phaser.io)
- `src/art.ts` et `src/icons.ts` : sprites, décors et icônes provisoires, dessinés par le code
- `tests` : tests des règles, et simulation des dix combats par deux joueurs automatiques

La partie est sauvegardée dans le navigateur. Police : Jersey 15 (licence OFL).
