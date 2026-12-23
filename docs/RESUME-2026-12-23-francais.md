# Cardora, 23 décembre 2026 (nuit) : catalogue tout en français, prix japonais, lenteurs

- Collection jaune (`xya`) retirée du catalogue (`POKE_DROP` dans src/lib/games.ts).
- Catalogue en français : rien que des extensions françaises (`src/lib/frOnly.ts`), 139 au lieu de 213. Les cartes anglaises se voient en choisissant « Anglais ». Une carte déjà possédée reste visible.
- Legendary Treasures : 131 photos françaises sur 140. Arceus, Team Rocket Returns, Skyridge, POP 5/6/8 : l'adresse « fr » de TCGdex donne des cartes anglaises, regardées à l'œil, donc cachées.
- Retirés aussi car aucune photo française trouvée : kits du dresseur, McDonald's, promos DP, HGSS et Nintendo, 47 géantes.
- Logo de chaque série = l'extension qui lui a donné son nom.
- Italien, espagnol, allemand, portugais : 2 921 photos officielles ajoutées (`gapPic` dans src/lib/subSeries.ts).
- Japonais : 5 477 cartes au prix européen (`scripts/pokemonjp.py`, à relancer à chaque extension).
- Lenteur : `MasterSet.tsx` ne redessine que les tuiles qui changent.
- Stockage : `putSafe` et `pruneCache` dans src/lib/cache.ts ; la collection passe avant les fiches.
