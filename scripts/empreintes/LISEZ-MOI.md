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

## Ajouter un jeu ou de nouvelles cartes (23/12/2026)
`python3 -I scripts/empreintes/jeux.py <jeu>=<catégorie TCGplayer>` (il faut numpy et Pillow). Sans navigateur ni appli lancée, et sans refaire la lentille.
Les 14 grands jeux sont chargés pour tous ; les autres seulement si on scanne dans ce jeu ou si on en a déjà des cartes (`ALWAYS` dans `src/lib/eyeClient.ts`).
Mesure du 23/12 : 70 cartes françaises et 70 japonaises abîmées exprès, toutes reconnues ; 105 cartes inconnues, aucune prise pour une autre (plus haut score 0,60 pour un seuil à 0,74).
