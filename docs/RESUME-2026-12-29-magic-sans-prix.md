# Résumé : le fichier des 139 854 cartes sans prix (29 décembre 2026)

État : publié le 29 décembre 2026 avec son accord.

## Trouvé : 4 065 cartes Magic sur 5 534
- 2 176 « Art Series » reliées à leur fiche Cardmarket, prix du jour (api/_magicIds.ts, /api/cm?g=magicfix).
- 272 « Art Series » (deux dessins du même nom) et 196 « Unknown Event » : fiche TCGplayer lue en direct.
- 1 188 jetons et 233 cartes de thème : « dès X € », la moins chère qui porte ce numéro.
- Contrôle : sur 1 926 Art Series reliées par le nom, 1 918 ont le même numéro chez TCGplayer.
- Ces extensions ne sont pas dans le catalogue français (jamais imprimées en français) : le gain se voit dans les autres langues.
- À relancer quand une extension sort : python3 -I scripts/magic-reste.py

## Toujours sans prix
- Sport : environ 133 400, pas de source gratuite et autorisée.
- Magic : environ 1 500 (cartes de remplacement, mini-jeux, prix de tournoi, cartes pas sorties).
- Flesh and Blood « Outbreak », Yu-Gi-Oh! « Maze of Machines » et « Immortal Phoenix » : sortent début 2027.

## Fichiers à ajouter un par un
api/_cm.ts, api/_magicIds.ts, api/alerts.ts, public/data/prix-reperes.json, scripts/magic-reste.py, src/lib/euPrices.ts, src/lib/euPrices.test.ts, src/lib/games.ts, src/lib/reperes.test.ts, docs/RESUME-2026-12-29-magic-sans-prix.md
