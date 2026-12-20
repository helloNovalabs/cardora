# Cardora : où on en est (20/12/2026, nuit)

Projet : ~/Downloads/cardora (React + TypeScript + Vite). Site : https://cardora-ecru.vercel.app
`git push` sur main = publié. Toujours avec mon accord.
Avant : docs/RESUME-2026-12-20-soir.md (accueil, carte, connexion, Positions, Portefeuille, Scellé,
Achats et ventes, Mon compte).

## La refonte du design est FINIE
Toutes les pages ont le même style : un bloc noir (#17171A) en haut avec les chiffres utiles,
noir et blanc, vert/rouge seulement sur les chiffres, vrais logos.
Pièces communes (src/theme.css) : `.cs-sum` (le bloc noir), `.cs-total` (grosse valeur à gauche),
`.cs-prog` / `.cs-bar` / `.cs-facts` (barre et chiffres à droite), `.cs-next` (ligne du bas avec un bouton),
`.mk-hero` / `.mk-games` (recherche et logos des jeux dans le bloc noir).

## Fait et EN LIGNE cette nuit (vérifié sur le vrai site)
- 6a18e53 : Ma collection.
  - Classeurs : valeur, gain sur le prix payé, « 120 cartes sur 908 » avec barre, classeurs / complets /
    cartes à trouver, et le classeur le plus près d'être fini avec « Ouvrir le classeur ».
  - Toutes mes cartes : valeur, gain, cartes / différentes / en double / gradées, « Prix mis à jour »
    dans le bloc ; filtres en pastilles avec leur nombre, logos des jeux à droite (comme Positions).
  - Envies : « Tout acheter aujourd'hui », économie aux prix visés, voulues / à ton prix / avec une cible ;
    filtres en pastilles.
  - Statistiques avait déjà son bloc noir : pas touché.
- 6761b56 : Catalogue : bloc « Ta collection » avec un raccourci par jeu (logo, cartes, classeurs, valeur).
  Caché quand on n'a aucune carte. Logos dans des pastilles blanches (foncées en mode sombre).
- ddfe575 : Marché : recherche, langue et logos des jeux dans le bloc noir.
  Corrigé au passage : noms proposés invisibles, liste qui passait sous les boutons,
  « Naruto Card Game » (sans logo) invisible dans « Autres jeux ».
- 8d720fb : Ajouter : « Chercher à la main » dans le bloc noir.
  Corrigé : le + sur les cartes trouvées était invisible (foncé sur rond noir), il est blanc.
- Contrôles verts à chaque fois (159 tests). Essais réels en ligne : recherche « Pika » au Marché
  (6 noms, 44 résultats), ajout de « Mewtwo » (120 cartes avant, 121 après).
- Une ligne par page ajoutée dans les Nouveautés (src/lib/news.ts), traduite en anglais et en espagnol.

## Extensions manquantes : ajoutées et EN LIGNE (b672a45)
- Contrôle jeu par jeu de ce que Cardora affiche face à la liste complète de TCGplayer.
  Pokémon était déjà complet (jusqu'à Règne Delta). Les autres jeux aussi, sauf Lorcana et Yu-Gi-Oh!.
- Ajoutées depuis TCGplayer (fonction `missingFromTcg` dans src/lib/games.ts, ids « tcg-<groupe> ») :
  - Lorcana (6) : Illumineer's Quest Vol au Palais et Deep Trouble, promos Disney100 / D23 / Promo Cards,
    le prochain chapitre Into the Inkdark (rayon « À venir »).
  - Yu-Gi-Oh! (75) : Speed Duel récents (Battle City Finals, 250 cartes), éditions spéciales (SE),
    calendriers de l'Avent, promos. Les SE vont dans « Coffrets et éditions spéciales ».
- Chaque extension s'ouvre avec cartes, photos et prix. Clés à part « jeu:tcg-<produit> » :
  jamais mélangées avec les cartes déjà en collection.
- Test src/lib/missingTcg.test.ts (163 tests en tout). Ligne ajoutée dans les Nouveautés.
- F1 : seulement 6 albums, aucune autre source trouvée.

## Pas vérifié
- Vrai iPhone (affichage, scan avec la caméra, scan d'une page).
- Ces pages avec mon vrai compte connecté (vues avec la collection d'essai de Claude : 120 cartes, 5 classeurs).
- Chiffre « Hier » du Portefeuille : gonflé quand on ajoute beaucoup de cartes d'un coup (pas changé).

## Prochaine étape
- Rien de commencé. Idée plus ancienne : logos des autres jeux.

## Règles
- Style : boutique sobre, noir et blanc. Pas d'anglais mélangé au français. Pas de titres tout en capitales,
  pas de « → » ni de « · ». Logo Cardora d'une seule couleur.
- Jamais une carte ni un booster à la place d'un logo, jamais le même logo sur plusieurs tuiles.
- En français, les articles proposés doivent être en français.
- Tout nouveau texte passe par tr('…') et se traduit dans src/i18n/en.ts et es.ts.
- PPT_API_KEY : je la colle moi-même dans Vercel (ne pas l'envoyer à Claude).
- Contrôles avant d'enregistrer : `npx vitest run ; npx tsc -p tsconfig.app.json --noEmit ; npx vite build ; node scripts/scan.test.ts ; node scripts/identify.test.ts`
- Aperçu local : serveur « cardora » (port 5191).
- Supabase de Cardora (projet rjnodshmmhdkfskmqwbf) : les réglages, c'est moi qui les fais.

## Reste de mon côté
- Essayer l'appli sur mon iPhone, connecté avec mon vrai compte (surtout le scan avec la caméra).
- Cliquer sur un lien Cardmarket depuis une carte française et dire si les offres sont bien en français.
- Coller PPT_API_KEY dans Vercel.
- Surveiller le premier e-mail d'alerte de vente.
