# Des prix tirés de vraies ventes (24 décembre 2026, soir)

État : fait et testé sur l'ordinateur, PAS publié (attend l'accord).

## Le défaut
Sans vente récente, l'appli prenait la moyenne des annonces américaines : une annonce écrite pour ne pas vendre donnait 213 589 $ à une carte Yu-Gi-Oh!. Quand les ventes étaient bien plus basses que l'annonce la moins chère, elle gardait l'annonce (Kyogre ex : 1 405 € au lieu de 311 €).

## Les règles maintenant (src/lib/priceAvg.ts, copiées dans api/alerts.ts)
- `saneMarket` : le prix américain vient toujours des ventes, jamais d'une annonce (sauf erreur : dix fois sous l'annonce la moins chère).
- `noSale` : pas de vente récente → dernière vente connue avec sa date, sinon « dès » l'annonce la moins chère. 20 000 $ et plus : ignoré.
- Autres jeux : Cardmarket dix fois sous les États-Unis = panne ou autre version, on prend les États-Unis. Chiffres européens contradictoires : le prix américain compte comme une voix de plus.
- « Prix instable » regarde aussi la semaine ; la variation en % est cachée quand le prix est instable ou peu sûr.

## Les données
- `public/data/ventes/<catégorie>.json` : 44 814 dernières ventes. À refaire une fois par mois : `python3 -I scripts/dernieres-ventes.py <dossier>` (environ 2 minutes).
- `public/data/prix-secours.json` refait sans la moyenne des annonces.

## Mesure
- 52 cartes Pokémon chères (tirées au hasard, dont 20 déjà signalées « peu sûres »), comparées à PriceCharting (fourchette non gradée / note 7) : 27 justes avant, 34 après ; pire dépassement x3,5 avant, x1,5 après.
- 154 480 cartes recontrôlées, 0 erreur. 8 cartes sorties restent sans aucun prix connu.

## Reste
- Cartes anciennes très rares sans vente américaine récente : le prix européen mélange tous les états, il peut être un peu bas.
- Le Mac peut relancer le contrôle : docs/outils-essai/prix/tout.mjs avec PRIX=1.
