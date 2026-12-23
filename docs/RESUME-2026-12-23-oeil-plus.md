# Résumé du 23/12/2026 : scan par l'image, pile de cartes, Cardora Plus
État : publié le 23/12/2026 avec l’accord de l’utilisateur (avant : bedad92). Abonnements cachés.

## Pourquoi le scan ratait
L'IA devait lire le petit numéro. Flou = carte perdue. Les autres applis comparent l'image. Cardora aussi maintenant.

## L'œil (src/lib/eye.ts, eyeWorker.ts, eyeClient.ts, public/empreintes/)
- 11 catalogues : Pokémon, One Piece, Dragon Ball Fusion World et Masters, Lorcana, Star Wars Unlimited, Digimon, Gundam, Riftbound, Union Arena, Flesh and Blood. Refaire : scripts/empreintes/LISEZ-MOI.md (à chaque nouvelle extension).
- Sur l'appareil, sans IA, sans compte, sans limite. L'IA prend la suite pour Magic, Yu-Gi-Oh!, japonais, cartes à l'horizontale, cartes difficiles, et pour choisir entre plusieurs versions à la même image.
- Mesures sur fausses photos : bonne carte dans la liste 97 % (photos normales), 86 % (très abîmées). Fausse caméra : 7 cartes sur 8, environ 0,4 à 1 s une fois la carte posée. Pas encore testé sur un vrai téléphone.
- Limite : deux exemplaires identiques passés très vite (moins d'une seconde entre les deux) peuvent compter pour un : toucher le bouton photo.

## La pile (Scanner.tsx)
La caméra continue, les cartes s'empilent, un bouton enregistre tout, toucher une carte la corrige. En automatique, une carte devinée n'entre jamais dans la pile.

## Cardora Plus (caché tant que STRIPE_SECRET_KEY n'est pas dans Vercel)
- Prix et limites : src/lib/plusInfo.ts (3,99 €/mois, 29,99 €/an, 300 lectures IA par jour au lieu de 30). Proposés par Claude, à valider.
- Serveur : api/abonnement.ts, api/_plus.ts (pas de webhook). Page /formules. Base : supabase/011_plus.sql.
- Supprimer son compte arrête l'abonnement.
- Pour ouvrir : 1) SQL 011 FAIT le 23/12 (vérifié : fermé aux visiteurs) ; 2) compte Stripe, clé sk_test_ collée par l'utilisateur dans Vercel, essai avec une carte de test ; 3) SIRET et médiateur dans plusInfo.ts (sans SIRET, le serveur refuse la clé sk_live_) ; 4) clé sk_live_.
- Jamais testé avec le vrai Stripe, seulement avec un faux.

## Après publication, vérifier
/api/scan répond « login » sans compte (il importe maintenant d'autres fichiers), /api/abonnement répond open: false, /empreintes/index.json, un scan sur le téléphone.
