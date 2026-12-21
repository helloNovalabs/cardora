# Cardora : résumé pour la prochaine conversation (21 décembre 2026, fin de nuit)

Projet : `~/Downloads/cardora` (React 19, TypeScript, Vite). En ligne : https://cardora-ecru.vercel.app
(Le dossier `saas-etudiant` est Luxie, un autre projet : ne pas y toucher. Chaque commande doit commencer par `cd ~/Downloads/cardora`.)

## Ce que j'ai demandé, et où on en est

Ma demande en cours, mot pour mot : « mes le truc mtn ou on peut ajouter des amie creer un vrai truc ou on met une photo de profil ».

**Fait et enregistré sur le Mac, PAS publié**
- `supabase/007_amis.sql` : la base des amis. **Pas encore lancée dans Supabase** (c'est moi qui la lance). Tests : `scripts/amis/base.test.mjs`.
- Photo de profil : `src/components/PhotoPanel.tsx`, `src/components/Face.tsx`, `src/lib/crop.ts`. Cadrage dans un rond, zoom, ou une de mes cartes, ou retirer. Visible aussi dans le menu.
- Page Amis (`/amis`, `src/pages/Friends.tsx`), page d'un ami (`/amis/<id>`, `src/pages/FriendPage.tsx`), mémoire des amis (`src/lib/friends.ts`), vérification de tout ce qui vient d'un ami (`src/lib/friendData.ts`).
- Échange avec un ami (`src/pages/Exchange.tsx`) : `?ami=<id>`, `&recu=<id échange>`, `&arranger=1`. L'envoi par lien reste.
- Cartes de sport sans photo : la boîte de la collection, le numéro, le nom, l'équipe et le logo du sport, au lieu d'un dessin vide (`SportCard` dans `src/components/CardFace.tsx`, `src/lib/sport.ts`, `src/cards.css`). 38 911 cartes sur 153 913 sont dans ce cas. Le site Topps est une boutique : il ne montre pas chaque carte.
- Traductions en et es, nouveauté du 21 décembre, 215 tests bons.

**Essayé** : parcours complet à deux comptes sur une base jetable avec le vrai script (`docs/outils-essai/am.mjs` ; `VIDE=1` essaie sans le script), ordinateur clair et téléphone sombre.
**Pas essayé** : vraie base Supabase, vrai iPhone, zoom à deux doigts, bouton Signaler, écrans en anglais et en espagnol.

**Reste à faire, dans l'ordre**
1. Lancer `supabase/007_amis.sql` dans Supabase (moi). Avant ça, la page dit « Les amis ouvrent bientôt ».
2. Publier (avec mon accord).
3. Essai réel avec deux comptes, dont un iPhone.
4. Page de confidentialité : il n'y en a pas, et il en faut une avec des photos et des amis.

### Points à ne pas oublier
- Fonctions de la base : `my_friends`, `save_person(p_pseudo, p_photo, p_show)`, `ask_friend(p_pseudo, p_code)`, `answer_friend(p_id, p_yes)`, `remove_friend(p_id, p_block, p_report)`, `friend_cards(p_id)`, `send_trade(p_id, p_link)`, `answer_trade(p_trade, p_yes)`.
- Réponses de `ask_friend` : envoye, amis, deja, moi, introuvable, pseudo, trop. De `save_person` : ok, pseudo, pris, photo.
- `save_person` : null ne change rien, une photo vide (`''`) la retire.
- Pseudo : 3 à 20 lettres, chiffres, `_ . -`, sans espace, unique. L'ancien pseudo du profil est libre (30 caractères) : proposer une version nettoyée.
- Un refus n'est pas annoncé à celui qui a demandé. Ce qu'on a payé, ses ventes et son budget ne sont jamais envoyés à un ami.
- Ce qui vient d'un ami n'est pas sûr : vérifier les textes, et n'afficher que des images venant des sites connus (tcgdex, tcgplayer-cdn, ygoprodeck, scryfall, lorcast, laststicker…).
- `readTrade` retourne l'échange pour celui qui reçoit ; celui qui a proposé doit pouvoir le revoir de son côté une fois accepté.
- Lien d'invitation : garder le code sur l'appareil avant la connexion, et laisser passer `/amis?i=` dans `src/components/Gate.tsx`.
- Tant que le script n'est pas lancé, la page doit le dire simplement, sans planter.
- L'utilisateur lance lui-même le script dans Supabase (projet rjnodshmmhdkfskmqwbf). Après, faire un essai réel avec deux comptes.
- Avec des photos et des amis, il faudra une page de confidentialité (je n'en ai pas trouvé dans Cardora).

## En ligne depuis cette nuit (81cd889, publié avec mon accord)
- 13 sports de plus, 137 collections, vraies photos (laststicker), collections européennes ou américaines selon la langue.
- Échange (`/echange`), Ma vitrine (`/vitrine`), grande boutique (`/boutique/rayons`), Mon profil refait, vrais logos des sites, prochaines sorties.
- Vérifiés sur le vrai site : sport, échange, vitrine. Boutique, profil et prochaines sorties : testés sur le Mac seulement.

## À essayer par moi
- Mon profil avec mon vrai compte ; un échange et une vitrine envoyés depuis l'iPhone.
- Les bonnes affaires et les conseils de l'IA avec mon vrai compte.

## Règles
- Supabase et les clés secrètes : c'est moi qui les règle et qui les colle.
- `git push` sur main publie le site : toujours avec mon accord, à chaque fois.
- Style sobre façon boutique, vrais chiffres et vraies cartes. Pas de grands aplats noirs, d'icônes dans des carrés noirs, de titres géants, de slogans, de « → », de « · » ni de titres en capitales. Pas d'anglais mêlé au français.
- Tout texte nouveau passe par `tr('…')` et se traduit dans `src/i18n/en.ts` et `es.ts`.
- Styles récents : `src/share.css`, chargé en dernier.
- Vérifications : `npx vitest run`, `npx tsc -p tsconfig.app.json --noEmit`, `npx vite build`, `node scripts/scan.test.ts`, `node scripts/identify.test.ts` (215 tests bons).
- Serveur d'aperçu : « cardora », port 5191. Essais à l'écran : `docs/outils-essai` (collection d'essai et parcours ; adapter le dossier `S` en haut de chaque fichier).
- `docs/RESUME-2026-12-21-nuit.md` a des changements à moi, non enregistrés : ne pas l'enregistrer sans me demander.

## Après les amis
Yu-Gi-Oh! (voir `docs/RESUME-2026-12-21-nuit.md`).
