# Scan prioritaire, badge « Scannée » et prix gradés automatiques (12/12/2026)

## Pourquoi
L'utilisateur veut éviter la triche : une collection doit refléter des cartes qu'on a vraiment en main.
Il veut aussi qu'une carte notée « PSA 10 » (ou autre) reçoive une valeur toute seule, comme dans l'appli
qu'il cite (« MonPrice », pas encore identifiée). Il trouve aussi qu'il manque des données et que certaines
choses sont mal rangées.

## Ce qui existe aujourd'hui
- 5 façons d'ajouter une carte à la main : cocher dans un classeur (SetPage), chercher (Add), page d'une carte
  (CardPage), Marché (Market), import CSV (store.importCards). Le scan (Scanner.tsx, api/scan.ts, Gemini,
  30 scans/jour, compte obligatoire) appelle `addCard`.
- Valeur gradée : `Grade.value` notée par la personne ; remplie seule (`auto: true`) par la médiane eBay
  d'api/graded.ts (Pokémon Price Tracker) pour Pokémon et Pokémon Japon seulement. La clé `PPT_API_KEY`
  n'est PAS dans Vercel (le site répond `missing: true`) : aucune valeur gradée automatique en ligne.

## Approches considérées
1. **Scan seul obligatoire** : on retire tout ajout à la main. Rejetée : un scan d'une photo Google ou d'un
   écran passe quand même, et on perdrait le scellé, les autocollants foot/F1 et l'import d'une collection.
2. **Scan en premier + badge « Scannée »** (choisie par l'utilisateur) : le scan devient le bouton principal ;
   chaque exemplaire ajouté par scan est marqué. L'ajout à la main reste, sans badge. Tout futur classement ou
   vitrine publique ne comptera que les cartes scannées.
3. **Preuve photo vérifiée par une personne** : trop lourd pour une appli d'une seule personne.

## Ce qu'on construit
### A. Scan prioritaire et badge
- `Owned` gagne un compteur `scanned` (nombre d'exemplaires ajoutés par scan, ≤ qty). Le scan l'augmente ;
  retirer un exemplaire le baisse d'abord sur les non scannés. Fusion de comptes (merge.ts) : on garde le plus grand.
- Badge discret « Scannée » sur la carte (page carte, Toutes mes cartes, classeur) quand `scanned > 0`.
- Accueil, barre du haut et page Ajouter : le bouton principal est « Scanner une carte » ; la recherche à la main
  passe en second (lien « Chercher à la main »).
- Le badge ne se donne que par le scan côté serveur réussi (réponse d'api/scan.ts), jamais par un import.
  Limite connue : la valeur `scanned` est enregistrée côté appareil, donc modifiable par un bricoleur ; suffisant
  tant qu'il n'y a pas de classement. Si un classement arrive, il faudra noter les scans côté serveur (table scans
  existe déjà, SQL 006).

### B. Prix gradés automatiques
- L'utilisateur colle `PPT_API_KEY` dans Vercel (guidé ; Claude ne voit jamais la clé), puis republication.
- Onglet Gradation / Ma carte : choisir société + note affiche tout de suite la médiane des ventes, le nombre de
  ventes et la date, pour toutes les notes connues (tableau PSA 10, PSA 9, CGC 10, BGS 9.5…).
- Autres jeux que Pokémon : chercher une source de prix gradés (piste : PriceCharting, qui couvre Magic,
  Yu-Gi-Oh!, One Piece, Lorcana ; à vérifier : prix, conditions, accès). Sans source, on écrit
  « Pas encore de ventes connues pour cette note » au lieu d'un chiffre inventé (choix de Claude : une appli
  d'investissement ne doit pas afficher de fausse valeur ; à confirmer avec l'utilisateur).

### C. Données manquantes et rangement
- En attente de 2-3 captures de l'utilisateur. On commencera par ce qu'il montre.

## Hors champ
- Classement ou vitrine publique (pas demandé).
- Retirer l'ajout à la main.
