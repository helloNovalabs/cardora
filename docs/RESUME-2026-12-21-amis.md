# Cardora : résumé pour la prochaine conversation (21 décembre 2026, fin de nuit)

Projet : `~/Downloads/cardora` (React 19, TypeScript, Vite). En ligne : https://cardora-ecru.vercel.app
(Le dossier `saas-etudiant` est Luxie, un autre projet : ne pas y toucher. Chaque commande doit commencer par `cd ~/Downloads/cardora`.)

## Ce que j'ai demandé, et où on en est

Ma demande en cours, mot pour mot : « mes le truc mtn ou on peut ajouter des amie creer un vrai truc ou on met une photo de profil ».

**Fait, pas publié**
- `supabase/007_amis.sql` : la base des amis (photo, pseudo, demandes, blocage, échanges). Essayée sur une base jetable : tous les tests passent. **Pas encore lancée dans Supabase.**
- `scripts/amis/base.test.mjs` : ces tests. Pour les relancer : dossier vide, `npm i @electric-sql/pglite`, y copier le fichier, `node base.test.mjs`.

**À faire : toute la partie visible (aucune ligne d'écran n'est écrite)**
1. **Photo de profil** : dans Mon profil, toucher le rond ouvre un panneau avec « Mettre une photo » (téléphone ou ordinateur, cadrage dans un rond avec déplacement et zoom), « Prendre une de mes cartes » (existe déjà) et « Retirer ma photo ». Image réduite à 256 × 256 en JPEG, 60 000 caractères au plus, envoyée par `save_person`. La montrer aussi en haut de l'appli (`Avatar` dans `src/App.tsx`).
2. **Page Amis** (`/amis`, onglet dans Ma collection) : choisir son pseudo la première fois, case « Mes amis voient mes cartes et mes envies », ajouter par pseudo exact ou par lien d'invitation (`/amis?i=<code>`), demandes reçues et envoyées, liste d'amis, pastille quand il y a du nouveau.
3. **Page d'un ami** (`/amis/<id>`) : ses cartes, ses envies, et « Vous pouvez vous arranger » : ses cartes que je veux, mes cartes qu'il veut. Retirer, bloquer, signaler.
4. **Échange avec un ami** : dans `src/pages/Exchange.tsx`, un onglet « Cartes de Léa » quand on arrive avec `?ami=<id>`, un bouton « Envoyer à Léa » (`send_trade`), puis Accepter ou Refuser de l'autre côté. Garder l'envoi par lien.
5. Traductions (en, es), nouveautés, tests, vérification à l'écran, puis demander mon accord.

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
- Vérifications : `npx vitest run`, `npx tsc -p tsconfig.app.json --noEmit`, `npx vite build`, `node scripts/scan.test.ts`, `node scripts/identify.test.ts` (206 tests bons à 81cd889).
- Serveur d'aperçu : « cardora », port 5191. Essais à l'écran : `docs/outils-essai` (collection d'essai et parcours ; adapter le dossier `S` en haut de chaque fichier).
- `docs/RESUME-2026-12-21-nuit.md` a des changements à moi, non enregistrés : ne pas l'enregistrer sans me demander.

## Après les amis
Yu-Gi-Oh! (voir `docs/RESUME-2026-12-21-nuit.md`).
