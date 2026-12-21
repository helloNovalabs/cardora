# Cardora : résumé du 21 décembre 2026 (soir)

Projet : ~/Downloads/cardora (React + TypeScript + Vite). Site : https://cardora-ecru.vercel.app.
`git push` sur main = publié. Toujours avec mon accord.

## Fait aujourd'hui

1. **Prix gradés Pokémon : EN LIGNE**
   - `api/graded.ts` demande `limit=1` à Pokémon Price Tracker. Sans ça, une carte coûtait 100 crédits, toute la formule gratuite.
   - J'ai collé PPT_API_KEY dans Vercel et republié. Vérifié : Dracaufeu-ex 199/165 montre 34 notes (PSA 10 : 1 270 €).
   - Le prix eBay non gradé n'existe pas chez Pokémon Price Tracker (ventes gradées seulement). L'API d'eBay ne donne gratuitement que les annonces en cours. eBay n'entre donc pas dans la moyenne.
   - À la place : un lien « Voir les ventes sur eBay » sur la fiche d'une carte (ventes terminées, cartes gradées écartées). EN LIGNE.
   - Licence : la formule gratuite sert à un usage personnel ou avant le lancement. Dès que Cardora rapporte de l'argent (même par la publicité), il faut la formule Business (99 $ par mois).
2. **Relevé des 55 jeux** (cartes, photos, prix, avec le vrai code de l'appli)
   - Yu-Gi-Oh! récent était à moitié vide. Corrigé avec TCGplayer (`ygoMissing` dans `src/lib/ygo.ts`, `tcgSetByName` dans `src/lib/tcg.ts`). Blazing Dominion passe de 1 à 131 cartes. EN LIGNE (bcb83ae).
   - Pokémon : complet (2 049 cartes vérifiées une par une).
   - Naruto : le jeu sort en juin 2027, TCGplayer n'a que 3 promos.
   - Akora et Kryptik : TCGplayer n'a aucun prix de marché pour ces cartes.
   - Photos qui manquent à la source : vieilles extensions Pokémon japonaises, Decks des Championnats du monde, MetaZoo.
3. **Écran de connexion refait : PAS PUBLIÉ** (commit f7cb085, local)
   - J'avais trouvé la page de classeur « trop IA » : 9 cartes célèbres, slogan, faux trous d'anneaux, rangée de logos.
   - Remplacée par « Les prix de ce matin » : les 7 cartes les plus chères des dernières extensions, leur prix Cardmarket du jour et leur variation sur 7 jours, en liste à filets fins sur le panneau noir. 3 lignes sur téléphone.
   - Fichiers : `src/components/AuthScreen.tsx` (MarketBoard), `src/auth.css`.
   - Vérifié sur ordinateur en local. Reste : regarder la version téléphone, puis publier avec mon accord.

## À faire dans la prochaine conversation : les extensions sans logo

Relevé : environ 3 400 extensions n'ont pas de logo. Leur tuile montre seulement le code écrit en gris (« BT27 »). Seul Magic a un logo partout.
Les plus touchés : Pokémon japonais 460, Vanguard 273, Yu-Gi-Oh! 202, Weiss 179, Flesh and Blood 111, Digimon 110, Dragon Ball Super 105, Force of Will 103, One Piece 65, Dragon Ball Fusion World 55, Pokémon 45, Star Wars Unlimited 36, Gundam 28, Lorcana 18, Riftbound 12, et toutes les extensions des petits jeux.

J'ai choisi « le meilleur » : la solution 2.
1. Une tuile dessinée et soignée pour toute extension sans logo : couleurs du jeu, code en grand, nom de l'extension. Jamais une carte, jamais un booster, jamais deux tuiles pareilles. Elle couvre tout tout de suite. Composant : `src/components/SetLogo.tsx` (aujourd'hui `sl-code` / `sl-name` en gris).
2. Puis les vrais logos officiels, jeu par jeu, rangés dans `public/logos/ext` et branchés dans `src/lib/extLogos.ts` (comme One Piece et Lorcana). Ordre : Pokémon japonais, Yu-Gi-Oh!, One Piece, Lorcana, Pokémon, Dragon Ball Fusion World, Digimon, Star Wars Unlimited, Gundam, Riftbound.
   - Digimon essayé : le site officiel (world.digimoncard.com/products) ne montre que les boosters, pas de logo seul. Il faut une autre source.
   - TCGdex japonais : aucun logo d'extension.
   - Le CDN TCGplayer ne publie pas de logos d'extension (403).

## Règles à garder
- Style sobre noir et blanc, façon boutique. Pas d'anglais mêlé au français, pas de « → » ni de « · », pas de titres en capitales. Je trouve vite que ça « fait IA » : de vrais chiffres et de vraies choses plutôt que des slogans et des décors.
- Tout texte nouveau passe par `tr('…')` et se traduit dans `src/i18n/en.ts` et `es.ts`.
- Contrôles : `npx vitest run ; npx tsc -p tsconfig.app.json --noEmit ; npx vite build ; node scripts/scan.test.ts ; node scripts/identify.test.ts`.
- Aperçu local : serveur « cardora » (port 5191, ou 5192 s'il est pris).
- Supabase (projet rjnodshmmhdkfskmqwbf) : c'est moi qui fais les réglages. Les clés secrètes : c'est moi qui les colle, jamais envoyées à Claude.
