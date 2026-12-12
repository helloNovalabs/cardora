# Scan prioritaire, badge « Scannée » et prix gradés — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Marquer les cartes ajoutées par scan, mettre le scan en avant, et afficher seules les valeurs gradées (toutes les notes connues) sur la page d'une carte.

**Architecture:** Un compteur `scanned` sur `Owned` (store.ts) tenu par `addCard`/`removeCard`/`mergeStates`. Un petit composant `ScanBadge`. Les prix gradés existent déjà (api/graded.ts + `useGraded` + effet dans CardPage) ; il manque la clé Vercel et un tableau de toutes les notes.

**Tech Stack:** React 19 + Vite + TypeScript, Vercel functions, Supabase. Tests : vitest (à ajouter en devDependency).

**Spec:** `docs/superpowers/specs/2026-12-12-scan-gradations-design.md`

## Global Constraints
- Textes en français simple, tutoiement, sans « → », « · », emoji, « vrai/vraiment » ; chaque nouveau texte passe par `tr()` et reçoit sa traduction dans `src/i18n/en.ts` et `src/i18n/es.ts`.
- Style sobre noir et blanc existant (pas de halo, pas de couleur nouvelle).
- Jamais de chiffre inventé : sans ventes connues, écrire « Pas encore de ventes connues pour cette note ».
- Claude ne voit ni n'écrit jamais `PPT_API_KEY` : l'utilisateur la colle lui-même dans Vercel.
- Vérifier les types avec `npx tsc -p tsconfig.app.json --noEmit`.
- Rien n'est poussé (publié) sans l'accord de l'utilisateur.

## Review Focus
- Retirer un exemplaire d'une carte à moitié scannée (qty 3, scanned 1) : le badge reste tant qu'il reste un exemplaire scanné, `scanned` ne dépasse jamais `qty`.
- Anciennes collections sans `scanned` (enregistrées avant) : pas de plantage, pas de badge.
- Fusion de deux appareils : on ne perd pas le badge (`scanned` = le plus grand, plafonné à `qty`).
- Import CSV, case cochée dans un classeur, Marché : jamais de badge.
- Carte gradée hors Pokémon : la page n'affiche pas de faux prix, seulement la phrase prévue.

---

### Task 1: Compteur `scanned` dans la collection

**Files:**
- Modify: `src/lib/store.ts` (`Owned`, `addCard`, `removeCard`)
- Modify: `src/lib/merge.ts` (`mergeStates`)
- Modify: `package.json` (devDependency `vitest`, script `"test": "vitest run"`)
- Test: `src/lib/scanned.test.ts`

**Interfaces:**
- Produces: `Owned.scanned?: number` ; `addCard(card, price, set?, opts?: { scanned?: boolean })` ; `isScanned(o: Owned): boolean` exporté de store.ts (= `(o.scanned ?? 0) > 0`).

- [ ] **Step 1: Écrire les tests** (`replaceState({ owned: {}, followed: [] })` avant chacun ; une carte de test `{ key: 'pokemon:x', game: 'pokemon', ... }`)
  - `addCard(c, null, undefined, { scanned: true })` deux fois puis `addCard(c, null)` → `qty 3`, `scanned 2`.
  - `removeCard` sur qty 3 / scanned 2 → qty 2, scanned 2 ; encore → qty 1, scanned 1 (on retire d'abord les non scannés).
  - Ancien objet sans `scanned` → `isScanned` faux.
  - `mergeStates` de `{qty 2, scanned 0}` et `{qty 1, scanned 1}` → `qty 2, scanned 1`.
- [ ] **Step 2:** `npm i -D vitest && npx vitest run` → les tests échouent.
- [ ] **Step 3:** Implémenter : `scanned` = `min(qty, ancien + (opts.scanned ? 1 : 0))` dans `addCard` ; dans `removeCard`, `scanned = min(scanned, qty - 1)` ; dans `mergeStates`, `scanned: min(keep.qty, max(x.scanned ?? 0, y.scanned ?? 0))`.
- [ ] **Step 4:** `npx vitest run` → PASS ; `npx tsc -p tsconfig.app.json --noEmit` → aucune erreur.
- [ ] **Step 5:** Commit « Collection : compteur des exemplaires scannés ».

### Task 2: Le scan donne le badge, le badge s'affiche

**Files:**
- Modify: `src/components/Scanner.tsx` (`CardResult.add` → `addCard(card, price ?? null, undefined, { scanned: true })`)
- Create: `src/components/ScanBadge.tsx` (`export function ScanBadge({ o }: { o?: Owned })` : rien si `!o || !isScanned(o)`, sinon petite pastille « Scannée » avec `title` « Ajoutée en scannant la carte »)
- Modify: `src/pages/CardPage.tsx` (à côté de la quantité possédée), `src/pages/Collection.tsx` (chaque carte), `src/pages/SetPage.tsx` (cartes possédées du classeur)
- Modify: `src/index.css` (classe `.scan-badge`, même style que les petites étiquettes existantes)
- Modify: `src/i18n/en.ts`, `src/i18n/es.ts`

- [ ] **Step 1:** Brancher le scan et le composant.
- [ ] **Step 2:** Vérifier dans l'aperçu (preview « cardora ») : collection d'essai en localStorage avec une carte `scanned: 1` et une sans → badge sur la première seulement, page carte, Toutes mes cartes et classeur, clair et sombre, téléphone et ordinateur. Remettre le localStorage d'origine après.
- [ ] **Step 3:** Types OK, commit « Badge Scannée sur les cartes ajoutées par scan ».

### Task 3: Scan en premier sur la page Ajouter

**Files:**
- Modify: `src/pages/Add.tsx`

- [ ] **Step 1:** Le bouton « Scanner une carte » reste en haut ; dessous, une phrase « Les cartes scannées reçoivent le badge Scannée. » ; la recherche à la main passe sous un titre « Chercher à la main ».
- [ ] **Step 2:** Vérifier dans l'aperçu (téléphone et ordinateur), types OK, commit.

### Task 4: Toutes les valeurs gradées sur la page d'une carte

**Files:**
- Modify: `src/components/PriceMore.tsx` (là où `useGraded` est défini) ou `src/pages/CardPage.tsx` onglet Gradation
- Modify: `src/i18n/en.ts`, `src/i18n/es.ts`

**Interfaces:**
- Consumes: `useGraded(tp)` → `{ grades: Record<string, { median: number; count: number; last?: string }> | null, missing?, limit?, error? }` (existant) ; `USD_TO_EUR` (existant).

- [ ] **Step 1:** Dans l'onglet Gradation, un tableau des notes connues trié (PSA 10, PSA 9, CGC 10, BGS 9.5, …) : note, valeur en euros, nombre de ventes, date de la dernière vente. Si `missing` ou aucune note : « Pas encore de ventes connues pour cette note ». Si `limit` : « Les prix gradés se remettent à jour demain. »
- [ ] **Step 2:** Vérifier dans l'aperçu avec une réponse simulée (`/api/graded` n'a pas de clé en local) : tableau rangé, phrase sans données pour un jeu non Pokémon. Types OK, commit.

### Task 5: Clé Pokémon Price Tracker et publication

- [ ] **Step 1:** Guider l'utilisateur pas à pas : créer un compte gratuit sur pokemonpricetracker.com, copier la clé, la coller dans Vercel (projet cardora, Settings, Environment Variables, nom `PPT_API_KEY`). Claude ne lit pas la clé.
- [ ] **Step 2:** Avec l'accord de l'utilisateur : `git push` puis attendre le nouveau site.
- [ ] **Step 3:** Vérifier : `curl -s "https://cardora-ecru.vercel.app/api/graded?tp=517045"` ne répond plus `"missing":true` et donne des notes ; une carte Pokémon notée PSA 10 prend seule sa valeur sur la page carte.

### Task 6 (plus tard): source de prix gradés pour les autres jeux
- Chercher les conditions de PriceCharting (prix de l'accès, jeux couverts, droit d'utiliser les prix dans une appli), les présenter à l'utilisateur avant tout code.
