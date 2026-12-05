# Cardora — reprise (22/11/2026)

## Le projet
Cardora = appli web (site installable sur téléphone) pour collectionneurs de cartes TCG.
Concurrent à battre : MonPrice (avis lus : abonnement 6–7 €/semaine, prix faux, cartes FR/JP mal gérées,
pas de prix gradés, collections bloquées, tout perdu en changeant de téléphone).
Promesse : « Cardora te dit combien coûte la fin de ta collection, et quelles cartes valent le coup d'être gradées. »
Honnêteté : prix en euros avec la source, jamais de prix inventé.

## Où c'est
- Dossier : `~/Downloads/cardora` (React 19 + Vite + TypeScript + react-router). Git local, branche main, pas encore de dépôt GitHub.
- Conception : `docs/conception.md`.
- Lancer en local : config « cardora » (port 5191) dans `~/Downloads/saas-etudiant/.claude/launch.json`, ou `npm run dev`.
- Vérifier les types : `npx tsc -p tsconfig.app.json --noEmit`.

## Style (refait le 21/11, commit 5f39d7d)
- Polices locales : Bricolage Grotesque (titres, montants) + Figtree (texte), via @fontsource.
- Un seul effet fort : le reflet holo `--foil` (violet #8B6CFF → rose #F472B6 → cyan #67E8F9 → lavande), réservé au logo, aux gros montants, à la progression et au bouton principal.
- Logo : deux cartes en éventail (`src/components/Brand.tsx`). Montants qui défilent (`CountUp`).
- Ordinateur : barre latérale avec valeur de la collection + compte. Téléphone : barre flottante 3 onglets + bouton holo « + ».
- Classeur en double page sur ordinateur, glisser au doigt sur téléphone. Extensions en tuiles avec logo.

## Choix faits avec l'utilisateur
- Téléphone d'abord (site installable / PWA). Ordinateur = consultation (voir tout, sans scanner ni ajouter) une fois les comptes faits.
- Couleurs : noir + violet, **pas d'or**. Fond #0D0B14, cartes #1A1626, violet #7C5CFF, lavande #C4B5FD, vert #4ADE80, rose-rouge #FB7185.
- L'utilisateur veut du beau, de l'interactif et du clair. Il est débutant : lui parler en français simple.

## Ce qui est fait (commits d421619 puis 055233c)
- 5 jeux, sources gratuites :
  - Pokémon en français : api.tcgdex.net, prix Cardmarket €.
  - Yu-Gi-Oh! en français : YGOPRODeck, prix Cardmarket €.
  - Magic : Scryfall, €.
  - One Piece : optcgapi.com, $ (images marquées « SAMPLE »).
  - Lorcana : api.lorcast.com, $.
  - Les dollars sont convertis ×0,92 pour les totaux.
- Foot et F1 sont marqués « bientôt » (pas de source de prix gratuite).
- Classeur de 9 cartes par page (manquantes en gris), mode « Cocher mes cartes », filtres.
- « Combien pour finir ? » : total, cartes les moins chères à acheter, cartes les plus chères qui manquent, barre « tu as / reste ».
- Fiche carte : carte holo 3D, courbe de prix (moyennes 30 j, 7 j, 1 j, aujourd'hui), « Ça vaut le coup de grader ? » (PCA, CollectAura, PSA, seuil de rentabilité, lien vers les ventes eBay, calcul du gain).
- Accueil : écran de bienvenue (cartes en éventail, 3 étapes), puis valeur de la collection, donut par jeu, anneaux de progression, top 5 des cartes.
- Recherche par nom (tous les jeux sauf One Piece). Confettis quand un classeur est complet. Boutons « ? » d'explication.
- Collection gardée dans le navigateur (localStorage, clé `cardora-collection-v1`).

## Investissement + objets scellés (22/11)
- Nouvel onglet **Investir** (`/investir`, `src/pages/Invest.tsx`) : valeur totale (cartes + scellé), plus-value par rapport au prix payé, courbe jour par jour (30 j / 3 mois / tout), part cartes / scellé, « Ce qui bouge » (prix du jour vs moyenne 30 j), meilleures affaires.
- **Prix d'achat** d'une carte : encadré « J'ai payé » sur la fiche carte (champ `buy` dans la collection).
- **Objets scellés** (booster, display, ETB, coffret, tin, deck) : ajout dans une fenêtre, extension cherchée dans la liste du jeu (logo repris). Prix saisis par la personne (pas de source gratuite), bouton « Voir les prix sur Cardmarket », alerte « Prix à revérifier » après 30 jours. Sans prix du jour, on compte le prix payé.
- Visuels : les produits scellés sont **dessinés en CSS** aux couleurs du jeu avec le logo de l'extension (`src/components/Sealed.tsx`, styles `src/invest.css`). Les extensions sans logo montrent un petit booster + le code.
- Historique : une ligne par jour (`history`), notée quand on ouvre l'appli. Tout est dans le même JSON que la collection : **pas de SQL à lancer**. La fusion (`merge.ts`) réunit scellé et historique (test mis à jour).

## Publication
- **En ligne : https://cardora-ecru.vercel.app** (depuis le 20/11, vérifié).
- Code sur GitHub : `helloNovalabs/cardora` (privé), clé d'accès `~/.ssh/cardora_deploy` (réglée dans `core.sshCommand`).
- Projet Vercel « cardora » (équipe julian-a0ff) relié au dépôt : **chaque `git push` sur main publie le site**, sans code 2FA.
- La CLI Vercel reste déconnectée (code 2FA de l'appli d'authentification introuvable) : ne pas s'en servir, passer par git push.

## Comptes (21/11)
- Supabase sur un **nouveau compte** de l'utilisateur : organisation Cardora, projet `cardora` (rjnodshmmhdkfskmqwbf, Irlande). Clé publishable dans `src/lib/supabase.ts`.
- Table `collections` (une ligne JSON par personne, RLS) : `supabase/001_collections.sql` (déjà exécuté).
- Site URL + redirection `https://cardora-ecru.vercel.app/**` réglés.
- Sans SMTP perso, Supabase envoie un **lien** (pas de code) et seulement ~2 e-mails/heure. La page « Mon compte » gère lien et code.
- **22/11 : code à 6 chiffres + suppression de compte codés.** Page « Mon compte » : « Recevoir mon code », puis on tape le code (le lien marche encore en secours). Bouton « Supprimer mon compte » (2 étapes, option pour effacer aussi l'appareil) qui appelle la fonction SQL `delete_my_account` : `supabase/002_supprimer_compte.sql` exécuté le 22/11 (vérifié).
- Réglages Supabase pour le code (FAITS le 22/11, vérifiés) : SMTP Brevo (hôte smtp-relay.brevo.com, port 587, identifiant SMTP Brevo xxx@smtp-brevo.com, mot de passe = clé SMTP collée par l'utilisateur lui-même), expéditeur vérifié dans Brevo, nom « Cardora » ; modèles « Confirm signup » et « Magic link » = contenu de `docs/a-coller/email-code.html` (contient `{{ .Token }}`) ; limite d'e-mails mise à 100/heure (Brevo gratuit = 300/jour, partagés avec Luxie et Nuro). Expéditeur : Cardora, clé SMTP Brevo « Cardora ». Reste : vrai test sur téléphone.
- Fusion à la connexion : `src/lib/merge.ts` (test : `node --experimental-strip-types scripts/merge.test.ts`). Synchro : `src/lib/sync.ts`.

## À faire ensuite
1. ~~Publication durable~~ : fait (cardora-ecru.vercel.app).
2. ~~Comptes~~ : faits le 21/11 (voir « Comptes » plus haut). Code, suppression et réglages Supabase/Brevo faits le 22/11 ; reste un vrai test sur téléphone.
3. Scanner par la caméra (IA : coût par scan à prévoir).
4. Vrais prix gradés (source payante, par ex. PriceCharting).
5. Échanges entre potes (« Lucas a 3 cartes qu'il te manque »).
6. Stocker nous-mêmes les images Yu-Gi-Oh! (YGOPRODeck interdit de les charger directement chez eux) et trouver des images One Piece sans « SAMPLE ».
7. Cartes de foot et de F1.
8. Plus tard : prix automatiques du scellé (source payante, ex. PriceCharting ou Cardmarket API pro).


## 22/11 : 32 jeux, foot, F1, gradation (commit fe6422a)
- Jeux en plus via TCGCSV (données TCGplayer, mises à jour chaque jour) : src/lib/tcg.ts. Le site passe par /tcg/… (vercel.json et vite.config.ts renvoient vers tcgcsv.com). Liste des jeux et numéros de catégorie : src/lib/games.ts.
- Foot (Panini Coupe du monde 2026 + mise à jour) et F1 (Topps Chrome 2025) : listes dans src/data, cartes dessinées (src/components/CardFace.tsx). Pas de prix automatique : la personne note le prix, avec des liens eBay.
- Classeurs : toutes les extensions, rangées par série ou année, « À venir » signalé, tri.
- Extension : tri, filtre rareté, produits scellés avec photo et prix (bouton Ajouter → Investissement, prix mis à jour tout seul une fois par jour).
- Carte : gradation (société + note + valeur), affichée dans un boîtier ; la valeur gradée remplace le prix brut dans les totaux.
- À faire : ajouter d'autres albums de foot (Ligue 1, Champions League) et d'autres séries F1 quand les listes officielles sont trouvées.

## 22/11 (soir) : photos, présentation, scanner, boutique (commits 3b5ec5f → 9235ca1 + correctif)
- Foot / F1 : vraies photos des vignettes `https://www.laststicker.com/i/cards/{album}/{n}.jpg` (`sportPhoto` dans `src/lib/sport.ts`, table `LS` des numéros d'album). Coupe du monde : numéro en minuscules sans espace (`mex1`). Si la photo manque : le dessin (`SportFace` dans `CardFace.tsx`). Couverture d'album = `logo` du set. Crédit affiché dans le classeur.
- Extensions sans logo : `SetCover` cherche le booster (sinon la boîte, sinon une belle carte) dans TCGCSV quand la tuile s'affiche, 3 à la fois, et le garde (`cardora-covers` dans le stockage). Yu-Gi-Oh! : `set_image` de YGOPRODeck.
- Présentation : `/decouvrir` (`src/pages/Landing.tsx`, `src/landing.css`), hors du cadre de l'appli. Montrée une fois quand la collection est vide (`src/lib/seen.ts`). Lien « Revoir la présentation » sur l'accueil vide.
- Scanner : page Ajouter, « Prendre une photo » → `src/lib/scan.ts` (Tesseract.js chargé à la demande, lit sur l'appareil ; l'outil et les langues sont téléchargés depuis jsdelivr). Cherche les noms lus un par un, met en premier la carte au bon numéro. Jeux : Pokémon, Yu-Gi-Oh!, Lorcana, Magic.
- Boutique : `/boutique` (`src/pages/Shop.tsx`), 5e onglet. 6 dernières extensions par ordre d'ajout TCGplayer (pas par date : de vieilles extensions ont des dates changées), produits scellés avec photo, prix TCGplayer en €, liens Cardmarket + TCGplayer, « Je l'ai » → scellé. Cardora ne vend rien.
- Reste possible : scanner en direct (vidéo), affiliation Cardmarket/TCGplayer si l'utilisateur le veut, test réel sur téléphone.

## 23/11 : style « Holo noir »
L'utilisateur trouvait l'ancien look (violet, dégradés) « enfantin » et « comme tous les SaaS ». 3 styles montrés (La Dalle, Holo noir, Rouge enchères) ; pas de préférence, Holo noir choisi.
- `src/theme.css` chargé en dernier : noir #000, blanc, gris #8C8C92 ; couleur seulement dans le reflet holo `--holo` (#FF3D6E, #FFD23D, #3DFF9C, #3DC8FF, #A23DFF).
- Titres et chiffres : Anton en capitales ; texte : Hanken Grotesk. Boutons pilules ; principal blanc avec anneau holo animé (bordure `padding-box`/`border-box`, pas de pseudo-élément : il passait devant).
- Demande en attente : « les différentes langues, un truc stylé » (à préciser : langue de l'appli ou langue des cartes FR/EN/JP).

## 23/11 : langues et recherche en boutique
- Boutique : chercher n'importe quelle carte (photo, prix, liens Cardmarket, TCGplayer, eBay).
- Chaque carte a sa langue (FR, EN, JP, DE, ES, IT, PT, KO, ZH) : `src/components/Lang.tsx`.
- Appli en FR, EN, ES : `src/lib/i18n.ts`. Le texte français sert de clé ; traductions dans `src/i18n/en.ts` et `es.ts`. Tout nouveau texte passe par `t()` / `tr()` et s'ajoute aux deux fichiers.
- Le prix affiché reste « toutes langues » : pas de prix par langue, pour ne pas inventer.

## 23/11 (suite) : marché, Pokémon unique, langue simple
- Concurrents regardés : Collectr, PokeDATA, TCGinvest, ZebraDex, BoostaCote, CollectHolo.
- Pokémon = un seul jeu ; la langue se choisit sur sa page (`src/lib/pokeLang.ts`). Le japonais reste `pokemonjp` en coulisses (`PICK_GAMES` le cache).
- Un seul composant de langue : `src/components/LangMenu.tsx`. Langue de l'appli : page Mon compte (et accueil de présentation).
- Marché (`/boutique`) : hausses, baisses, plus chères, par budget (`src/lib/market.ts`, 48 cartes rares des 16 dernières extensions, vrais prix Cardmarket).
- Investir : envies + prix cible, « Cet échange est juste ? », répartition, export Excel (`src/components/InvestTools.tsx`).
- Éventails d'extensions : adresses d'images déduites, sans appel API (trop d'appels = blocage TCGdex).
- Idées suivantes : outil de centrage, historique long des prix (il faudrait enregistrer les prix chaque jour côté serveur).


## 23/11 : accueil et présentation redessinés
- `/decouvrir` : mur de vraies cartes (`CardWall`), bandeau des prix, classeur d'essai avec vrais prix Cardmarket, classement de ce qui monte, outils, jeux.
- Accueil : grande valeur + 3 plus belles cartes en éventail, classeurs avec leurs cartes. Accueil vide : recherche directe (`/ajouter?q=`).
- Fiche d'une carte redessinée : grande carte, nom et prix géants, onglets Prix / Acheter / Ma carte / Grader.
- Page noire évitée : une erreur 404 reçue pendant une publication restait gardée un an par le navigateur. `index.html` et `public/sw.js` redemandent maintenant le fichier au serveur. Les adresses avec un point (`sv03.5`) marchent en lien direct.

## 28/11 : logo BRILVA Labs + concurrents + import
- Logo BRILVA Labs « Un projet de » tout en bas de la présentation et de l'accueil (sans lien : l'utilisateur ne veut pas de page Mentions légales).
- `docs/concurrents.md` : ~45 applis et sites (investir + enregistrer ses cartes) et les idées qui manquent.
- Import d'une collection (page Ajouter, `src/lib/importCsv.ts`, `src/components/ImportBox.tsx`) : CSV de Collectr, Dex, Dragon Shield, TCGplayer ou tableur ; colonnes reconnues par leur nom ; Pokémon cherché par nom + numéro (TCGdex en/fr, `name=eq:` puis contient), Magic/Yu-Gi-Oh!/Lorcana par la recherche + numéro ; une carte n'est ajoutée que si le numéro correspond ; les lignes non trouvées sont listées. Prix payé et gradation repris tels quels.
- Suite proposée : alertes e-mail au prix cible, historique long des prix côté serveur, outil de centrage.

## 28/11 : alertes prix cible
- Accueil : bandeau holo « X est à ton prix » quand une envie passe sous son prix cible (prix revérifiés une fois par visite, `WishAlert` dans `InvestTools.tsx`).
- Investir > Mes envies : case « Me prévenir par e-mail » (il faut un compte ; réglage `alerts.email` dans la collection, gardé par `merge.ts`).
- Serveur `api/alerts.ts` (fonction Vercel), lancé chaque matin à 7 h UTC (`crons` dans vercel.json ; `api/` exclu de la redirection vers index.html). Prix : Pokémon TCGdex, Magic Scryfall, Yu-Gi-Oh! YGOPRODeck, Lorcana Lorcast. Un seul e-mail par personne, via l'API Brevo. Table `alert_sent` (`supabase/003_alertes.sql`) : pas deux fois la même alerte ; si le prix remonte, la ligne est effacée.
- Réglages à faire par l'utilisateur (sinon le serveur répond « Réglages manquants », rien n'est envoyé) : lancer 003_alertes.sql ; dans Vercel : SUPABASE_SECRET_KEY, BREVO_API_KEY, ALERT_FROM (expéditeur vérifié Brevo), CRON_SECRET ; puis redéployer. Test : Vercel > Settings > Cron Jobs > Run.
- 02/12 : ALERT_FROM mis dans Vercel (Config, Production) = l'expéditeur vérifié Brevo. Restent à faire par l'utilisateur : SQL 003 (Chrome est connecté au Supabase de Nuro, pas de Cardora), BREVO_API_KEY, SUPABASE_SECRET_KEY, CRON_SECRET, puis republier.

## 02/12 : Supabase relancé, SQL 003, jeux
- Le projet Supabase Cardora était EN PAUSE (inactivité, offre gratuite) : relancé le 02/12. Il se remet en pause après ~1 semaine sans visite : à surveiller (ou passer Pro).
- `alert_sent` créée (003 exécuté et vérifié). Restent BREVO_API_KEY, SUPABASE_SECRET_KEY, CRON_SECRET dans Vercel.
- One Piece passe sur TCGplayer (catégorie 68) : toutes les extensions (OP18, EB06, decks ST, cartes d'événement), produits scellés avec photo. Les anciennes cartes (extensions « OP-01 » d'optcgapi) s'ouvrent encore (`oldOnePiece` dans games.ts). Les images portent « SAMPLE » partout (Bandai), aucune source propre gratuite.
- 7 jeux ajoutés (TCGCSV) : UniVersus, Star Wars Destiny, Dragon Ball Z (Panini), Future Card Buddyfight, Transformers, Alpha Clash, Akora. WoW, KeyForge, Bakugan écartés (pas de numéros de cartes chez TCGplayer).

## 03/12/2026 : Marché, Collection, Investir
- Nouvelle page /collection « Toutes mes cartes » (src/pages/Collection.tsx), lien dans le menu ordinateur et sur l'accueil.
- src/lib/refresh.ts : prix de toutes les cartes remis à jour une fois par jour (clé locale cardora-prices-at), bouton « Mettre à jour ».
- Ventes : State.sales (store.ts sellCard / cancelSale, fusion dans merge.ts), fenêtre SellSheet (fiche carte onglet Ma carte, et liste de /collection).
- Investir : VsMarket, ByGame, Sales (src/components/InvestMore.tsx), bénéfice encaissé dans le haut.
- Marché : MarketIndex (indice Pokémon), SetTrends (extensions qui bougent), GameTop (autres jeux : cartes les plus chères + prix d'un set complet, via TCGCSV).

## 03/12/2026 (suite) : look pro + historique des prix
- Retour de l'utilisateur : « trop coloré, fais quelque chose de pro ». Passe noir et blanc à la fin de src/theme.css :
  plus de contours arc-en-ciel, plus d'éclat holo dans les cadres, barres blanches et grises, vert #3FB950 et rouge #F2555A calmes.
  Le reflet holo reste seulement sur les cartes. Courbe de valeur en blanc.
- Historique long des prix : supabase/004_historique_prix.sql (table price_history, lecture publique, écriture par le serveur).
  api/alerts.ts (cron 7 h) relève chaque matin le prix de toutes les cartes possédées ou voulues (Pokémon, Magic, Yu-Gi-Oh!, Lorcana, jeux TCGplayer)
  puis envoie les alertes si Brevo est réglé. Il faut seulement SUPABASE_SECRET_KEY + CRON_SECRET pour l'historique.
  Fiche carte, onglet Prix : « Historique du prix » (src/components/PriceHistory.tsx), 1 mois / 6 mois / 1 an / Tout.
- SQL 004 lancé et vérifié le 03/12 (lecture publique OK, écriture refusée aux visiteurs). À FAIRE PAR L'UTILISATEUR :
  et coller les clés dans Vercel. L'historique commence le jour où les deux sont faits.
- 03/12 soir : clés mises dans Vercel par l'utilisateur, republié. Lancement manuel (Vercel > Cron Jobs > Run) : réponse 200,
  journal « Cardora matin : collections 0, cards 0 » : la clé est bonne, mais aucune collection n'est encore enregistrée en ligne
  (personne n'est connecté avec des cartes). L'historique se remplira dès qu'un compte aura des cartes.
- 03/12 soir : le relevé suit aussi les cartes du Marché, même sans propriétaire (marketCards dans api/alerts.ts) :
  cartes rares Pokémon des 16 dernières extensions + les 15 plus chères des 4 dernières extensions One Piece et Riftbound (≈ 285 cartes).
- Premier relevé réel le 03/12 : 280 prix écrits dans price_history (vérifié en lecture publique).

## 03/12 (suite) : un prix pour chaque carte, prix gradés (1695654)
- Fiche carte Pokémon : prix TCGplayer si Cardmarket manque (aussi dans le relevé du matin), tableau « Selon la version » (Normale, Holo, Reverse, 1re édition) Cardmarket + TCGplayer.
- « Gradée, elle vaut » : médiane des ventes eBay par note (PSA 10, PSA 9, CGC, BGS…) via Pokémon Price Tracker. Fonction api/graded.ts, cache 5 jours dans la table graded_prices (SQL 005), 45 appels par jour au maximum.
- Ma carte gradée : valeur remplie toute seule (médiane −8 %) si l'utilisateur n'a rien mis. Calculateur de gradation : utilise la vraie médiane PSA/CGC 10.
- Autres jeux : boutons vers les ventes eBay terminées (PSA 10, PSA 9, CGC 10, PCA 10).
- RESTE : lancer SQL 005 dans Supabase Cardora ; l'utilisateur crée un compte gratuit pokemonpricetracker.com et colle PPT_API_KEY (Secret) dans Vercel, puis redéploie.
- Concurrents : docs/concurrents.md section 5. Prochains manques : état de la carte, centrage, EV d'un display, collection partagée par lien, population PSA.

## 03/12 (nuit) : deux espaces, Collection et Investissement (d4a801a)
- Interrupteur en haut (téléphone) / sous le logo (ordinateur), chaque espace a son menu de 5 onglets. src/lib/mode.ts retient l'espace et la dernière page de chacun.
- Collection : / (accueil), /collection, /jeux, /envies (Wishes.tsx), /stats (Stats.tsx).
- Investissement : /investir (Portefeuille, Invest.tsx), /investir/positions (prix payé modifiable dans le tableau), /investir/scelle (SealedPage.tsx + components/SealedSheet.tsx), /investir/journal (achats datés du jour d'ajout + ventes), /boutique (Marché + outil d'échange).
- Calculs communs : src/lib/portfolio.ts (positions, perf par période, summary).
- Idées suivantes : date d'achat réelle (aujourd'hui = date d'ajout), courbe « investi » à côté de la valeur, état de la carte, centrage, EV d'un display, collection partagée par lien, population PSA.

## 03/12 (nuit, suite) : vraie date d'achat (b2769c7)
- Owned.boughtAt / Sealed.boughtAt / Sale.boughtAt (facultatifs). `boughtOn(x)` = date notée, sinon date d'ajout. Gardés à la fusion des collections.
- Se note : fiche carte onglet Ma carte (« Achetée le »), fiche scellé (« Acheté le »), Positions (sous le prix payé, en gris tant que pas notée).
- Sert : Journal (achats au vrai jour, ventes « gardée 1 an »), rendement par an après 3 mois (`annualize` dans portfolio.ts) par position et pour le portefeuille, durée moyenne de placement (ligne pf-held), filtre « Sans date d'achat », tris Achat récent / ancien / Rendement par an, export Excel + import CSV (colonne date).
- Idées suivantes : courbe « investi » à côté de la valeur, état de la carte, centrage, EV d'un display, collection partagée par lien, population PSA.

## 03/12 (nuit, fin) : design (b8b2571) puis mode clair par défaut (d02fcc3)
- L'utilisateur trouvait l'appli « trop sombre, en bêta ». Choix fait par lui : clair par défaut + bouton sombre.
- Couleurs en variables dans src/theme.css : `:root` = clair, `:root[data-theme='dark']` = sombre d'avant. Utiliser `rgb(var(--ink))` / `rgba(var(--ink), a)` (encre), `rgb(var(--paper))` (texte sur encre), `var(--card)`, `var(--card-2)`, `var(--text-2)`, `var(--muted)`, `var(--dim)`, `var(--up)`, `var(--down)`, `var(--shadow)`. Ne plus écrire #fff / #000 en dur.
- src/lib/theme.ts + components/ThemeToggle.tsx ; index.html applique le choix avant l'affichage (clé localStorage cardora-theme).
- Bulles de confirmation : src/lib/toast.ts (`toast(texte, { img, action })`) + components/Toaster.tsx.
- fmt() remplace l'espace fine par une insécable (Anton n'a pas l'espace fine) ; `nb()` pour les nombres.
- index.css / invest.css / cards.css gardent de vieilles couleurs violettes, presque toutes écrasées par theme.css ; vérifié page par page en clair avec un script (restent les pastilles sombres posées sur les images, voulues).


## 04/12/2026 : page d'une carte (06bd914, en ligne)
- Fiche technique sous la carte (numéro, extension, jeu, rareté, sortie, illustrateur, PV, type, marque de règlement ; Pokémon via TCGdex `pokemonDetail`).
- Flèches carte précédente / suivante de l'extension (« 6 sur 207 »), aussi au clavier.
- Résumé « Ta carte » cliquable (ouvre l'onglet Ma carte), bouton Partager (partage du téléphone ou lien copié).
- Titre « Tendance sur 30 jours » + date de mise à jour du prix.


## 04/12/2026 soir : investissement à part + logos (ec692f4, en ligne)
- L'utilisateur ne voulait PAS l'interrupteur Collection/Investissement partout : ancien menu remis, une seule entrée « Investissement » avec ses onglets (`InvestTabs` dans App.tsx). `mode.ts` retient encore d'où l'on vient : l'onglet Investissement d'une carte n'apparaît que si on vient de /investir.
- `src/components/Marks.tsx` : `SetMark` (logo/symbole d'extension, Pokémon `symbol` ajouté à SetInfo), `GradeTag` (étiquettes PSA/CGC/BGS/SGC/PCA/CollectAura/TAG/ACE), `SealedPic` (photo TCGplayer trouvée par extension + type, cache localStorage `cardora-sealed-pics`).
- Courbe 30 j interactive (`PriceChart` + ligne du prix payé), comparatif de toutes les sociétés dans Gradation.

## 04/12/2026 nuit : refonte « Vitrine » (note de l'utilisateur : 3/10, « trop cubique »)
- Plus de colonne à gauche. Ordinateur : barre de menu qui flotte en haut (`TopBar` dans App.tsx, pastille noire qui glisse sous l'onglet, remesurée quand les polices arrivent). Téléphone : en-tête vitré + barre du bas (petite vibration au toucher).
- Paquet de cartes 3D `src/components/Deck.tsx` : on attrape la carte du dessus et on la lance (doigt ou souris), reflet holo sous le doigt, le paquet suit l'inclinaison du téléphone (iPhone : bouton qui demande la permission). Accueil vide : 6 vraies cartes rares ; accueil avec cartes : les 8 plus chères.
- Toutes les cartes penchent et brillent : `src/lib/tilt.ts` (un seul écouteur, liste de sélecteurs SEL).
- Vrais logos `src/components/Logos.tsx` : logos des jeux (Wikimedia) sur les tuiles et en bandeau qui défile, bandeau « Prix relevés chaque jour » avec Cardmarket, TCGplayer, eBay, PSA, CGC, Beckett.
- Styles dans `src/glow.css` (chargé en dernier) : coins arrondis, apparitions au défilement (CSS `animation-timeline: view()`), arrivée douce des pages, chargements qui brillent.
- 04/12 (suite) : l'accueil vide faisait « page de connexion » (titre + champ + bouton). Remplacé par une vitrine (choix de l'utilisateur) : bandeau « Cette semaine » qui défile (`MarketTicker` dans Market.tsx, vraies cartes du marché + prix + %), grand bloc noir avec le paquet des cartes chères qui montent (DEMO si le marché ne charge pas), boutons « Ajouter ma première carte » / « Comment ça marche », grille « Choisis ton jeu » en vrais logos + tuile « Les 39 jeux ». Plus de champ de recherche : loupe dans le menu (ordinateur et téléphone) vers /ajouter.
- 04/12 (fin) : Investissement façon appli de bourse (`src/components/Trade.tsx`) : `TradeHero` (bloc noir, grande valeur, courbe verte ou rouge selon la période avec halo, ligne de départ en pointillés, on parcourt la courbe au doigt et la valeur + la date suivent, périodes 1S 1M 3M 1A Tout, perfs Hier / 7 j / 30 j / 1 an / début en pastilles), `PosTicker` (mes cartes qui bougent sur 30 j), `Donut` (répartition par jeu), `Heatmap` (mosaïque taille = valeur, couleur = 30 j), `TradeRow` (image, nom, mini-courbe avg30→avg7→avg1→prix, prix, pastille). Positions : mini-courbe + pastille dans la colonne 30 j. Couleurs `--bull` / `--bear`.
- Logos officiels (Logos.tsx) : versions « jeu de cartes » depuis Wikipédia (Pokémon TCG, One Piece Card Game, Yu-Gi-Oh! TCG, Lorcana, Dragon Ball Super Card Game, Star Wars Unlimited (inversé en blanc), Digimon, Flesh and Blood, Vanguard, Sorcery, Panini pour le foot, Topps pour la F1). Sites : logos complets TCGplayer, eBay, PSA, Beckett ; Cardmarket et CGC en icône + nom (pas de logo libre trouvé).

## 04/12 (nuit) : plus de données
- Page d'une carte (Pokémon), onglet Prix : bloc « marché » (src/components/CardMarket.tsx) avec variation 7 j / 30 j, sens du prix, ventes d'hier, jauge d'agitation, fourchette des prix (le moins cher, prix moyen vendu, tendance, TCGplayer, ton achat) et site le moins cher. Les chiffres viennent de TCGdex (`market` ajouté à PokeDetail dans games.ts).
- Statistiques : en-tête noir avec la valeur de la collection et sa variation sur 30 jours, prix moyen d'une carte, part des plus chères ; camembert « Valeur par jeu » ; « Tes cartes par prix » (tranches de moins de 1 € à plus de 100 €).
- SQL 005 lancé le 04/12 (table graded_prices). Reste PPT_API_KEY à coller par l'utilisateur dans Vercel.

## 05/12 : écran d'entrée au téléphone
- src/components/Gate.tsx : au téléphone (ou appli installée), si pas connecté et pas « Essayer sans compte » (clé localStorage cardora-guest), un écran noir s'affiche à l'ouverture : logo qui apparaît puis monte, 3 cartes en éventail, puis « Créer un compte » (/compte?creer=1) et « Connexion » (/compte). Pas de page de présentation au téléphone. À l'ordinateur rien ne change.
- Session vue tout de suite via la clé localStorage sb-…-auth-token.
