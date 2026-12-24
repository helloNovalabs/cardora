# 24 décembre 2026 : contrôle de toutes les cartes, un prix partout

Demande : vérifier tout le site, chaque carte et chaque extension, et que chaque carte ait un prix ou une dernière vente.

## Résultat
- Contrôlé avec le vrai code de l'appli : 154 480 cartes, 9 jeux de cartes, 0 erreur de chargement.
- Avant : 7 528 cartes sans prix. Après : 76, dont 68 pas encore sorties.
- 8 cartes sorties restent sans rien (aucune vente ni annonce crédible) : Final Fantasy A-002 et PR-196, Magic « Goblin // Blood », Star Wars « Mount Tantiss (Plastic) », 3 Hades numérotées de Lorcana, le trophée Flame-Flame Fruit de One Piece.
- Les 15 sports restent sans prix (décidé le 24/12 : aucune source gratuite).
- 31 cartes sorties sans photo, dont 22 Pokémon (POP Série 3, 7 et 9) ; 7 autres dans EB06, pas encore sortie.
- 7 extensions vides : toutes à venir en 2027, la page le dit.

## Ce qui a changé
- Yu-Gi-Oh! (environ 4 500 cartes) : extensions qui n'ont pas le même nom des deux côtés (public/data/ygo-groupes.json), raretés écrites autrement, anciens numéros.
- Magic (environ 2 000 cartes) : prix américain quand il n'y a pas de prix européen.
- Le reste : public/data/prix-secours.json (989 cartes), lu par src/lib/secours.ts. Un prix du jour passe toujours avant. La page dit ce que c'est : dernier prix connu avec sa date, dernière annonce vue, version la moins chère (« dès »), carte du même nom, carte à assembler.
- Une simple annonce ne compte dans aucun total. Un ancien prix ou un minimum ne déclenche pas une cible d'envie.
- Le relevé du matin (api/alerts.ts) suit les mêmes règles pour Yu-Gi-Oh! et Magic.

## Refaire le contrôle
    caffeinate -is node docs/outils-essai/prix/tout.mjs <dossier>
Pour refaire la liste de secours : SANS_SECOURS=1 devant la même commande, puis python3 -I scripts/prix-secours.py <dossier>. Pour Yu-Gi-Oh! : python3 -I scripts/ygo-groupes.py
