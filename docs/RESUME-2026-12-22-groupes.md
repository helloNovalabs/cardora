# 22/12/2026 : groupes d'amis et images des cartes

## Fait (enregistré sur le Mac, à publier avec accord)
- Groupes d'amis (/amis puis /amis/groupe/:id) : créer, inviter, accepter/refuser, renommer, retirer, quitter, supprimer. « Ce que tu cherches », « Ce qu'ils cherchent chez toi », « Qui a cette carte ? », échanges acceptés entre membres (chacun peut cacher les siens).
- Tant que `supabase/008_groupes.sql` n'est pas lancé, la partie groupes reste cachée et les amis marchent comme avant.
- Images : 7 760 cartes à jouer (src/data/twins, lues par src/lib/twins.ts) et 21 380 cartes de sport (6e case des albums, scripts/twins-sport.py). L'appli dit quand l'image vient d'une autre édition.
- Fiche d'une carte de sport : la boîte ne recouvre plus le nom de la collection.

## Reste
- Sans image nulle part : environ 3 290 cartes à jouer (Pokémon japonais 862, Pokémon 387, UniVersus 376…) et 17 500 cartes de sport (boîte de la collection à la place).
- Lancer 008_groupes.sql dans Supabase, essai réel à plusieurs comptes.
- Essais : docs/outils-essai/gr.mjs (trois comptes), scripts/amis/groupes.test.mjs (base).
