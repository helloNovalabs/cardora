# Refaire les empreintes (quand de nouvelles extensions sortent)
Les empreintes de `public/empreintes/` sont des nombres calculés à partir des images des cartes. Aucune image n'est gardée.

Travailler dans un dossier vide à part, avec le serveur de développement lancé sur le port 5192 et `PW` = un dossier qui contient playwright (`…/node_modules/`).
Ne modifier aucun fichier de `src/` pendant le calcul : la page se recharge et le calcul s'arrête.

1. Listes : `node lists.mjs` (TCGplayer), puis `node lor2.mjs` pour les images de Lorcana.
   Pokémon : enregistrer `https://api.tcgdex.net/v2/fr/cards` dans `fr.json` et `…/v2/en/cards` dans `en.json`, puis en faire `pokemon.list.json` : `[{ "id", "url": image + "/low.webp" }]`, l'anglais seulement quand le français n'a pas d'image.
   Magic et Yu-Gi-Oh! : télécharger « unique_artwork » (https://api.scryfall.com/bulk-data) et https://db.ygoprodeck.com/api/v7/cardinfo.php, puis `python3 -I magicygo.py …`. Pour Yu-Gi-Oh!, rester sous 20 images par seconde (une seule page à la fois dans `grab.mjs`).
2. Pour chaque jeu : `node grab.mjs <jeu>.list.json <jeu>` (télécharge et réduit chaque image).
3. `node pack.mjs` apprend la lentille et écrit `public/empreintes/`.
4. `node real.mjs pokemon 96 150` mesure la réussite sur de fausses photos.
