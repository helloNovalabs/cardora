# Rayons par jeu (rangement des extensions)

## Pourquoi
Sur la page d'un jeu (`/jeux/:game`), 37 jeux sur 39 rangent leurs extensions seulement par année : grosses
extensions, decks, promos et coffrets sont mélangés. L'utilisateur veut que chaque jeu soit rangé comme ses
joueurs s'y attendent. Choix retenu : des rayons sur mesure pour les gros jeux, une règle commune pour les autres.

## Objectifs
- Chaque page de jeu montre des rayons par type de produit, dans un ordre fixe propre au jeu.
- Dans un rayon : le plus récent d'abord (l'année reste sur la tuile).
- Rangement automatique d'après le nom, le code ou le type fourni par la source (aucun tri à la main).

## Hors sujet
- Apparence propre à chaque jeu, logos manquants, nouvelles sources de données.
- Pokémon (déjà par série), One Piece (déjà par type) et sport (Foot, F1) : on n'y touche pas.

## Approches
1. **Règles sur mesure pour les gros jeux + règle commune** (retenue) : la plus juste pour les fans.
2. Une seule règle commune : plus rapide, mais rayons trop vagues pour Magic et Yu-Gi-Oh!.

## Le comment
- Nouveau `src/lib/shelves.ts` : `shelfOf(game, set, extra?)` renvoie le nom du rayon et `shelfOrder(game)` l'ordre des rayons.
  Fonctions pures, testées par `scripts/shelves.test.ts` avec de vrais noms d'extensions.
- `listSets` (src/lib/games.ts) l'utilise pour Magic, Yu-Gi-Oh!, Lorcana et tous les jeux TCGplayer, puis trie
  par rayon puis par date (récent d'abord). « À venir » reste en tête.
- Règle commune (dans cet ordre de test) : À venir · Cartes d'événement (Release Event, Pre-release) ·
  Promos (Promo, Judge, Organized/Weekly Play, Championship, Convention, Tournament Pack, Prize) ·
  Decks (Starter, Structure, Deck, Start Deck, Deckset, Trial) · Coffrets et éditions spéciales (Box, Bundle,
  Gift, Collection, Tin, Kit) · sinon Boosters.
- Sur mesure :
  - **Magic** (type Scryfall) : Extensions principales · Commander · Masters et rééditions · Draft spéciaux ·
    Decks et coffrets · Extensions humoristiques.
  - **Yu-Gi-Oh!** : Boosters · Decks de structure · Decks de démarrage · Speed Duel · Collections et rééditions
    (Legendary, Rarity Collection, Battles of Legend, Duelist Pack…) · Boîtes métal (Tin) · Promos et tournois.
  - **Lorcana** : Chapitres · Illumineer's Quest · Promos.
  - **Digimon** : Boosters (BT) · Boosters spéciaux (EX) · Decks de démarrage · Packs limités (LM) · Cartes d'événement.
  - **Dragon Ball Fusion World** : Boosters (FB) · Boosters manga et histoire · Decks de démarrage · Cartes d'événement.
  - **Gundam** : Boosters (GD) · Boosters extra (EB) · Decks.
  - **Flesh and Blood** : Extensions · Decks (Armory, Demo, Blitz, Hero) · Packs (Mastery, GEM) · Silver Age · Avant-premières.
  - **Union Arena**, **Vanguard** : d'après le code (BT = boosters, ST/SD/SS/DC = decks, TB/TBP = boosters à thème).
  - Riftbound, Star Wars Unlimited, Weiss et les petits jeux : règle commune.
- Les noms de rayons passent par `tr()` (traductions EN/ES).

## Laissé au constructeur
Les mots-clés exacts au-delà de ceux listés, à ajuster en regardant les vraies listes pour éviter un gros rayon « Autres ».
