# Ajouter : vrai scan par IA et scellé en vraies photos

Date : 05/12/2026. Projet : Cardora (`~/Downloads/cardora`).

## Pourquoi

L'utilisateur note Cardora 5/10 et se dit « très déçu » par l'ajout :

- le scan actuel lit les lettres de la photo (Tesseract, `src/lib/scan.ts`) et se trompe souvent ;
- la fenêtre « Ajouter un objet scellé » (`src/components/SealedSheet.tsx`) est moche : panneau sombre en mode clair, titre noir sur noir, compteur « Combien » invisible, booster dessiné au lieu d'une photo, extension à taper à la main.

L'ajout est le geste de base de l'appli : il doit être rapide, juste et beau.

## Ce qu'on veut (objectifs)

1. **Un vrai écran de scan** : la caméra s'ouvre dans Cardora avec un cadre en forme de carte. On vise, on appuie, l'IA reconnaît la carte, qui s'affiche en grand avec son prix, prête à ajouter. On enchaîne sans refermer la caméra (mode rafale). Sur ordinateur : déposer ou choisir une photo.
2. **Le scan marche aussi pour le scellé** : photo d'un booster, d'un display, d'un ETB, d'un coffret, d'un tin ou d'un deck, et Cardora retrouve le vrai produit (photo et prix TCGplayer).
3. **Ajout à la main du scellé en vraies photos** : jeu, puis extension choisie dans une liste avec son logo, puis les vrais produits de l'extension en photo avec leur prix. On touche le bon, on règle combien, le prix payé et la date, et c'est enregistré.
4. **La fenêtre du scellé suit le mode clair ou sombre**, et tout y est lisible.
5. **La recherche à la main des cartes reste**, en secours du scan.

## Hors du projet (non-objectifs)

- Plusieurs cartes sur une même photo (une carte ou un objet par photo).
- La page de présentation, le Pokédex et le tour complet de l'appli : ce sont des chantiers suivants.
- Une formule payante.

## Ce qui serait un échec, même si ça marche

- L'IA propose une carte fausse avec assurance et l'ajoute sans que l'utilisateur la voie : **rien n'est ajouté sans un toucher de l'utilisateur**.
- La clé Gemini se retrouve dans le code du site (elle doit rester sur le serveur).
- Un inconnu vide le quota : **scan réservé aux comptes, 30 scans par jour et par personne** (choix de l'utilisateur).
- Un écran qui garde le « look IA » (flèches, petits points, surtitres en majuscules) : l'utilisateur ne l'aime pas.

## Contraintes

- Hébergement Vercel, `git push` = publié, **toujours avec l'accord de l'utilisateur**.
- La clé IA : nouvelle clé Gemini (Google AI Studio, gratuite), **à part de celle de Luxie**, collée par l'utilisateur dans Vercel sous le nom `GEMINI_API_KEY`. Claude ne la demande ni ne l'écrit jamais.
- Modèle : `gemini-3.8-flash` (celui déjà utilisé par Luxie).
- Fonctions serveur Vercel dans `api/` (modèle : `api/graded.ts`, qui utilise déjà `SUPABASE_SECRET_KEY`).
- Corps de requête Vercel limité à 4,5 Mo : la photo est réduite sur l'appareil (environ 1 024 px de côté, JPEG) avant l'envoi.
- Base Supabase Cardora : un nouveau fichier `supabase/006_scans.sql` pour compter les scans par personne et par jour.
- Interface en français, anglais et espagnol (`src/i18n`).
- Vérifier les types avec `npx tsc -p tsconfig.app.json --noEmit`.

## Les façons de faire envisagées

- **A. Une IA qui regarde la photo (choisie par l'utilisateur).** Elle reconnaît la carte comme un humain, même de travers ou un peu floue, et marche pour le scellé. Il faut une clé et chaque scan coûte une fraction de centime (ou consomme le quota gratuit).
- **B. Comparer la photo aux images des cartes, sans IA.** Gratuit, mais fragile (photo bien droite et éclairée), et ne marche pas pour le scellé.
- **C. Garder la lecture des lettres en l'améliorant.** Rejetée : c'est elle qui déçoit aujourd'hui.

## Comment ça marche

### 1. Le serveur : `api/scan.ts`

- Reçoit : la photo (JPEG en base64) et le jeu choisi s'il y en a un.
- Vérifie la personne : jeton Supabase envoyé dans `Authorization`, contrôlé auprès de Supabase. Sans compte : refus, avec le message « Crée ton compte pour scanner ».
- Compte : une ligne par personne et par jour dans la table `scans` (SQL 006). Au-delà de 30 : refus, avec le message « Tu as fait tes 30 scans du jour, reviens demain ».
- Demande à Gemini une réponse en JSON strict :
  - `kind` : `card` ou `sealed` ;
  - `game` (pokemon, onepiece, magic, yugioh, lorcana, autre) ;
  - pour une carte : `name` (tel qu'imprimé), `name_en` si connu, `number` (ex. « 199/165 », « OP05-119 »), `set_name`, `set_code`, `lang` (fr, en, ja…), `rarity` ;
  - pour le scellé : `product_type` (booster, display, etb, coffret, tin, deck), `set_name`, `lang` ;
  - `confidence` de 0 à 1.
- Renvoie ce JSON et le nombre de scans qui restent aujourd'hui.

### 2. Retrouver la vraie carte ou le vrai produit (sur l'appareil)

- **Carte** : on cherche avec ce qui existe déjà (`searchCards` dans `src/lib/games.ts`), puis on classe en mettant en tête la carte dont le numéro et l'extension correspondent. One Piece et les autres jeux TCGplayer : on cherche dans les produits de l'extension reconnue (`src/lib/tcg.ts`), par numéro.
- **Scellé** : on trouve l'extension par son nom dans `listSets`, puis on choisit dans `tcgSealed(…)` le produit dont le nom correspond au type (booster, display…).
- **Si c'est sûr** (une seule carte correspond au nom, au numéro et à l'extension) : elle s'affiche en grand, avec son prix et le bouton « Ajouter ».
- **Sinon** : on montre les 3 à 6 meilleures propositions, et la recherche à la main déjà remplie avec le nom lu.

### 3. L'écran de scan

- Plein écran, caméra arrière (`getUserMedia`) et cadre en forme de carte. Quand on vise du scellé, le cadre prend une forme de boîte, grâce à un petit sélecteur Carte / Scellé.
- Après le scan, une fiche glisse du bas : la photo de la vraie carte, son nom, son numéro, son extension, son prix, les boutons « Ajouter » et « Ce n'est pas ça », et un compteur (×1, ×2…).
- Après l'ajout, la caméra reste ouverte pour la carte suivante. Un petit compteur rappelle les scans qui restent aujourd'hui.
- Si la caméra est refusée ou absente (ordinateur) : une zone « Dépose ta photo ou choisis-la ».
- Sans compte : l'écran explique que le scan demande un compte et propose de le créer. La recherche à la main reste ouverte à tous.

### 4. La page « Ajouter »

- En haut, un grand bouton **Scanner**. En dessous, la recherche à la main, puis l'import de fichier, comme aujourd'hui.
- Un lien clair vers l'ajout de scellé.
- L'ancienne lecture par lettres (`src/lib/scan.ts` et `tesseract.js`) est retirée.

### 5. La fenêtre du scellé, refaite

- Étapes : jeu (puces) → extension (liste avec logos et recherche) → vrais produits en photo avec leur prix (grille) → détails (combien, prix payé, date, prix d'aujourd'hui pré-rempli avec celui de TCGplayer converti en euros).
- Un bouton « Scanner un objet » ouvre l'écran de scan en mode Scellé.
- Couleurs du mode clair ou sombre de l'appli. Tous les textes lisibles (fini le noir sur noir).
- On ne garde le dessin (`SealedArt`) que si aucun vrai produit n'est trouvé (un objet que TCGplayer ne connaît pas, par exemple). Dans ce cas, la saisie du nom à la main reste possible.
- Les objets déjà enregistrés s'ouvrent et se modifient comme avant (mêmes champs dans `store`).

## Choix laissés à celui qui construit

- Le découpage exact des composants et le texte précis des consignes envoyées à Gemini.
- La façon de comparer les noms entre langues (par exemple un nom français reconnu face à un catalogue anglais).
- Le seuil de « sûr » sur la confiance renvoyée par Gemini.

## Ce que l'utilisateur fera lui-même

1. Créer une clé Gemini gratuite sur Google AI Studio et la coller dans Vercel (projet cardora) sous `GEMINI_API_KEY`.
2. Valider le lancement du SQL 006 dans Supabase Cardora (Claude peut le lancer avec son accord, comme pour le SQL 005).
3. Donner son accord pour publier.
4. Tester sur son iPhone : scanner trois cartes (dont une japonaise) et un booster.
