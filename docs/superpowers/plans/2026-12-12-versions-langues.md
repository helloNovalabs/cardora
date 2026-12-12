# Fondations : version, langue et état de chaque exemplaire — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chaque exemplaire possédé garde sa version (Normale, Reverse, Reverse Pokéball…), sa langue et un état facultatif, sans rien casser de l'existant.

**Architecture:** `Owned.copies` (détail) sous `Owned.qty`/`scanned`/`lang` (totaux gardés à jour). La logique pure vit dans `src/lib/copies.ts` ; `store.ts` l'appelle. Les versions d'une carte Pokémon viennent de `variants_detailed` de TCGdex (`src/lib/versions.ts`).

**Tech Stack:** React 19 + Vite + TypeScript ; tests vitest (`npx vitest run`, src/ seulement).

**Spec:** `docs/superpowers/specs/2026-12-12-versions-langues-design.md`

## Global Constraints
- Branche `scan-gradations` (suite du travail non publié) ; rien n'est poussé sans l'accord de l'utilisateur.
- Textes en français simple, via `tr()`, traduits dans `src/i18n/en.ts` et `src/i18n/es.ts` ; pas de « → », « · », emoji.
- Langues mises en avant : `fr`, `en`, `ja`.
- Invariant : somme des `copies[].qty` = `Owned.qty` ; `Owned.scanned` = somme des `copies[].scanned` ; chaque `copy.scanned ≤ copy.qty`.
- Types : `npx tsc -p tsconfig.app.json --noEmit` sans erreur ; style sobre existant.

## Review Focus
- Ancienne collection (sans `copies`, avec `lang` et `scanned`) : lue sans perte, badge et langue gardés.
- « − » du classeur ou de Toutes mes cartes sur une carte Normale ×1 + Reverse ×1 : c'est la Normale qui part.
- Fusion de deux appareils dont l'un a des `copies` et l'autre non : pas de plantage, invariant respecté.
- Vente partielle puis « Annuler la vente » : la quantité revient, l'invariant tient.
- Carte d'un autre jeu (Magic, One Piece) : seulement Normale / Brillante proposées.

---

### Task 1: Le détail des exemplaires (`copies`)

**Files:**
- Create: `src/lib/copies.ts`, Test: `src/lib/copies.test.ts`
- Modify: `src/lib/store.ts` (`Owned`, `addCard`, `removeCard`, `setQty`, `sellCard`, `cancelSale`, `importCards`, `setCardLang`), `src/lib/merge.ts`

**Interfaces:**
- Produces (copies.ts) :
  - `type Cond = 'NM' | 'EX' | 'GD' | 'LP' | 'PL' | 'PO'`
  - `interface Copy { v: string; lang: string; qty: number; scanned?: number; cond?: Cond }`
  - `copiesOf(o: Pick<Owned, 'qty' | 'lang' | 'scanned' | 'copies'>, fallbackLang: string): Copy[]` (ancienne fiche → une Normale)
  - `withCopies(o: Owned, copies: Copy[]): Owned` (retire les exemplaires à 0, recalcule `qty`, `scanned`, `lang` = langue la plus nombreuse)
  - `addCopy(list: Copy[], c: { v: string; lang: string; cond?: Cond; scanned?: boolean }): Copy[]`
  - `removeCopy(list: Copy[], which?: { v: string; lang: string; cond?: Cond }): Copy[]` — sans `which` : un non scanné de `normal` d'abord, puis de la version la plus nombreuse ; enlève un scanné seulement s'il n'y a plus que des scannés.
  - `takeCopies(list: Copy[], n: number): { left: Copy[]; taken: Copy[] }` (même ordre que `removeCopy`, pour vendre)
- Produces (store.ts) : `addCard(card, price, set?, opts?: { scanned?: boolean; v?: string; lang?: string; cond?: Cond })` ; `removeCard(key, which?)` ; `Sale.copies?: Copy[]` (exemplaires vendus, remis par `cancelSale`).

- [ ] **Step 1: Tests (copies.test.ts)**
  - `copiesOf({ qty: 2, lang: 'en', scanned: 1 }, 'fr')` → `[{ v: 'normal', lang: 'en', qty: 2, scanned: 1 }]` ; sans `lang` → `'fr'`.
  - `addCopy` deux fois `{ v: 'reverse', lang: 'fr' }` → un seul exemplaire qty 2 ; avec `cond: 'NM'` → exemplaire séparé.
  - `removeCopy([normal fr ×1, reverse fr ×1])` → reste `reverse fr ×1`.
  - `removeCopy([normal fr ×1 scanned 1, normal fr ×1])` → reste `qty 1, scanned 1`.
  - `withCopies` : `qty`, `scanned`, `lang` recalculés ; exemplaire à 0 retiré.
  - `takeCopies([normal ×2, reverse ×1], 2)` → `taken` = 2 normales.
  - store : `addCard(c, null, undefined, { v: 'reverse', lang: 'en' })` puis `addCard(c, null)` → `copies` = reverse en ×1 + normal (langue par défaut) ×1, `qty 2`.
  - store : `sellCard` 1 puis `cancelSale` → même `copies` qu'avant.
  - les 11 tests existants (scanned.test.ts, graded.test.ts) passent encore.
- [ ] **Step 2:** `npx vitest run` → les nouveaux échouent (module manquant).
- [ ] **Step 3:** Écrire `copies.ts`, puis brancher `store.ts` : chaque fonction passe par `copiesOf` → opération → `withCopies`. `setQty(key, n)` : ajoute des Normales dans la langue de la fiche ou retire via `removeCopy`. `setCardLang` : change la langue de tous les exemplaires (compat écran existant). `importCards` : ajoute `x.qty` exemplaires `x.v ?? 'normal'`. `merge.ts` : garde la fiche la plus nombreuse comme avant (son `copies` suit).
- [ ] **Step 4:** `npx vitest run` → tout passe ; `npx tsc -p tsconfig.app.json --noEmit` → aucune erreur ; `node --experimental-strip-types scripts/merge.test.ts` → `merge OK`.
- [ ] **Step 5:** Commit « Collection : version, langue et état de chaque exemplaire ».

### Task 2: Les versions qui existent pour une carte

**Files:**
- Create: `src/lib/versions.ts`, Test: `src/lib/versions.test.ts`
- Modify: `src/lib/games.ts` (`PokeDetail.versions: string[]`), `src/lib/importCsv.ts` (colonne version → `Row.v`, `Imported.v`)

**Interfaces:**
- Produces : `VERSION_LABEL: Record<string, string>` (`normal` Normale, `reverse` Reverse, `holo` Holo, `first` 1re édition, `reverse-pokeball` Reverse Pokéball, `reverse-masterball` Reverse Masterball, `foil` Brillante) ; `versionLabel(v: string): string` (inconnu → « Reverse <Foil> » lisible) ; `versionsOf(d: { variants?: Record<string, boolean>; variants_detailed?: { type: string; foil?: string }[] }): string[]` ; `versionsForGame(game: GameId, pokeVersions?: string[]): string[]` (non Pokémon → `['normal', 'foil']` ; Pokémon sans donnée → `['normal', 'reverse', 'holo']`) ; `versionFromText(s: string): string | undefined` pour le CSV.

- [ ] **Step 1: Tests** : la réponse TCGdex de PRE 001 (Normal, Reverse, Reverse+Pokéball, Reverse+Masterball) → `['normal', 'reverse', 'reverse-pokeball', 'reverse-masterball']` ; ancienne forme `variants: { normal: true, reverse: true, holo: false }` → `['normal', 'reverse']` ; `versionFromText('Reverse Holofoil')` → `'reverse'`, `'1st Edition Holofoil'` → `'first'`, `''` → `undefined` ; `versionsForGame('magic')` → `['normal', 'foil']`.
- [ ] **Step 2:** RED, puis écrire `versions.ts`, remplir `PokeDetail.versions` dans `games.ts` à partir de `d` (fiche TCGdex), lire la colonne version (`version`, `printing`, `finish`, `variante`) dans `importCsv.ts`.
- [ ] **Step 3:** GREEN + types, commit « Versions d'une carte depuis TCGdex et l'import CSV ».

### Task 3: Onglet « Ma carte » : mes exemplaires

**Files:**
- Create: `src/components/CopiesBox.tsx`
- Modify: `src/pages/CardPage.tsx` (pane `mine` : `CopiesBox` en premier ; « − » de la page appelle `removeCard(key)` ; `LangBox` n'affiche plus « Ma carte est en » : seulement « Je la cherche en »), `src/theme.css`, i18n.

**Interfaces:**
- Consumes : `copiesOf`, `Copy`, `Cond` (Task 1) ; `addCard(..., opts)`, `removeCard(key, which)` (Task 1) ; `versionsForGame`, `versionLabel` (Task 2) ; `LangPicker`/`LangTag` existants ; `ScanBadge` existant.
- Produces : `CopiesBox({ card, o, versions }: { card: Card; o: Owned; versions: string[] })`.

- [ ] **Step 1:** Liste : une ligne par exemplaire (étiquette version, `LangTag`, état s'il y en a, badge Scannée si `scanned`, « − ×qty + »). Bouton « Ajouter un exemplaire » qui ouvre : versions (puces), langue (FR, EN, JP en premier), état (facultatif, puces NM EX GD LP PL PO avec leurs noms français), bouton « Ajouter ».
- [ ] **Step 2:** Vérifier dans l'aperçu (preview « cardora ») avec la carte `pokemon:me06-136` : ajout d'une Reverse EN, retrait de la Normale, totaux en haut de page justes, téléphone et ordinateur, clair et sombre ; remettre le localStorage d'origine.
- [ ] **Step 3:** Types + tests, commit « Ma carte : la liste de mes exemplaires (version, langue, état) ».

### Task 4: Les versions visibles ailleurs

**Files:**
- Modify: `src/pages/Collection.tsx` (liste : petite étiquette par version non Normale, ex. « R », « R Pokéball »), `src/pages/SetPage.tsx` (case du classeur : petit « R » si au moins une Reverse), `src/theme.css`, i18n.

- [ ] **Step 1:** Ajouter les étiquettes (composant `VersionTags({ o })` dans `CopiesBox.tsx`).
- [ ] **Step 2:** Vérifier dans l'aperçu, types + tests, commit « Étiquettes de version dans la liste et le classeur ».
