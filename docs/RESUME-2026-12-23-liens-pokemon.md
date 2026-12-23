# Reprise Cardora, 23 décembre 2026, liens Pokémon vers Cardmarket

État : fait et vérifié sur le Mac, PAS publié (accord à demander).

- La source (TCGdex) reliait des cartes à la fiche d'une autre : même nom et autres attaques, holo et simple inversées (Aquapolis, Skyridge), Méga-EX sans prix.
- 1 128 cartes reliées à leur bonne fiche (654 des 690 connues, 474 découvertes en plus). 1 112 ont un prix européen, 16 gardent le prix américain (écart trop grand).
- 36 cartes restent douteuses, au prix américain : 21 du kit du dresseur HeartGold SoulSilver, et 15 autres (promos surtout).
- Fiabilité du choix par le prix : 1 erreur sur 836 cartes connues, à l'essai.
- Un écart de plus de 4 fois avec les États-Unis reste signalé comme peu sûr dans l'appli (122 cartes).
- Fichiers : `scripts/pokemon.py`, `api/_pokeIds.ts`, `public/data/poke-wrong.json` (toutes les cartes au lien faux), `/api/cm?g=pokefix`.
- À chaque nouvelle extension : `python3 -I scripts/pokemon.py` (essai sans rien écrire : `--essai`).
