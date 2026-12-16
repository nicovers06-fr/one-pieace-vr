# East Blue · Le passager du tonneau

Une adaptation interactive de 3 min 02 en 15 scènes avec IWSDK 1.2, Three.js et TypeScript. La chronologie, les répliques françaises et la musique sont originales. Le projet utilise les personnages riggés et les deux navires 3D existants. La place du port, le salon, la cambuse, le pont, la barque et le tourbillon sont construits dans le code. Les expressions des visages sont celles des modèles.

## Lecture

Ouvre le site en HTTPS dans le navigateur du Quest et sélectionne **Entrer en VR**. Sur ordinateur ou mobile, choisis **Embarquer** ou sélectionne un chapitre. Les commandes se masquent après quelques secondes. Touche l’image ou bouge la souris pour les retrouver. La caméra est libre, y compris en pause, sans collisions. Chaque changement de chapitre replace le spectateur dans le nouveau décor.

**Mon film** ouvre une vidéo locale sur un écran virtuel en mer. Le navigateur lit le fichier choisi directement. Ce mode est indépendant de l’animation et n’envoie rien au serveur.

| Action | Ordinateur | Quest |
| --- | --- | --- |
| Déplacement | ZQSD ou WASD, Maj accélère | Stick gauche |
| Orientation | Glisser | Tête et stick droit horizontal |
| Hauteur | E et F | Stick droit vertical |
| Lecture ou pause | Espace | A |
| Recentrer | R | B |
| Chapitre précédent ou suivant | Flèches gauche et droite | X et Y |
| Changer de vue | V | Clic du stick droit |
| Sous-titres | C | Clic du stick gauche |

Sur téléphone, déplace-toi avec le joystick, regarde autour de toi en glissant sur la scène et ajuste la hauteur avec les flèches. Le bouton haut-parleur ou M coupe le son.

## Lancer et compiler

[Ouvrir la V2 sur GitHub Pages](https://nicovers06-fr.github.io/one-pieace-vr/v2/)

Avec Node.js 24 et npm, exécute les commandes à la racine du dépôt.

```sh
npm ci
npm test
npm run dev:v2
```

- `npm run build` compile les deux applications. Lance ensuite `npm run preview` et ouvre `/v2/`.
- `npm run build:v2` vérifie les types et compile uniquement la V2 dans `dist/v2/`.
- `npm run portable --workspace v2` crée le fichier autonome `v2/East-Blue-01.html`. Il embarque les cinq modèles et les polices. La VR dépend du navigateur et d’une origine sécurisée. Les visuels des manettes peuvent nécessiter le réseau dans le fichier autonome.
- Le [workflow GitHub Pages](../.github/workflows/pages.yml) publie le répertoire `dist/` du dépôt avec les deux versions. Les chemins relatifs permettent de servir la V2 dans un sous-répertoire.

## Repères techniques

Le fichier `src/timeline.ts` définit le montage et les deux points de vue de chaque chapitre. Le système IWSDK de `src/main.ts` gère la lecture et les sessions XR. Les fonctions de `src/stage.ts` positionnent les décors, les acteurs et les effets en fonction du temps. Les mouvements du squelette et l’étirement du bras sont dans `src/performers.ts`. Le moteur de musique utilise Web Audio.

Validation sous Chromium et par émulation WebXR Quest 3. Les performances et le confort sur casque physique restent à mesurer. Les licences des polices et des modèles des contrôleurs accompagnent leurs fichiers dans `public/`. Les ressources embarquées proviennent de `@fontsource-variable/fraunces` 5.3.2, `@fontsource-variable/outfit` 5.3.1 et `@webxr-input-profiles/assets` 1.0.20.
