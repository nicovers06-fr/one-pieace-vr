# East Blue · Le passager du tonneau

[**Ouvrir la scène**](https://nicovers06-fr.github.io/one-pieace-vr/) · [**Ouvrir la V2**](https://nicovers06-fr.github.io/one-pieace-vr/v2/) · [Suivre le déploiement](https://github.com/nicovers06-fr/one-pieace-vr/actions/workflows/pages.yml)

Une scène IWSDK 1.2.0 créée sur une base vierge, en TypeScript avec Vite et Three.js. Luffy, Koby et Alvida proviennent des trois GLB de l’archive fournie. Les deux bateaux, les aménagements, la chorégraphie et le son ont été créés pour ce projet.

![Vue depuis la cambuse](apercus/cambuse.jpg)

## À bord

L’application s’ouvre sur un aperçu de la scène, à hauteur des personnages. Appuie sur **Lecture** pour partir du tonneau fermé. La séquence dure 18 secondes. Tu peux te déplacer avant, pendant et après la lecture. Mets en pause et fais glisser le curseur pour examiner une pose. Les vagues et les pavillons du Miss Love Duck continuent de bouger.

Pour retrouver les personnages, choisis **Points de vue → Dans la cambuse**. Les sept emplacements sont des positions de départ. Le point de vue reste libre, sans collision ni trajet imposé. La caméra peut donc traverser une cloison ou la coque.

| Action | Ordinateur | Tactile | Manettes Touch |
|---|---|---|---|
| Regarder autour de soi | Clic maintenu et glissement | Glisser sur le décor | Tourner la tête |
| Se déplacer | ZQSD ou WASD, flèches, molette | Joystick gauche | Stick gauche |
| Monter ou descendre | E ou F | Flèches à droite | Stick droit vertical |
| Changer de direction | Souris | Glisser | Stick droit horizontal, par pas de 30° |
| Accélérer | Maj | — | Gâchette de prise gauche |
| Lecture ou pause | Espace | Bouton de lecture | A |
| Recommencer | R | Flèche circulaire | B |
| Changer de vue | Touches 1 à 7 | Icône appareil photo | X pour la suivante |
| Revenir au tonneau | 1 | Première vue | Y |
| Masquer les commandes | H | Œil, puis toucher la scène pour les retrouver | Interface déjà masquée |

Le son démarre après interaction. Le bouton haut-parleur coupe aussi l’ambiance marine.

## Déploiement sur GitHub Pages

Le [workflow Pages](.github/workflows/pages.yml) s’exécute à chaque push sur `main` ou sur déclenchement manuel. Avec Node.js 24, une seule installation `npm ci` dessert les deux applications grâce aux workspaces npm. Lance `npm test` pour tester les deux versions.

`npm run build` compile d’abord la scène d’origine, puis la [V2](v2/README.md). À la fin du build, `tools/verify-build.mjs` vérifie les deux pages HTML, leurs scripts, leurs styles et les modèles 3D. GitHub Pages publie tout `dist/` en une fois.

| Version | Développement | Sortie | Adresse sur Pages |
| --- | --- | --- | --- |
| Scène d’origine | `npm run dev` | `dist/index.html` | [/one-pieace-vr/](https://nicovers06-fr.github.io/one-pieace-vr/) |
| V2 · 15 scènes | `npm run dev:v2` | `dist/v2/index.html` | [/one-pieace-vr/v2/](https://nicovers06-fr.github.io/one-pieace-vr/v2/) |

Pour tester les deux pages après compilation, lance `npm run preview` depuis la racine et visite `/` puis `/v2/`. La commande `npm run build:v2` permet aussi de recompiler uniquement la V2 sans effacer la page d’origine.

## Lancer le projet

- **Fichier portable** — après `npm ci`, lancer `npm run portable`, puis ouvrir `East-Blue.html` dans un navigateur compatible WebGL 2. Le fichier contient les scripts, les styles et les trois modèles. Sur un téléphone dont le gestionnaire de fichiers refuse d’exécuter le HTML, utiliser la version hébergée.
- **Site statique** — après `npm ci` et `npm run build`, servir tout le contenu du dossier `dist/` à la racine d’un site ou d’un sous-répertoire. Garder `assets/` et `models/` à côté de la page. Pour un essai local, exécuter `python3 -m http.server 8080 --directory dist` puis ouvrir [localhost](http://localhost:8080).
- **Développement** — utiliser Node.js 24 et npm depuis la racine du projet.

```bash
npm ci
npm test
npm run dev
```

Le terminal affiche l’adresse locale et celle du réseau. Pour régénérer les deux versions de diffusion, exécuter les commandes suivantes.

```bash
npm run build
npm run portable
```

La commande de compilation vérifie les types avant de produire `dist/`. Le fichier HTML autonome est plus volumineux car il embarque les données. Le premier chargement peut prendre quelques secondes, surtout avec le rendu logiciel.

## Meta Quest et WebXR

Ouvre la version servie en HTTPS dans le navigateur du casque et sélectionne **VR**. Le bouton s’affiche lorsque le navigateur déclare la prise en charge d’`immersive-vr`. La scène redémarre dans la cambuse. La hauteur du regard est celle du casque, en espace `local-floor`.

Pour tester sur un réseau local, `npm run casque` démarre Vite avec un certificat de développement autosigné. Certains casques exigent un certificat reconnu pour activer WebXR. Dans ce cas, sers `dist/` sur une origine HTTPS approuvée par le casque. IWSDK peut charger ses visuels de manettes depuis le CDN des profils WebXR. Aucun compte et aucun serveur applicatif ne sont nécessaires.

## Les navires

![Vue des deux navires](apercus/navires.jpg)

Le tonneau s’ouvre dans une cambuse du **Lady Mary** qui donne sur le **Miss Love Duck**. La grande ouverture permet de voir le bateau d’Alvida depuis l’intérieur. Sa cabine se visite par le pont ou le septième point de vue.

Les exports autonomes des deux navires sont dans `bateaux/`. Ils utilisent les mètres et l’axe vertical Y. Le pont principal est à Y = 0 et la ligne de flottaison vers Y = −3,30 m. Le Miss Love Duck est orienté vers +Z dans son GLB. Sa rotation de placement dans la scène vaut −90° autour de Y. La mer, l’éclairage, les acteurs et le tonneau animé sont gérés séparément.

Pour refaire les exports, lance `npm run dev` puis ouvre le chemin `/tools/export.html` sur ce serveur. Les GLB sont des modèles statiques. Les animations procédurales sont exécutées par la scène IWSDK.

## Modifier la scène

| Module | Contenu |
|---|---|
| `src/main.ts` | Monde IWSDK, entités, système de lecture, lumières et interface |
| `src/navigation.ts` | Caméra, emplacements, saisie clavier, tactile et XR |
| `src/actors.ts` | Chargement des GLB, poses, mouvements des bras et cinématique inverse des jambes |
| `src/barrel.ts` | Secousses, trajectoires calculées des douelles, cercles, couvercle et éclats |
| `src/duck.ts` | Coque, proue, cabine, gréement, voiles et pavillons du Miss Love Duck |
| `src/mary.ts`, `src/galley.ts`, `src/joinery.ts` | Lady Mary, cambuse, accessoires et matériaux |
| `src/sea.ts` | Mer, ciel, écume, îlots et oiseaux |
| `src/sound.ts` | Ambiances et bruitages Web Audio, synchronisés avec la lecture |

## Périmètre et vérifications

Cette mise en scène originale réunit les trois personnages dans la même pièce. Les proportions, les pièces intérieures et les détails invisibles des navires sont interprétés. Il n’y a ni extrait de l’anime, ni voix, ni bande musicale. Les visages des GLB sont fixes. Les contrôles d’élasticité et de gonflage du fichier Blender ne sont pas présents dans ces GLB et ne sont pas utilisés ici. La cambuse et la cabine d’Alvida sont aménagées. Les autres superstructures sont des décors extérieurs.

Les essais réalisés couvrent le chargement WebGL dans Chromium, le cadrage mobile portrait et paysage, la lecture, la pause, le positionnement dans le temps, le redémarrage, la caméra et les sept vues. Les deux navires exportés passent le validateur glTF sans erreur ni avertissement. `npm test` simule les commandes tactiles et XR. Le confort, les performances et les entrées sur un casque physique restent à vérifier.

### Repères visuels

- [Présentation de l’épisode 1 par Toei Animation](https://www.youtube.com/watch?v=reLHlncGhdk)
- [Miss Love Duck — vues et description](https://onepiece.fandom.com/wiki/Miss_Love_Duck)
- [Lady Mary — description](https://onepiece.fandom.com/wiki/Lady_Mary)

Les images du dossier `apercus/` sont rendues à partir de la scène 3D. Les dépendances logicielles conservent leurs licences respectives, réunies dans `DEPENDANCES.txt`.
