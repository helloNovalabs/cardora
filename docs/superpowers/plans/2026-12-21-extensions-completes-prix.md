# Extensions Pokémon complètes + prix moyens — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** chaque extension Pokémon montre toutes ses cartes (sous-séries comprises) en français, et le prix d'une carte est une moyenne.

**Architecture:** un petit module `src/lib/subSeries.ts` sait quelles sous-séries vont avec quelle extension, leur code d'images officielles françaises et la photo de secours ; `loadSetRaw` (pokemon) les ajoute à la suite ; `listSetsRaw` cache leurs tuiles et ajoute leur total ; `pokemonDetail` calcule le prix moyen via `avgPrice` dans `src/lib/priceAvg.ts`.

**Tech Stack:** React + TypeScript + Vite, vitest. Données : TCGdex, assets.pokemon.com, tcgcsv (TCGplayer).

**Spec:** docs/superpowers/specs/2026-12-21-extensions-completes-prix-design.md

## Global Constraints
- Tout texte nouveau passe par tr('…') et est traduit dans src/i18n/en.ts et es.ts.
- Jamais les scans de Pokécardex.
- Pas de « → », de « · », ni de titres en capitales.
- Contrôles : `npx vitest run ; npx tsc -p tsconfig.app.json --noEmit ; npx vite build ; node scripts/scan.test.ts ; node scripts/identify.test.ts`.
- Rien n'est publié sans l'accord de l'utilisateur.

## Review Focus
- Carte déjà cochée dans une ancienne tuile de sous-série (id tcg-…) : elle reste visible dans sa page (lien depuis l'extension).
- Photo officielle française absente (404) : la carte retombe sur la photo anglaise, jamais une case vide (picFallback).
- Langue Cardora = anglais : sous-séries ajoutées quand même, photos anglaises, pas d'étiquette EN.
- Carte sans aucun chiffre Cardmarket : prix TCGplayer comme avant.
- Un seul chiffre Cardmarket présent : la moyenne vaut ce chiffre.

---

### Task 1: Prix moyen
**Files:** Create `src/lib/priceAvg.ts`, `src/lib/priceAvg.test.ts` ; Modify `src/lib/games.ts` (pokemonDetail).
**Produces:** `avgPrice(xs: (number | null | undefined)[]): number | null` — moyenne des nombres > 0, arrondie au centime, null si aucun.
- [ ] Test : `avgPrice([3.26, 3.25, 3.25]) === 3.25`, `avgPrice([null, 2, undefined]) === 2`, `avgPrice([]) === null`, `avgPrice([0, -1]) === null`.
- [ ] Code ; dans pokemonDetail, `cmValue = avgPrice([avg, avg30, trend])` (et la version holo quand la normale manque) ; `source: 'Cardmarket (moyenne)'`.
- [ ] Contrôles, commit.

### Task 2: Sous-séries dans leur extension, en français
**Files:** Create `src/lib/subSeries.ts`, `src/lib/subSeries.test.ts` ; Modify `src/lib/games.ts` (loadSetRaw pokemon, listSetsRaw, loadCard, picFallback).
**Produces:**
- `SUBS: Record<string, string[]>` extension → sous-séries TCGdex (swsh12.5 → swsh12.5gg ; swsh12/11/10/9 → …tg ; swsh4.5 → swsh4.5sv ; sm115 → sma ; cel25 → cel25cc ; 30th → 30th-c ; me01 → mee ; sv01 → sve).
- `frOfficialPic(cardId: string): string | undefined` — ex. `frOfficialPic('swsh12.5gg-GG01')` = `https://assets.pokemon.com/assets/cms2-fr-fr/img/cards/web/SWSH12PT5GG/SWSH12PT5GG_FR_GG01.png` ; codes SWSH12PT5GG, SWSH12TG, SWSH11TG, SWSH10TG, SWSH9TG, SWSH45SV, SMA ; undefined sinon.
- `isSubSeries(setId: string): boolean`.
- [ ] Tests des trois fonctions (dont `frOfficialPic('sv01-001') === undefined`, `frOfficialPic('swsh4.5sv-SV122')` finit par `SWSH45SV_FR_SV122.png`).
- [ ] loadSetRaw : après les cartes principales, pour chaque sous-série : cartes TCGdex dans la langue choisie (noms français), photo = frOfficialPic en français, sinon photo TCGdex anglaise, sinon photo TCGplayer du groupe POKE_SWAP trouvée par nom anglais puis par position ; cartes sans photo française marquées pour l'étiquette EN (enPics) ; total = total principal + cartes ajoutées.
- [ ] listSetsRaw : tuile d'extension avec le total complet ; tuiles de sous-séries plus listées dans le Catalogue (toujours ouvrables par lien).
- [ ] loadCard / picFallback : frOfficialPic en premier pour ces cartes.
- [ ] Contrôles, vérification à l'écran (Zénith Suprême 230, Destinées Radieuses 194, photos françaises), commit.

### Task 3: Comparer avec Pokécardex
- [ ] Relever dans le navigateur intégré le nombre de cartes par extension sur Pokécardex (texte de la page, pas les images), comparer aux totaux Cardora, lister les écarts dans le résumé et combler ce qui manque depuis TCGdex/TCGplayer.
- [ ] Commit, Nouveautés (news.ts + traductions).
