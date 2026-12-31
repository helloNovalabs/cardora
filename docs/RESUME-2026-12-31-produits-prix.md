# Cardora, 31 décembre 2026 : fiches produits, prix, écran de lancement

État : fait et vérifié sur l'ordinateur, PAS publié (en attente de l'accord). Dernière version en ligne : 9cd4475.

## Fait
- Écran de lancement : 15 images de 7 jeux (public/lancement/21 à 35, fabriquées par scripts/lancement.py). Les images 1 à 15 restent, elles servent de source.
- Page d'une extension, « Coffrets et boosters » : une seule photo par produit différent, sans les lots ×4/×6. « 30e Anniversaire » passe de 54 produits à 18. Tri dans src/lib/sealedUnits.ts.
- Fiche produit : /produit/:jeu/:extension/:numéro (src/pages/ProductPage.tsx, src/product.css). Prix, historique, où acheter, contenu (src/lib/boxContent.ts), prix par booster, ajout au scellé, cartes recherchées.
- Magic (magicPrice dans src/lib/games.ts, et le même calcul dans api/alerts.ts) :
  - 20 fois plus cher aux États-Unis : prix américain. 3 cartes : Smaug n° 249 (300 € devient environ 23 000 €), Will Riker n° 519, Bog Wraith (itp 17). Boomerang (dci 4) passe sous « prix peu sûr ».
  - entre 4 et 20 fois d'écart : prix européen gardé avec « Prix peu sûr » (une dizaine de cartes, dont Blood Crypt et Castle Ardenvale).
- Magnéton Aquapolis n° 22 : 79 € devient 21 € (8 ventes en très bon état d'octobre à décembre, milieu 22 $). Date à part dans SOLD_LATE.
- Des paquets d'événement étaient rangés parmi les cartes (« Event Pack 14 », Dragon Ball) : ils vont avec les produits (isSealed dans src/lib/tcg.ts).

## Écarts entre l'Europe et les États-Unis
Les 413 écarts ont été passés en revue en chiffres, mais une quinzaine de cartes seulement ont été comparées à PriceCharting, dont 7 avec le détail des ventes.
- Confirmées, inchangées : Lugia ecard2-149, Reshiram RC22, Emolga RC23, Leafeon EX 192/XY-P.
- Pas tranchées, inchangées : Zapdos japonais 038/092 (345 € affichés, ventes très dispersées de 84 à 500 $), Regirock SM74 (22 € en Europe, ventes américaines autour de 9 $).
- Les autres : quand la semaine et le mois européens sont d'accord, le prix européen est gardé.

## Cartes sans prix
5 599 en tout. 308 relues le 31/12 dans les jeux principaux : 10 ont maintenant une annonce, toutes fantaisistes (20 000 à 169 000 $), donc rien n'est affiché. Les petits jeux (Warhammer, Kryptik, Bakugan, Ikorr, Exodus…) et le japonais/chinois n'ont PAS été relus ce jour.

## Vérifié
513 tests réussis, construction du site réussie. Regardé à l'écran : ordinateur, téléphone, sombre, français, anglais, espagnol, Pokémon, Magic, produit sans prix, produit introuvable, ajout et retrait du scellé.
Contenu d'un coffret : visible seulement quand la description du vendeur le donne ; les listes déjà gardées dans l'appareil l'affichent après 24 h.

## Nouvel An et formules (31/12)
- Du 1er au 10 janvier 2027 (heure de l'appareil) : vœux 3D plein écran une fois par appareil, puis bandeau sur l'accueil. Dates dans `src/lib/fete.ts`, scène dans `src/lib/fete3d.ts` (three.js, chargé seulement pendant la fête).
- Pour voir avant l'heure : ouvrir le site avec `?fete=essai`.
- Offre : premier mois à 1,99 € (Pro) ou 3,99 € (Ultra). On la « garde » dans son compte ; `api/abonnement.ts` la donne à l'ouverture des paiements, une seule fois. Montant à changer dans `OFFER_CUT`.
- Formules visibles sans paiement ouvert : accueil, compte, page de présentation.
- Pas essayé avec un vrai compte : le bouton « Garder mon offre ».

## Suite du 31/12 : un exemplaire par produit (publié le 31/12 avec accord)

- Page d'une extension : chaque produit une seule fois, chaque modèle à part (Mini-boîte Mentali et Miaouss, Mini-boîte Mew…), sans prix dans la liste. Le prix reste sur la fiche du produit, avec les autres modèles.
- Ordre : boosters, display, lots de boosters, coffrets Dresseur d'élite, coffrets, blisters, boîtes, mini-boîtes, decks. Lots de magasin et cartons écartés.
- Noms du 30e Anniversaire repris de la liste collée par l'utilisateur (`src/lib/names30.ts`). 32 produits sur 33 : le présentoir de mini-boîtes est écarté, c'est un lot.
- Noms anglais traduits dans `pokeTidy` (`src/lib/pokeBoxFr.ts`). Quelques noms rares restent en anglais.
- Pokécardex interdit la copie automatique (robots.txt) : leur site n'a pas été parcouru, les produits viennent de nos sources.
