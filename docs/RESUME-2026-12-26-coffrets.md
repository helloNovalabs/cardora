# 26 décembre 2026 : les coffrets dans chaque collection (EN LIGNE, a6c0965)

- Catalogue : ouvrir une collection montre « Coffrets et boosters » sous l'en-tête (une rangée à faire glisser, « Tout voir » avec Coffrets / Displays / Boosters / Decks). Toucher un produit : prix, « Je l'ai », où l'acheter.
- Avant : section tout en bas, et absente en Pokémon, Magic, Yu-Gi-Oh! et Lorcana.
- `src/lib/setSealed.ts` relie l'extension à son groupe TCGplayer (nom anglais, identifiant Scryfall, table Yu-Gi-Oh!) ; sans correspondance sûre, rien. Magic : decks Commander compris. Nom et photo officiels français quand coffrets-fr.json montre ce produit seul.
- `src/components/SetSealed.tsx` : l'affichage. Exclusivités de magasins américains cachées en français (ajout de Dollar General et Walgreens).
- Pas de coffrets : promos, Pokémon chinois, sport (aucune source). Les coffrets Pokémon sans extension dans leur nom restent dans « Cartes et produits divers » (tcg-2374).

## Suite : tous les coffrets rangés, avec leur langue (EN LIGNE le 27/12, 4bda3e1)

- 660 coffrets Pokémon sur 672, laissés sans collection par TCGplayer, sont rangés dans leur extension (d'après les boosters qu'ils contiennent, sinon dans les promos de leur époque). Les 12 autres restent dans « Cartes et produits divers ».
- Magic : page « Autres coffrets » (44) pour ceux qui n'ont aucune extension. Yu-Gi-Oh! et Lorcana : les réimpressions sont aussi dans l'extension d'origine, le reste a déjà sa page.
- Langues : étiquettes « En anglais », « En japonais », « Version Europe »… Pokémon : ce qui n'existe que dans une autre langue reste dans le catalogue de cette langue.
- Exclusivités ajoutées : 30 françaises, 21 du Brésil, 15 chinoises, 2 italiennes, 1 allemande. Pas de prix ; la photo est la carte promo du coffret quand on l'a.
- Noms des coffrets Pokémon en français : src/lib/pokeBoxFr.ts.
- À relancer aux nouvelles sorties : `python3 scripts/coffrets-series.py` (écrit public/data/coffrets-series.json).

## Noms corrigés (EN LIGNE le 27/12)

- Extensions « SM - … » et « XY - … » enfin traduites (« Burning Shadows » → « Ombres Ardentes »).
- « Build & Battle Box » : de nouveau « Kit d’avant-première » (cassé par 4bda3e1) ; la version Stadium a son propre nom.
- Fichiers : src/lib/frNames.ts, src/lib/pokeBoxFr.ts, src/lib/pokeBoxFr.test.ts, ce résumé.
