# Le prix selon la langue et l'état (24 décembre 2026, soir)

État : publié le 24 décembre 2026, avec l’accord.

## Ce qui change
- Fiche d'une carte : bloc « Selon la langue et l'état » (deux choix, le montant suit). Le grand prix ne change pas.
- « Mes exemplaires », total de la collection et scan : même calcul. Les totaux bougent donc un peu.

## La règle (src/lib/langPrice.ts)
- Langue, Pokémon seulement, cartes à partir de 1 € : français, anglais, allemand, espagnol, italien.
  - Français et anglais : écart propre à chaque carte pour 7 420 cartes (public/data/langues/pokemon.json), sinon celui de sa tranche de prix.
  - Allemand, espagnol, italien : écart moyen par tranche de prix, pas carte par carte.
  - Autres langues, autres jeux : aucun écart mesuré trouvé, prix inchangé.
- État, tous les jeux : une carte ancienne perd plus qu'une récente (Excellent : 62 % du prix pour une ancienne, 77 % Soleil et Lune, 89 % depuis Épée et Bouclier, 78 % pour les autres jeux).

## Sources
- Langue : baromètre Manakodex (annonce neuve la moins chère de chaque langue), libre avec un lien : le lien est sur la fiche, à garder. Tranches DE/ES/IT : tcg-pricetracker.com (octobre 2026).
- État : prix par état de TCGplayer, 8 extensions environ.
- Une fois par mois : `python3 -I scripts/langues.py <dossier du contrôle> 2027-01`, puis publier.

## Mesure
Règle faite avec novembre, comparée aux annonces de décembre (5 500 cartes de 1 € et plus) : écart typique en français 48-61 % avant, 26-35 % après ; en anglais 34 % → 23 % sous 5 €, presque pareil au-dessus.
Ce sont des annonces, pas des ventes. eBay.fr refuse la lecture automatique : pas comparé à des ventes françaises.

## Reste
Un vrai prix par langue et par état, carte par carte, demande un service payant (PokeTrace Pro, 19,99 $/mois).
