# Cardora : reprise du 22/12/2026 (prix revus, design à refaire en profondeur)

Version PUBLIÉE le 22/12 avec accord : prix, couleurs, arrondi, Amis séparé (voir git log).
Contrôles du 22/12 : types sans erreur, 243 tests sur 243, compilation réussie.

## Ce que l'utilisateur a dit (ses mots)
- « le côté investissement doit être poussé loin, pareil pour tous les autres trucs, en fait le design n'est pas à la hauteur »
- « c'est horrible, c'est trop carré, mets de la rondeur »
- « simplifie l'app, elle me paraît compliquée ; collection et amis ça va pas ensemble ; un peu plus coloré, des boutons plus beaux »
- « des pages trop vides, des designs qui mettent longtemps à se charger, un peu trop blanc »
- « revois le prix à la mort, sois précis »
- La page noire avant connexion (/decouvrir) : ne pas y toucher.

## Fait
**Prix** : 690 cartes Pokémon reliées au mauvais produit (public/data/poke-wrong.json) prennent le prix américain converti ;
calcul dans src/lib/priceAvg.ts (pokePrice), le même dans api/alerts.ts (un test compare les deux) ; dollar au taux du jour (src/lib/rate.ts) ;
prix selon la version et l'état de chaque exemplaire (copyValue dans store.ts) ; message « Prix peu sûr ».
Limites : One Piece, Lorcana, Riftbound = prix américains convertis ; la langue ne change pas le prix.

**Appli** : Amis séparé (icône près du compte, onglets Mes amis / Échange / Ma vitrine) ; accueil allégé ; fond gris-bleu,
boutons bleus, « Ajouter » jaune, une couleur par partie du menu (src/color.css) ; fondus au défilement retirés ;
bas de page chargé plus tard (src/components/Later.tsx) ; cadres à 24 px, boutons, champs, onglets et menu tout ronds.
L'utilisateur n'a PAS encore donné son avis sur la version arrondie : il l'a jugée en même temps que le reste, « pas à la hauteur ».

## État au 22/12 soir (EN LIGNE, 69eb5c5, publié avec accord)
L'utilisateur a refusé la version colorée d'Investissement (« enfantin », « parti trop loin »). Style retenu : fond blanc, encre noire, un seul bleu d'accent (`--act`), vert et rouge seulement pour gains et pertes, vraies photos en grand.
- Investissement : blanc, cartes entières, « Où est ton argent » = six plus grosses lignes (`src/components/Money.tsx`, `src/money.css`). Portefeuille et Positions donnent le même total.
- Français : cartes, extensions et scellé déjà rangés reprennent leur nom français au démarrage (`src/lib/refresh.ts`, `frNames.ts`). One Piece : noms officiels à partir de OP09. Emballage français quand le produit exact est dans `coffrets-fr.json` ; displays et boosters gardent la photo américaine. Photos One Piece « SAMPLE » : pas d'autre source utilisable.
- Versions : `src/components/Versions.tsx`, `src/versions.css`. Une tuile par version sur la page d'une extension Pokémon (par défaut), rangée des versions sur la fiche. Motifs Pokéball / Masterball = photo TCGplayer (carte anglaise) ; Reverse simple = reflet dessiné sur la carte française.
- Accessoires : `/boutique/accessoires` (`src/pages/Accessories.tsx`), 5 978 produits dans `public/data/accessoires.json`, fait par `scripts/accessoires.py` (à relancer pour rafraîchir les prix, venus des États-Unis). Bande d'images qui défile (`Moving.tsx`), idée prise sur insyder.io, aussi au Marché.
- Photos françaises (EN LIGNE, 3185e15) : 219 cartes Pokémon de plus, `src/lib/subSeries.ts`. Collection Classique de Célébrations = ancien numéro (`CEL25C_FR_4_A`) ; promos Méga et SV, énergies, Collection Classique 30ᵉ = dossier `static-assets/content-assets` du site officiel. Absentes du site officiel : kits dresseur, McDonald's, promos DP / HGSS / Nintendo / Wizards, Zarbi (environ 900 cartes). Attention : `assets.tcgdex.net/fr/me/mep/…` montre des photos ANGLAISES.
- Vérifié : 257 tests, construction, clair, sombre, téléphone.

## À faire, dans cet ordre
(Investissement est fait ; suivent les autres pages, en blanc sobre. Idée à proposer : page d'accueil publique blanche avec images qui bougent, comme insyder.io, seulement avec accord.)
1. **Investissement** : FAIT, avis attendu (src/pages/Invest.tsx, Positions.tsx, SealedPage.tsx, Journal.tsx ; composants Trade.tsx et InvestPlus.tsx ; src/invest.css).
   Repenser les écrans, pas seulement les couleurs. Défauts vus :
   - Portefeuille affichait 8 113 € et Positions 7 622 € avec la même collection d'essai, à quelques instants d'écart.
     Cause non cherchée (mise à jour des prix en cours, ou vraie différence de calcul) : à éclaircir en PREMIER.
   - Dans Positions, « Valeur du jour 7 622 € » et « Aujourd'hui 7 420 € » se côtoient (le second ne compte que les objets avec prix d'achat) : prête à confusion.
   - La courbe fait un saut vertical le dernier jour ; le point final est coupé au bord du cadre.
   - Presque tout est gris et noir : barres, courbe, boutons de période ; peu d'images de cartes ; beaucoup de listes de texte.
   - Le bloc des 4 chiffres est collé sous la courbe, avec deux arrondis qui se touchent.
2. **Fiche d'une carte**, puis **Accueil**, **Classeurs**, **Toutes mes cartes**, **Statistiques**, **Marché**, **Catalogue**, **Ajouter**, **Amis**.
   Même niveau partout. Défauts vus : Statistiques encore en barres noires ; beaucoup de boutons empilés sur la fiche ; Amis vide sans compte.
3. Montrer des captures à l'utilisateur après Investissement, avant de continuer sur les autres pages.
4. Vérifier que tcgcsv répond : il a refusé (401) après environ 1 600 demandes de ma part le 22/12. Une seule demande, sans contourner. Le site en ligne n'a pas été vérifié sur ce point.
5. Essai avec un ami toujours à faire : message, carte envoyée, appel vidéo en wifi puis en 4G.

## Goûts à respecter
Rond, coloré sans être enfantin (pas de violet, pas de halo pastel), images des cartes en avant, pages remplies et rapides.
Pas de slogans, pas de « vrai », pas de « · », pas d'emoji, pas de petits surtitres, pas de fondus, pas de grands panneaux noirs dans l'appli.
Jamais le même logo sur plusieurs tuiles. Textes en français simple, traduits dans src/i18n/en.ts et es.ts (un test le vérifie).

## Outils
docs/outils-essai : v.mjs (captures, grosse collection), vs.mjs (petite collection), net.mjs (vitesse), sq.mjs (coins carrés), sh.py (planche d'images).
Les chemins /private/tmp/… en haut des fichiers sont à changer. Serveur local : npx vite --port 5192.

## Règles
Publier (git push) seulement avec son accord, à chaque fois. Ne jamais demander un mot de passe ou une clé secrète.
Ne pas enregistrer docs/RESUME-2026-12-21-nuit.md. Ne pas toucher à Luxie (saas-etudiant).

## Retours de test du 22/12 nuit (publié avec accord)
- Photos : la recherche et la fiche trouvent toujours une photo (`enPhoto`, `picFallback`). Collection Classique rangée avec son extension (`parentSet`).
- Même total partout (`fullCount`, 191 pour le 30e). Sous-titre : officielles, secrètes, séries spéciales. Raretés manquantes cherchées par Statistiques.
- Noms TCGplayer Pokémon en français (`pokeTcgFr`) ; les Dresseurs et Objets restent en anglais.
- Fiche : un prix, une courbe, le reste dans « Voir plus ». « Pour finir » : total sans les cartes hors de prix (`withoutDear`).
- Total retiré de Catalogue et Statistiques, blocs vides cachés, IA en petit bouton.
- Pas testé en réel : scanner, import CSV, amis, réponse de l'IA.
