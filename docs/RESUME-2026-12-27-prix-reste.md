# Résumé : des prix pour le reste (27 décembre 2026)

Demande : « trouve des prix pour tout le reste ». État : publié le 28 décembre 2026 avec son accord.

## Trouvé
- Sport : 7 084 vignettes et cartes dans 18 albums Panini (LaLiga 25-26, 3. Liga, Frauen-Bundesliga x2, DFB, Serie B, Calciatrici x2, Jannik Sinner, Italia in pista, WSL x3, Lionesses, EFL, Top 14 24-25, Euroligue 24-25, Bleu Collectif). Pages officielles France, Allemagne, Italie, Royaume-Uni. Chaque page contient la liste des numéros vendus (« missingStickers » dans le HTML) : comparée à l'album. Livres converties en euros, 1 £ = 1,1945 €.
- Petits jeux et Pokémon japonais : 1 590 cartes sur 6 503.
  - 424 prix Cardmarket (Dragoborne, Force of Will…), même nom et même extension, un seul choix possible des deux côtés.
  - 45 promos japonaises reliées à Cardmarket par le nom et les attaques : prix du jour, automatique (api/_cmIds.ts).
  - 205 dernières ventes connues, 206 dernières annonces vues (relevés TCGCSV entre deux relevés de 45 jours).
  - 710 repères « carte du même nom » (surtout Dresseurs et Énergies japonais).

## Toujours sans prix
- Sport : environ 133 400 (Topps, Upper Deck, Futera, cartes américaines Panini, anciens albums). Pas de source gratuite et autorisée.
- Petits jeux : 4 913 (Kryptik 744, Bakugan 559, Warhammer 548, Exodus 326, japonais 320, chinois 259…).
- NFL 2024 : la page Panini n'existe plus. Ligue 2 : absente des listes Panini, laissée sans prix.
- 69 coffrets vendus dans un seul pays : pas repris aujourd'hui.

## À savoir
- uk.topps.com/pages/individual-service : service officiel de cartes à l'unité, le site bloque Claude. L'utilisateur peut l'ouvrir et envoyer une capture.
- TCGCSV a limité les téléchargements (erreur 429) : 40 dates non lues. Relancer doucement un autre jour : docs/outils-essai/prix/reste/.
- scripts/pokemonjp.py réécrit la ligne pokemonjp : repasser reste/japonais-attaques.py après.
