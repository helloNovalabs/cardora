# Cartes géantes (jumbos) en français, 23 décembre 2026 au soir

Publié le 23 décembre 2026 au soir, avec accord.

- `public/data/jumbos.json` : chaque géante TCGplayer (groupe 1528) reliée à la même carte en taille normale chez TCGdex, avec nom et photo en fr, es, de, it, pt. Fabriqué par `python3 -I scripts/jumbo.py` (environ 1 min), à relancer quand de nouvelles géantes sortent.
- `src/lib/jumbos.ts` : nom et photo dans la langue Pokémon choisie. Les géantes déjà rangées se mettent à jour toutes seules (`refresh.ts`).
- Prix : `api/_cmIds.ts`, ligne `pokemon` = la fiche de la GÉANTE chez Cardmarket, jamais celle de la carte normale. `scripts/cardmarket.py` garde cette ligne.
- Chiffres : 346 géantes, 299 photos françaises, 273 prix européens, 56 prix américains convertis, 17 sans prix.
- Liens « Acheter » : le mot « jumbo » est ajouté, TCGplayer ouvre la bonne fiche.
- Photos portugaises du site officiel : le bon code est PT-BR (corrigé dans `subSeries.ts`, utile à toutes les cartes).
- Restent en anglais : 47, surtout de vieilles promos ; 29 gardent le bandeau « oversize card ».
