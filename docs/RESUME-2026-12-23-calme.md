# 23/12 : lancement, classeurs, page carte, Magic et Yu-Gi-Oh! au scan (PAS publié tant que l'utilisateur n'a pas dit oui)

- **Lancement** : une main de 5 cartes (les plus chères de la personne, sinon 5 jeux) s'ouvre en éventail puis redescend. Début dans `index.html` (`#launch`), fin dans `src/lib/launch.ts`. Une fois par ouverture ; pas pour l'écran d'entrée (booster). Attention : `--a` est déjà une variable réservée (`@property` dans theme.css), d'où `--ln-a`.
- **Page d'une carte au téléphone** : image, nom, prix, un bouton, un cœur, un partage ; le reste derrière une ligne par sujet (`CardPage.tsx`, `rows`). Ordinateur inchangé. `usePhone` = 899 px.
- **Mes classeurs** : étagère de classeurs (`Book.tsx`, `calm.css`), un seul appui pour ouvrir. Page d'une extension allégée au téléphone.
- **Scan** : premier tri 48 cartes au lieu de 10 (mêmes photos, difficiles : 75-83 % → 87-91 % trouvées), Magic (49 631 illustrations) et Yu-Gi-Oh! (14 321), recherche répartie sur 3 ouvriers. Une illustration → toutes ses éditions (`samePicture`), la moins chère avec un vrai prix d'abord ; le numéro lu par l'IA ou la personne choisit.
- Mesures : 13 jeux, 403 fausses photos : 96,7 % (normales) et 87,6 % (difficiles) trouvées, 0 fausse ; 110 cartes inconnues : 0 vraie erreur. Fausse caméra : 16 cartes sur 16, 0,7 à 1,4 s.
- Pas testé : vrai téléphone, vraie lecture du numéro par l'IA. Empreintes : 16 Mo au total, une fois.
- Stripe : l'utilisateur le fera « après », ne pas le proposer.
