# Extensions Pokémon complètes en français + prix moyens — conception (21/12/2026)

## Pourquoi
L'utilisateur compare Cardora à Pokécardex : sur Pokécardex, Zénith Suprême a 230 cartes en français sur une seule page
(160 + Galerie Galaroise GG01–GG70). Dans Cardora, les séries spéciales sont à part (tuile séparée, photos anglaises),
donc il croit qu'il manque des cartes. Il trouve aussi les prix « assez faux » (un seul chiffre, la tendance Cardmarket).

## Ce qu'on fait
1. **Séries spéciales dans leur extension** (POKE_PARENT) : sur la page d'une extension Pokémon, ses sous-séries
   viennent à la suite, numérotées comme sur Pokécardex (GG01…, TG01…, SV001…, CC001…), comptées dans le total.
   Sous-séries : swsh12.5gg, swsh12tg, swsh11tg, swsh10tg, swsh9tg, swsh4.5sv, sma, cel25cc, 30th-c, mee, sve.
2. **En français** : noms français de TCGdex ; photos françaises du site officiel Pokémon
   (assets.pokemon.com/assets/cms2-fr-fr/img/cards/web/<CODE>/<CODE>_FR_<num>.png), codes vérifiés :
   SWSH12PT5GG, SWSH12TG, SWSH11TG, SWSH10TG, SWSH9TG, SWSH45SV, SMA. Sinon photo anglaise (TCGplayer, comme
   aujourd'hui) avec l'étiquette EN. Jamais les scans de Pokécardex (leur travail, hébergé chez eux).
3. **Catalogue** : les tuiles des sous-séries ne sont plus listées (leur page reste accessible : les cartes déjà
   cochées dedans ne sont pas perdues) ; le total affiché de l'extension inclut ses sous-séries.
4. **Comparer toutes les extensions avec Pokécardex** : relever les nombres de cartes par extension et lister les écarts,
   puis combler ce qui peut l'être.
5. **Prix** : le prix d'une carte = moyenne des chiffres Cardmarket disponibles (prix moyen, moyenne 30 jours, tendance)
   au lieu de la seule tendance. TCGplayer seulement quand Cardmarket n'a rien (choix de Claude : prix US plus hauts).
   eBay (ventes réelles) ajouté quand PPT_API_KEY sera collée. La fiche carte montre le détail par site.

## Non-objectifs
- Pas de prix Voggt / Whatnot / Vinted (aucun prix public).
- Pas de SQL ni de réglage Supabase.

## Laissé au constructeur
- Numérotation et tri des cartes ajoutées (après les cartes principales, dans l'ordre de la sous-série).
- Comment les cartes déjà possédées dans une tuile de sous-série (ids tcg-…) apparaissent : elles restent dans leur page.
