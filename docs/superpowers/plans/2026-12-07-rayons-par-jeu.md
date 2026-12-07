# Rayons par jeu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Ranger les extensions de chaque jeu en rayons par type de produit.
**Architecture:** fonctions pures dans `src/lib/shelves.ts`, appelées par `listSets` ; tri rayon puis date.
**Tech Stack:** React + TypeScript (Vite), tests `node --experimental-strip-types`.
**Spec:** docs/superpowers/specs/2026-12-07-rayons-par-jeu-design.md

## Global Constraints
- Pokémon, One Piece, Foot, F1 inchangés.
- Noms de rayons en français, traduits EN/ES dans `src/i18n/en.ts` et `es.ts` ; titre de rayon passé à `tr()` dans Sets.tsx.

## Review Focus
- Extension « À venir » : toujours en tête, quel que soit son nom.
- « Release Event Cards » d'un deck de démarrage : va dans Cartes d'événement, pas dans Decks.
- Nom vide ou inconnu : rayon par défaut du jeu (Boosters), jamais d'erreur.
- Yu-Gi-Oh! « Speed Duel Starter Deck » : Speed Duel, pas Decks de démarrage.
- Rayon absent de l'ordre du jeu : placé à la fin, pas au début.

---

### Task 1: shelves.ts + tests
**Files:** Create `src/lib/shelves.ts`, `scripts/shelves.test.ts`
**Produces:** `shelfOf(game: GameId, s: { name: string; code?: string; soon?: boolean; type?: string }): string`,
`shelfOrder(game: GameId): string[]`, `sortByShelf<T extends SetInfo>(game, list: T[]): T[]` (rayon puis date récente d'abord).
- [ ] Écrire les tests (vrais noms : MZMC Maze of Machines → Boosters ; « Structure Deck: HERO Force » → Decks de structure ;
      Lorcana « 15 » → Chapitres, « Q3 » → Illumineer's Quest ; Digimon BT27/EX-14/ST-23/LM-09/BT27_RE ; Magic type commander → Commander ; Review Focus).
- [ ] Lancer : échoue. Implémenter. Lancer : passe.

### Task 2: brancher dans listSets + traductions
**Files:** Modify `src/lib/games.ts` (Magic, Yu-Gi-Oh!, Lorcana, isTcgOnly), `src/pages/Sets.tsx` (tr sur le titre), `src/i18n/en.ts`, `es.ts`.
- [ ] tsc, oxlint, vite build, tous les tests.
- [ ] Vérifier dans l'aperçu : Magic, Yu-Gi-Oh!, Lorcana, Digimon, Riftbound, un petit jeu ; peu ou pas de « Autres ».
- [ ] Commit (sans push : publier seulement avec l'accord de l'utilisateur).
