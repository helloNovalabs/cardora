# 26 décembre 2026 : les coffrets dans chaque collection (PAS encore publié)

- Catalogue : ouvrir une collection montre « Coffrets et boosters » sous l'en-tête (une rangée à faire glisser, « Tout voir » avec Coffrets / Displays / Boosters / Decks). Toucher un produit : prix, « Je l'ai », où l'acheter.
- Avant : section tout en bas, et absente en Pokémon, Magic, Yu-Gi-Oh! et Lorcana.
- `src/lib/setSealed.ts` relie l'extension à son groupe TCGplayer (nom anglais, identifiant Scryfall, table Yu-Gi-Oh!) ; sans correspondance sûre, rien. Magic : decks Commander compris. Nom et photo officiels français quand coffrets-fr.json montre ce produit seul.
- `src/components/SetSealed.tsx` : l'affichage. Exclusivités de magasins américains cachées en français (ajout de Dollar General et Walgreens).
- Pas de coffrets : promos, Pokémon chinois, sport (aucune source). Les coffrets Pokémon sans extension dans leur nom restent dans « Cartes et produits divers » (tcg-2374).
