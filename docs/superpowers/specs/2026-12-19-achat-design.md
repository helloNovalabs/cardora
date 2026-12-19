# Partie achat de Cardora : conception (19/12/2026)

## Pourquoi
L'utilisateur veut que la partie achat soit « vraiment améliorée ». Lecture retenue : un collectionneur doit pouvoir
trouver une carte vite, savoir si son prix est bon, ouvrir la bonne offre chez un vendeur, puis noter son achat,
sans fouiller ailleurs.

## Ce qui existe
- Marché (src/pages/Shop.tsx, /boutique) : recherche par nom seulement pour Pokémon, Magic, Yu-Gi-Oh!, Lorcana
  (`canSearch`, src/lib/games.ts) ; un prix « toutes langues » ; boutons `buyLinks` (src/components/Lang.tsx) qui
  cherchent le nom (pas la carte exacte) ; ni filtre ni tri.
- Fiche carte (src/pages/CardPage.tsx) : prix Cardmarket (tendance, avg1/7/30, low) et TCGplayer par version
  pour Pokémon (`pokemonDetail`) ; bloc « Je la cherche en » avec les boutons vendeurs (`LangBox`).
- Envies (state.wish), bloc « Mes envies » en haut du Marché.

## Approches envisagées
1. **Tout dans Cardora, avec ce qu'on sait déjà** (choisie) : recherche, filtres, jauge « bon prix », liens exacts,
   « Je l'ai achetée », liste « À acheter ». Aucune clé ni compte en plus.
2. Vraies annonces eBay (API Browse) dès maintenant : vraies offres et prix, mais demande un compte développeur eBay
   à l'utilisateur. Gardé pour plus tard.
3. Revendre via Cardora (lien affilié, panier) : hors sujet, pas demandé.

## Ce qu'on construit (dans cet ordre)
1. **Recherche plus rapide** (Marché)
   - Suggestions pendant la frappe (noms de cartes, en direct).
   - Recherche par nom aussi pour les jeux TCGplayer (One Piece, Riftbound, Dragon Ball…) : on parcourt leurs
     extensions (déjà en cache, `tcgSet`), les résultats arrivent au fur et à mesure.
   - Filtres : extension, rareté, langue, prix maximum. Tri : moins cher, plus cher, plus récent.
2. **Fiche d'achat** (fiche carte, partie « Acheter »)
   - Jauge « Bon prix ? » : prix du jour face à la moyenne 30 jours et au plus bas connu, avec une phrase claire
     (« bon moment », « dans la moyenne », « plus cher que d'habitude »). Seulement quand ces chiffres existent.
   - Prix par version et par langue quand on les connaît.
   - Boutons vendeurs vers la carte exacte : TCGplayer par numéro de produit quand on l'a, Cardmarket avec
     nom + numéro + langue, eBay avec nom + numéro + langue.
3. **« Je l'ai achetée »** : prix payé (prérempli avec le prix du jour), date, langue, quantité ; range la carte dans
   la collection avec ces infos (déjà suivies par Investir) et la retire des envies.
4. **Liste « À acheter »** : construite sur les envies (pas une deuxième liste) : total à payer, budget à ne pas
   dépasser, cartes qui rentrent dans le budget en premier.
5. **Plus tard** : vraies annonces eBay si l'utilisateur crée un compte développeur eBay.

## Règles
- Style sobre noir et blanc, tout en français simple, pas de mots anglais mélangés.
- Toujours dire que Cardora ne voit pas le stock des vendeurs.
- Rien n'est publié sans l'accord de l'utilisateur (git push = publié).
- Contrôles : vitest, tsc -p tsconfig.app.json, vite build, scan.test, identify.test.

## Laissé au constructeur
Découpage des composants, seuils exacts de la jauge, nombre d'extensions parcourues à la fois.
