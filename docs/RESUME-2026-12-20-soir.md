# Cardora : où on en est (20/12/2026, soir)

Projet : ~/Downloads/cardora (React + TypeScript + Vite). Site : https://cardora-ecru.vercel.app
`git push` sur main = publié. Toujours avec mon accord.
Avant : docs/RESUME-2026-12-20.md (Marché, logos d'extensions, tour de l'appli).

## Fait et EN LIGNE aujourd'hui (refonte du design, page par page)
Style commun : fil « page de classeur », blocs noirs (#17171A), noir et blanc, vrais logos ;
vert/rouge seulement sur les chiffres.
- 50a177c : accueil, page d'une carte, Compte, /decouvrir.
- 1f93721 : écran de connexion (classeur ouvert, chaque chiffre du code remet une carte) + Positions.
- 74bc882 + bf3d941 : vert plus vif sur Positions ; Achats et ventes refait
  (flèches d'année, graphique 12 mois, « Noter une vente »).
- e2585b0 : plus de page blanche pendant une publication (index.html recharge les fichiers manquants).
- 3d1517f : Scellé refait (étagère de produits, filtre « Prix à revoir »).
- c53994a : Portefeuille (/investir) refait : courbe noir et blanc, bilan en 4 chiffres
  (investi, plus-value latente, bénéfice réalisé, rendement total), onglets
  Mes placements / Ce qui bouge / Répartition / Si je vends tout (?vue=).
- b4f58b8 : connexion retravaillée : bascule en pastille, 3 lignes sur ce que le compte apporte,
  logos des jeux sur le panneau noir, cartes en éventail sur téléphone.
- 69919c6 : Mon compte refait : fiche à gauche qui reste à l'écran (valeur, page de classeur,
  cartes / classeurs / envies, point vert = enregistré), raccourcis en liste, infos / jeux /
  réglages / données à droite, déconnexion en bas.
- Contrôles verts à chaque fois (159 tests), vérifié en ligne, 20 ouvertures sur 20 sans page blanche.

## Pas vérifié
- Mon compte en vrai une fois connecté (vu seulement avec un faux compte dans les captures de Claude).
- Vrai iPhone.
- Chiffre « Hier » du Portefeuille : gonflé quand on ajoute beaucoup de cartes d'un coup (pas changé).

## Prochaine étape
- Rien de commencé. Pages pas encore repassées : Collection / Classeurs, Envies, Statistiques,
  Catalogue, Marché, Ajouter. Idées plus anciennes : extensions manquantes, logos des autres jeux.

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
- Tester Mon compte et la connexion par code sur mon téléphone.
- Cliquer sur un lien Cardmarket depuis une carte française et dire si les offres sont bien en français.
- Coller PPT_API_KEY dans Vercel.
- Tests réels sur iPhone (affichage, scan IA, scan d'une page).
- Surveiller le premier e-mail d'alerte de vente.
