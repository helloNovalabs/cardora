# Cardora : résumé du 22 décembre 2026

Site : https://cardora-ecru.vercel.app
Dossier : ~/Downloads/cardora
Dernière publication : f4ee75c, le 22/12/2026 (avec accord, vérifiée sur le vrai site)

## En ligne aujourd'hui

### Groupes d'amis
- Dans Amis : créer un groupe, inviter, renommer, retirer quelqu'un, quitter, supprimer.
- Page d'un groupe : ce que je cherche, ce qu'ils cherchent chez moi, « Qui a cette carte ? », échanges acceptés entre membres (chacun peut cacher les siens).
- Toucher une carte prépare l'échange avec la bonne personne.
- ATTENTION : les groupes restent cachés tant que supabase/008_groupes.sql n'est pas lancé dans Supabase. Les amis marchent comme avant.

### Images des cartes
- 7 760 cartes à jouer et 21 380 cartes de sport ont maintenant une image.
- C'est souvent la même carte dans une autre édition, ou le même joueur sur une autre carte. Cardora l'indique.
- Toujours sans image : environ 3 290 cartes à jouer (surtout des Pokémon japonais) et 17 500 cartes de sport (boîte de la collection à la place).

### Autres
- Fiche d'une carte de sport : la boîte ne cache plus le nom de la collection.
- Page de confidentialité : https://cardora-ecru.vercel.app/confidentialite (BRILVA Labs, contact@brilva.fr), avec ce que voient les membres d'un groupe.
- Prix payé d'un produit scellé : il n'apparaît plus dans les échanges.

## À faire par moi
1. Supabase, SQL Editor : coller tout supabase/008_groupes.sql, puis Run.
2. Essayer les amis et les groupes avec de vrais comptes, dont un sur iPhone.
3. Ouvrir la page de confidentialité sur iPhone.

## À régler avant de faire connaître Cardora
- IA de Google (scan et conseils) : vérifier ses règles, clé payante en Europe et moins de 18 ans.

## Prochaine étape prévue
- Yu-Gi-Oh! : voir docs/RESUME-2026-12-21-nuit.md.

## Règles à garder
- Supabase et les clés secrètes : c'est moi qui les règle et qui les colle.
- git push sur main publie le site : toujours avec mon accord, à chaque fois.
- docs/RESUME-2026-12-21-nuit.md a des changements à moi, non enregistrés : ne pas l'enregistrer sans me demander.
- Style sobre façon boutique, vrais chiffres, français simple, textes traduits en anglais et en espagnol.

## Pour les essais
- docs/outils-essai/gr.mjs : parcours des groupes à trois comptes.
- scripts/amis/groupes.test.mjs : essai de la base des groupes.
- Images : src/data/twins, src/lib/twins.ts, scripts/twins-sport.py.

Pour reprendre, écris :
« On continue Cardora. Lis ~/Downloads/cardora/docs/RESUME-2026-12-22-groupes.md »
