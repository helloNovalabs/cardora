# Fondations : version, langue et état de chaque exemplaire (12/12/2026)

Morceau 1 sur 4 du chantier « rangé comme Pokécardex » : 1) fondations, 2) catalogue International / Japon / Chine
par bloc puis extension, 3) master set, 4) scan en masse (page de classeur). Chaque morceau est publié avant le suivant.

## Pourquoi
L'utilisateur veut faire des master sets et une appli « bien structurée » comme Pokécardex, où ce qu'on possède est
une carte **dans une version, une langue et un état**. Aujourd'hui Cardora ne garde qu'une langue par carte et aucune
version : Normale et Reverse se confondent, le master set est impossible.

## Décisions de l'utilisateur
- Langues suivies d'abord : **français, anglais, japonais** (le chinois viendra plus tard, en catalogue à part).
- Approche **A** : une fiche par carte (`Owned`, clé inchangée), avec le détail des exemplaires dedans.
- Version choisie d'un toucher à l'ajout, **Normale par défaut** ; état **facultatif** ; les cartes déjà là deviennent
  « Normale » dans leur langue, rien n'est perdu.

## Approches considérées
- **A. Une fiche par carte avec détail** (choisie) : `Owned.copies` ; tout l'existant (classeurs, stats, investissement,
  synchro, ventes, import) continue de marcher sur les totaux.
- **B. Une fiche par combinaison carte+version+langue** : rejetée, ~33 endroits supposent « une carte = une fiche »
  (risque de casse et de doubles).

## Ce qu'on construit
### Données
- `Copy = { v: string; lang: string; qty: number; scanned?: number; cond?: Cond }` ; `Owned.copies?: Copy[]`.
- Règle : la somme des `copies[].qty` = `Owned.qty` ; `Owned.scanned` = somme des `scanned` ; `Owned.lang` = langue de
  l'exemplaire le plus nombreux (pour l'existant qui lit encore `lang`).
- Ancienne fiche sans `copies` : lue comme `[{ v: 'normal', lang: o.lang ?? langue par défaut, qty, scanned }]`.
- Versions : identifiants stables `normal`, `reverse`, `holo`, `first`, `reverse-pokeball`, `reverse-masterball`, et
  autres `reverse-<foil>` venus de TCGdex (`variants_detailed` : `type` + `foil`). Libellés FR : Normale, Reverse, Holo,
  1re édition, Reverse Pokéball, Reverse Masterball.
- `Cond` : `NM | EX | GD | LP | PL | PO` (affichés NM, EX, Bon, TB… choix de l'implémenteur, en français).
- Langues : `fr`, `en`, `ja` mises en avant ; les autres codes de `POKE_LANGS` restent possibles (étiquette seulement).

### Règles
- Ajouter : on choisit version (défaut Normale) et langue (défaut : langue Pokémon choisie dans l'appli, `ja` pour
  Pokémon Japon). Même version+langue+état = on augmente la quantité de cet exemplaire.
- Retirer depuis un écran sans détail (classeur, « − » de Toutes mes cartes) : on retire d'abord un exemplaire non scanné
  de la version la plus commune (Normale d'abord), pour ne pas faire perdre une Reverse ou un badge par erreur.
- Vendre : même règle de choix si l'écran ne précise pas l'exemplaire.
- Scan : ajoute un exemplaire Normale dans la langue par défaut, compté scanné ; on peut changer sa version ensuite.
- Fusion entre appareils : comme aujourd'hui, on garde la fiche qui a le plus d'exemplaires (avec son détail).
- Import CSV : colonne version si présente (« Reverse Holofoil », « Holo »…), sinon Normale.
- Autres jeux que Pokémon : même structure, versions proposées Normale / Brillante (foil) seulement.

### Écrans (morceau 1)
- Page d'une carte, onglet « Ma carte » : liste des exemplaires (version, langue, état, quantité, badge Scannée) avec + / −,
  et « Ajouter un exemplaire » avec choix de version (celles que TCGdex donne pour cette carte) et de langue.
- Bouton « + » de la page carte : ajoute directement l'exemplaire par défaut ; un appui long ou une petite flèche ouvre
  le choix de version.
- Toutes mes cartes : petites étiquettes « R » (Reverse) / version spéciale à côté de la langue.
- Le prix compte toujours le prix de la carte (Normale) ; **valeur par version = morceau 3** (master set), noté ici pour
  ne pas l'oublier.

## Hors champ (morceaux suivants)
- Catalogue International / Japon / Chine par bloc (morceau 2) ; master set et valeur par version (morceau 3) ; scan en masse (morceau 4).
- Chinois, coréen et autres langues avec leur propre catalogue.
