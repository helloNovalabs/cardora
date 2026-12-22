# 22/12 : scan automatique, rapide, et prix par emballage (publié le 22/12)

- **Automatique** : `src/lib/autoScan.ts` regarde la caméra sur l'appareil (sans IA) et prend la photo quand la carte est dans le cadre et immobile. Une même carte n'est pas rescannée. Le bouton rond marche toujours. « Page » reste manuel.
- **Rapide** (`api/scan.ts`) : `gemini-3.5-flash-lite` presque sans réflexion, `gemini-3.8-flash` en renfort après 1,5 s, le premier bon résultat gagne ; compteur en parallèle ; fonction à Paris (`vercel.json`) ; photo 1280 px ; données chargées à l'ouverture de la caméra. Les durées réelles sont dans les journaux Vercel (« Cardora scan : … en … ms »).
- **Emballages** : `src/lib/packs.ts` : booster seul, étui carton, blister, blister de 3, chacun avec son prix. L'IA lit l'emballage (`pack`) et la carte promo (`promo`).
- **Étincelles Déferlantes** : extension retrouvée même en majuscules ou mal lue (`closestSet`), noms en français, codes en ligne retirés de la liste.
- Prix : marché américain (TCGplayer) converti en euros, comme le reste du scellé.
- **Pas testé** : la vraie IA (compte connecté obligatoire) et la vraie caméra d'un téléphone.
- Contrôles : `npx vitest run`, `node scripts/scan.test.ts`, `node scripts/identify.test.ts`.

## Dessin du scan (22/12, publié)
- Cadre = pochette de carte ; un trait blanc en fait le tour pendant qu'on tient la carte immobile (`AutoShutter.progress`), « Ne bouge plus ».
- Lecture : la photo sort du cadre, un reflet passe dessus. Résultat : la photo se retourne et devient la vraie carte ; fond flou pris dans la photo.
- Modes et bouton en bas, « Mes scans » montre la dernière carte ; en haut, nombre enregistré et valeur.
- « Laquelle est la tienne ? » : les versions portent leur nom (illustration alternative, version normale).
- Tout est à la fin de `src/scanner.css`. Vu en clair, sombre, français, anglais, espagnol, téléphone et ordinateur.
