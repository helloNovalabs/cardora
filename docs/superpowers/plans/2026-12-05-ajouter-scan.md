# Ajouter : vrai scan par IA et scellé en vraies photos — plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remplacer la lecture par lettres par un scan IA (cartes et scellé) avec un vrai écran caméra, et refaire la fenêtre du scellé autour des vraies photos TCGplayer.

**Architecture:** Une fonction Vercel `api/scan.ts` vérifie le compte Supabase, décompte 30 scans par jour (SQL 006) et demande à Gemini une lecture JSON de la photo. Sur l'appareil, `src/lib/identify.ts` transforme cette lecture en vraie carte ou en vrai produit grâce aux catalogues déjà utilisés (`searchCards`, `listSets`, `tcgSets`/`tcgSealed`). Un composant plein écran `Scanner` sert à la page Ajouter et à la fenêtre du scellé.

**Tech Stack:** React 19, Vite 8, TypeScript, fonctions Vercel (Web `Request`/`Response`), Supabase (REST + RPC), Gemini `generateContent` (REST).

**Spec:** `docs/superpowers/specs/2026-12-05-ajouter-scan-design.md`

## Global Constraints

- Modèle : `gemini-3.8-flash` ; clé serveur `GEMINI_API_KEY` (jamais dans le code du site, jamais écrite par Claude).
- Scan réservé aux comptes : **30 scans par jour et par personne** ; jour = date UTC.
- Photo réduite sur l'appareil à 1 024 px sur le plus grand côté, JPEG qualité 0,85, avant envoi (limite Vercel 4,5 Mo).
- Rien n'est ajouté à la collection sans un toucher de la personne.
- Textes en français ; chaque nouvelle phrase `tr('…')` est ajoutée dans `src/i18n/en.ts` et `src/i18n/es.ts`.
- Pas de « signes IA » dans les textes : pas de flèches →, pas de « · » entre les mots, pas de surtitres en majuscules.
- Supabase Cardora : `https://rjnodshmmhdkfskmqwbf.supabase.co` (déjà dans `api/graded.ts`), clé serveur `SUPABASE_SECRET_KEY`.
- Tests : scripts Node avec `node:assert/strict`, lancés par `node --experimental-strip-types scripts/<nom>.test.ts` (modèle : `scripts/merge.test.ts`).
- Types : `npx tsc -p tsconfig.app.json --noEmit` doit passer ; lint : `npx oxlint`.
- Aucun `git push` sans l'accord de l'utilisateur (push = publié).

## Review Focus

1. Gemini renvoie du texte autour du JSON, un JSON incomplet, ou `game` inconnu : `parseScan` doit renvoyer `null` ou une lecture propre, jamais planter (test dans Task 1).
2. Numéros écrits autrement entre la carte et le catalogue (« 004/165 » contre « 4 », « op05-119 » contre « OP05-119 ») : la bonne carte doit sortir en tête (test dans Task 2).
3. Nom d'extension en français pour le scellé Pokémon alors que TCGplayer est en anglais : l'extension doit être retrouvée quand même par le code ou par le nom anglais (test dans Task 2).
4. Le 31ᵉ scan du jour, ou une session expirée : message clair, la caméra reste utilisable pour la recherche à la main, aucun scan n'est décompté pour une erreur Gemini (vérification dans Task 1, étape 6).
5. Caméra refusée sur iPhone, ou ordinateur sans caméra : la zone « Dépose ta photo » apparaît au lieu d'un écran noir (vérification dans Task 3).

---

### Task 1: Serveur de scan et compteur (SQL 006)

**Files:**
- Create: `supabase/006_scans.sql`
- Create: `api/scan.ts`
- Test: `scripts/scan.test.ts`

**Interfaces:**
- Produces (exporté par `api/scan.ts`) :
  ```ts
  export type ScanKind = 'card' | 'sealed'
  export type ProductType = 'booster' | 'display' | 'etb' | 'coffret' | 'tin' | 'deck'
  export interface ScanRead {
    kind: ScanKind; game: string; confidence: number
    name?: string; nameEn?: string; number?: string; setName?: string; setCode?: string
    lang?: string; rarity?: string; productType?: ProductType
  }
  export interface ScanReply { read: ScanRead | null; left: number; error?: 'login' | 'limit' | 'unreadable' | 'source' | 'missing' }
  export function parseScan(text: string): ScanRead | null
  export async function POST(req: Request): Promise<Response>
  ```
- Requête : `POST /api/scan`, en-tête `Authorization: Bearer <jeton Supabase>`, corps JSON `{ image: string /* base64 JPEG sans préfixe */, mode: ScanKind, game?: string }`.
- Réponse : `ScanReply` (statut 401 pour `login`, 429 pour `limit`, 200 sinon).

- [ ] **Step 1: Écrire `supabase/006_scans.sql`**

Table `public.scans (user_id uuid references auth.users on delete cascade, day date, n int not null default 0, primary key (user_id, day))`, RLS activée sans aucune règle (seul le serveur y touche). Fonction :

```sql
create or replace function public.take_scan(p_user uuid, p_limit int) returns int
language sql security definer set search_path = public as $$
  insert into scans (user_id, day, n) values (p_user, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set n = scans.n + 1 where scans.n < p_limit
  returning p_limit - n;
$$;
revoke all on function public.take_scan(uuid, int) from public, anon, authenticated;
```
Plus `give_back_scan(p_user uuid)` qui retire 1 (minimum 0) au jour courant, mêmes droits. `take_scan` renvoie `null` quand la limite est atteinte.

- [ ] **Step 2: Écrire le test qui échoue `scripts/scan.test.ts`**

```ts
import assert from 'node:assert/strict'
import { parseScan } from '../api/scan.ts'
// JSON propre
assert.deepEqual(parseScan('{"kind":"card","game":"pokemon","name":"Dracaufeu ex","number":"199/165","set_name":"151","set_code":"MEW","lang":"fr","confidence":0.92}'),
  { kind: 'card', game: 'pokemon', name: 'Dracaufeu ex', number: '199/165', setName: '151', setCode: 'MEW', lang: 'fr', confidence: 0.92 })
// texte et balises autour du JSON
assert.equal(parseScan('Voici :\n```json\n{"kind":"sealed","game":"pokemon","product_type":"etb","set_name":"Évolutions Prismatiques","confidence":0.8}\n```')?.productType, 'etb')
// jeu inconnu → 'autre' ; confiance hors bornes → ramenée entre 0 et 1
assert.equal(parseScan('{"kind":"card","game":"digimon","name":"Agumon","confidence":3}')?.game, 'autre')
assert.equal(parseScan('{"kind":"card","game":"digimon","name":"Agumon","confidence":3}')?.confidence, 1)
// type de produit inconnu → absent
assert.equal(parseScan('{"kind":"sealed","game":"pokemon","product_type":"poster","confidence":0.5}')?.productType, undefined)
// illisible
assert.equal(parseScan('pas de json'), null)
assert.equal(parseScan('{"kind":"card","game":"pokemon","confidence":0.9}'), null) // carte sans nom ni numéro
assert.equal(parseScan('{"kind":"nothing","confidence":0}'), null)
console.log('scan OK')
```

- [ ] **Step 3: Lancer le test pour le voir échouer**

Run: `node --experimental-strip-types scripts/scan.test.ts`
Expected: échec « Cannot find module … api/scan.ts » (ou export manquant).

- [ ] **Step 4: Écrire `parseScan` et `POST` dans `api/scan.ts`**

- `parseScan` : prend le premier `{` jusqu'au dernier `}`, `JSON.parse` dans un `try`, convertit snake_case en camelCase, jeux admis `pokemon | onepiece | magic | yugioh | lorcana` sinon `autre`, `confidence` bornée à [0, 1] (0 si absente), une carte doit avoir `name` ou `number`, un scellé doit avoir `setName` ou `productType`.
- `POST` : `export const maxDuration = 20`. Ordre : clés manquantes → `missing` ; jeton absent ou `GET {SB}/auth/v1/user` refusé (en-têtes `apikey: SUPABASE_SECRET_KEY`, `Authorization: Bearer <jeton>`) → 401 `login` ; image absente ou de plus de 4 000 000 caractères → 400 `unreadable` ; `POST {SB}/rest/v1/rpc/take_scan` avec `{ p_user, p_limit: 30 }` → `null` = 429 `limit` ; appel Gemini `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent` (clé en en-tête `x-goog-api-key`) avec l'image en `inline_data` (`image/jpeg`), `generationConfig.responseMimeType = 'application/json'`, consigne en français qui décrit exactement les champs de `ScanRead` en snake_case, le jeu choisi s'il y en a un, et « ne devine pas : laisse vide ce que tu ne lis pas » ; Gemini en erreur → `give_back_scan` puis `source` ; `parseScan` → `null` → `give_back_scan` puis `unreadable`. Succès : `{ read, left }`.

- [ ] **Step 5: Relancer le test**

Run: `node --experimental-strip-types scripts/scan.test.ts`
Expected: `scan OK`

- [ ] **Step 6: Vérifier les refus du serveur en local**

Run: `npx vercel dev` n'est pas requis ; vérifier par lecture que : sans jeton → 401 `login` avant tout appel Gemini ; erreur Gemini → `give_back_scan` appelé ; `left` renvoyé. Puis `npx tsc -p tsconfig.app.json --noEmit` → aucune erreur.

- [ ] **Step 7: Commit**

```bash
git add supabase/006_scans.sql api/scan.ts scripts/scan.test.ts
git commit -m "Scan : serveur qui reconnaît une carte ou un objet scellé (Gemini), réservé aux comptes, 30 par jour (SQL 006)"
```

---

### Task 2: Retrouver la vraie carte ou le vrai produit

**Files:**
- Create: `src/lib/identify.ts`
- Modify: `src/components/Marks.tsx:89-105` (exporter `norm` et `englishPokemon` au lieu de les garder privés)
- Test: `scripts/identify.test.ts`

**Interfaces:**
- Consumes: `ScanRead`, `ScanReply`, `ProductType` de `api/scan.ts` (import de type seulement : `import type … from '../../api/scan'`) ; `searchCards`, `listSets`, `gameMeta` (`src/lib/games.ts`) ; `tcgSets`, `tcgSealed`, `TcgSealed` (`src/lib/tcg.ts`) ; `guessKind` (`src/lib/store.ts`) ; `supabase` (`src/lib/supabase.ts`).
- Produces :
  ```ts
  export function sameNumber(a: string | undefined, b: string | undefined): boolean
  export function rankCards(read: ScanRead, list: Card[]): { sure: Card | null; top: Card[] } // top : 6 au plus
  export function findSet<T extends { id: string; name: string; code?: string }>(read: ScanRead, sets: T[], englishName?: string): T | null
  export function rankSealed(read: ScanRead, items: TcgSealed[]): TcgSealed[]
  export async function shrinkPhoto(file: Blob): Promise<string> // base64 JPEG sans préfixe
  export async function scanPhoto(file: Blob, mode: ScanKind, game?: string): Promise<ScanReply>
  export type Found =
    | { kind: 'card'; read: ScanRead; sure: Card | null; top: Card[] }
    | { kind: 'sealed'; read: ScanRead; game: string; set: SetInfo | null; items: TcgSealed[] }
  export async function identify(read: ScanRead): Promise<Found>
  ```

- [ ] **Step 1: Écrire le test qui échoue `scripts/identify.test.ts`**

Le test n'importe que les fonctions pures (`sameNumber`, `rankCards`, `findSet`, `rankSealed`), donc `identify.ts` ne doit importer les modules du site qu'avec `import type` en haut, et charger `games`, `tcg`, `supabase`, `Marks` avec `await import(…)` dans `scanPhoto`/`identify`.

```ts
import assert from 'node:assert/strict'
import { sameNumber, rankCards, findSet, rankSealed } from '../src/lib/identify.ts'
const c = (id: string, name: string, number: string, setId = 's', setName = '151') => ({ key: 'pokemon:' + id, game: 'pokemon', id, setId, setName, number, name, image: '' })
assert.ok(sameNumber('004/165', '4'))
assert.ok(sameNumber('op05-119', 'OP05-119'))
assert.ok(!sameNumber('199/165', '19'))
assert.ok(!sameNumber(undefined, '4'))
const list = [c('a', 'Dracaufeu', '4'), c('b', 'Dracaufeu ex', '199', 's', '151'), c('c', 'Dracaufeu ex', '223', 's2', 'Flammes Obsidiennes')]
const r = rankCards({ kind: 'card', game: 'pokemon', name: 'Dracaufeu ex', number: '199/165', setName: '151', confidence: 0.9 }, list as any)
assert.equal(r.sure?.id, 'b')
assert.equal(r.top[0].id, 'b')
// confiance faible → pas « sûr », mais toujours en tête
const low = rankCards({ kind: 'card', game: 'pokemon', name: 'Dracaufeu ex', number: '199/165', confidence: 0.4 }, list as any)
assert.equal(low.sure, null); assert.equal(low.top[0].id, 'b')
// deux cartes avec le même numéro dans deux extensions et pas d'extension lue → pas « sûr »
const twin = [c('x', 'Pikachu', '25', 's1', 'A'), c('y', 'Pikachu', '25', 's2', 'B')]
assert.equal(rankCards({ kind: 'card', game: 'pokemon', name: 'Pikachu', number: '25', confidence: 0.95 }, twin as any).sure, null)
// extension : par code, puis par nom, puis par nom anglais
const sets = [{ id: '1', name: 'SV: Prismatic Evolutions', code: 'PRE' }, { id: '2', name: 'SV: Scarlet & Violet 151', code: 'MEW' }]
assert.equal(findSet({ kind: 'sealed', game: 'pokemon', setCode: 'mew', confidence: 1 }, sets)?.id, '2')
assert.equal(findSet({ kind: 'sealed', game: 'pokemon', setName: 'Évolutions Prismatiques', confidence: 1 }, sets, 'Prismatic Evolutions')?.id, '1')
assert.equal(findSet({ kind: 'sealed', game: 'pokemon', setName: 'Inconnue', confidence: 1 }, sets), null)
// scellé : le bon type d'abord, jamais de « case »
const items = [
  { id: 1, name: 'Prismatic Evolutions Booster Pack', image: 'a', price: null, src: '3/1/1' },
  { id: 2, name: 'Prismatic Evolutions Elite Trainer Box', image: 'b', price: null, src: '3/1/2' },
  { id: 3, name: 'Prismatic Evolutions Elite Trainer Box Case', image: 'c', price: null, src: '3/1/3' },
]
const s = rankSealed({ kind: 'sealed', game: 'pokemon', productType: 'etb', confidence: 0.9 }, items)
assert.equal(s[0].id, 2); assert.ok(!s.some(x => x.id === 3))
console.log('identify OK')
```

- [ ] **Step 2: Lancer le test pour le voir échouer**

Run: `node --experimental-strip-types scripts/identify.test.ts`
Expected: échec, module introuvable.

- [ ] **Step 3: Écrire les fonctions pures dans `src/lib/identify.ts`**

- `sameNumber` : comparer en majuscules sans espaces ; si les deux ont des chiffres seuls (avant un « / »), comparer en nombres (`004` = `4`).
- `rankCards` : score = numéro identique (+4), extension identique par nom ou code normalisé (+2), nom normalisé identique (+2) ou contenu (+1) ; tri par score décroissant ; `sure` = la première carte si `confidence >= 0.7`, qu'elle a le numéro identique, et qu'aucune autre carte n'a le même score.
- `findSet` : code identique (sans casse) ; sinon nom normalisé identique ou contenu (dans un sens ou l'autre) avec `read.setName` puis `englishName` ; le plus court gagne ; sinon `null`.
- `rankSealed` : retirer `/\bcase\b|bundle of|\blot\b/i` ; mettre en tête ceux dont `guessKind(name) === read.productType` ; puis les autres.

- [ ] **Step 4: Relancer le test**

Run: `node --experimental-strip-types scripts/identify.test.ts`
Expected: `identify OK`

- [ ] **Step 5: Écrire `shrinkPhoto`, `scanPhoto` et `identify`**

- `shrinkPhoto` : `createImageBitmap` puis canvas, côté max 1 024 px, `toDataURL('image/jpeg', 0.85)`, renvoyer la partie après la virgule.
- `scanPhoto` : jeton par `(await supabase.auth.getSession()).data.session?.access_token` ; sans jeton, renvoyer `{ read: null, left: 0, error: 'login' }` sans appeler le serveur ; sinon `POST /api/scan` ; erreur réseau → `error: 'source'`.
- `identify` (carte) : si le jeu sait chercher (`canSearch`), `searchCards(game, nameEn ?? name)` puis, si rien, `searchCards(game, name)` ; sinon (One Piece et jeux TCGplayer) `tcgSets(gameMeta(game).tcg)` + `findSet` + `tcgSet(…)` et `rankCards` sur ses cartes.
- `identify` (scellé) : `cat = gameMeta(game)?.tcg` ; Pokémon : `englishName = await englishPokemon(setName)` ; `set = findSet(read, await tcgSets(cat), englishName)` ; `items = set ? rankSealed(read, await tcgSealed(cat, set.id)) : []`.

- [ ] **Step 6: Types**

Run: `npx tsc -p tsconfig.app.json --noEmit`
Expected: aucune erreur.

- [ ] **Step 7: Commit**

```bash
git add src/lib/identify.ts src/components/Marks.tsx scripts/identify.test.ts
git commit -m "Scan : retrouver la vraie carte ou le vrai produit scellé à partir de la lecture de l'IA"
```

---

### Task 3: L'écran de scan plein écran

**Files:**
- Create: `src/components/Scanner.tsx`
- Create: `src/scanner.css` (importé dans `src/main.tsx` comme les autres feuilles)
- Modify: `src/i18n/en.ts`, `src/i18n/es.ts`

**Interfaces:**
- Consumes: `scanPhoto`, `identify`, `Found` (Task 2) ; `addCard` (`src/lib/store.ts`), `priceFor` (`src/lib/games.ts`), `toEur` ; `CardFace`.
- Produces :
  ```ts
  export function Scanner(props: {
    mode: 'card' | 'sealed'
    game?: string
    onClose: () => void
    /** Scellé : la personne a touché un produit ; la fenêtre du scellé reprend la main. */
    onSealed?: (game: string, setName: string, item: TcgSealed, kind: SealedKind) => void
    /** Carte non trouvée ou « Ce n'est pas ça » : rendre la main à la recherche, remplie avec ce nom. */
    onSearch?: (name: string) => void
  }): JSX.Element
  ```

- [ ] **Step 1: Construire le composant**

- Portail sur `document.body`, plein écran, fond noir, `getUserMedia({ video: { facingMode: 'environment' } })` dans une `<video playsInline muted>` ; flux arrêté à la fermeture.
- Cadre au centre : proportion 63/88 en mode carte, 4/3 en mode scellé ; sélecteur Carte / Scellé en haut ; bouton rond « Scanner » en bas ; croix pour fermer ; Échap ferme.
- Appui : image de la vidéo dessinée sur un canvas, recadrée sur le cadre, puis `scanPhoto` → `identify`. Pendant ce temps : la photo figée et « Je regarde ta carte… ».
- Résultat carte : fiche du bas avec `CardFace` en grand, nom, numéro, extension, prix en euros, compteur ×1/×2, boutons « Ajouter » (appelle `addCard`, vibre si possible, garde la caméra ouverte) et « Ce n'est pas ça » (montre `top` en rangée ; rien de bon → `onSearch(read.name)`).
- Résultat scellé : grille des `items` avec photo et prix ; toucher → `onSealed(...)`.
- Rien trouvé ou `unreadable` : « Je n'ai pas reconnu. Reprends la photo de plus près, sans reflet. » et bouton « Chercher à la main ».
- `error: 'login'` : écran « Le scan demande un compte. » avec bouton « Créer mon compte » (lien `/compte?creer=1`, même chemin que l'écran d'entrée) ; `error: 'limit'` : « Tu as fait tes 30 scans du jour, reviens demain. » ; `missing`/`source` : « Le scan ne répond pas pour l'instant. »
- Petit compteur en haut : « {n} scans restants aujourd'hui » (valeur `left`).
- Caméra refusée ou absente : zone « Dépose ta photo ou choisis-la » (`<input type="file" accept="image/*">` + glisser-déposer) qui suit le même chemin.

- [ ] **Step 2: Traductions**

Ajouter chaque nouvelle phrase dans `src/i18n/en.ts` et `src/i18n/es.ts`.

- [ ] **Step 3: Types et lint**

Run: `npx tsc -p tsconfig.app.json --noEmit && npx oxlint src/components/Scanner.tsx`
Expected: aucune erreur.

- [ ] **Step 4: Commit**

```bash
git add src/components/Scanner.tsx src/scanner.css src/main.tsx src/i18n/en.ts src/i18n/es.ts
git commit -m "Scan : écran caméra plein écran, cadre carte ou boîte, résultat en grand, scans à la suite"
```

---

### Task 4: Page « Ajouter » refaite, ancienne lecture retirée

**Files:**
- Modify: `src/pages/Add.tsx`
- Delete: `src/lib/scan.ts`
- Modify: `package.json` (retirer `tesseract.js`), `package-lock.json` (par `npm uninstall tesseract.js`)
- Modify: `src/theme.css` (retirer les styles `.scan`, `.scan-shot`, `.scan-hit` devenus inutiles), `src/i18n/en.ts`, `src/i18n/es.ts`

**Interfaces:**
- Consumes: `Scanner` (Task 3).

- [ ] **Step 1: Refaire la page**

En haut : grand bouton « Scanner une carte » qui ouvre `Scanner` en mode carte avec le jeu choisi ; `onSearch(name)` ferme le scanner et remplit la recherche. Puis les puces des jeux, la recherche à la main (inchangée), l'import, le lien « Un booster, un display, un coffret ? Ajoute-le au scellé. ». Supprimer tout l'ancien bloc `scan`/`readCard`/`hint`.

- [ ] **Step 2: Retirer Tesseract**

Run: `npm uninstall tesseract.js && grep -rn "tesseract\|readCard" src`
Expected: aucune ligne.

- [ ] **Step 3: Types, lint, construction**

Run: `npx tsc -p tsconfig.app.json --noEmit && npx oxlint && npm run build`
Expected: tout passe.

- [ ] **Step 4: Commit**

```bash
git add -A src/pages/Add.tsx src/lib/scan.ts src/theme.css src/i18n package.json package-lock.json
git commit -m "Ajouter : grand bouton Scanner, recherche à la main en secours, ancienne lecture des lettres retirée"
```

---

### Task 5: Fenêtre du scellé en vraies photos, claire ou sombre

**Files:**
- Modify: `src/components/SealedSheet.tsx`
- Modify: la feuille où sont `.sheet`, `.sheet-preview` (trouver avec `grep -n "\.sheet" src/*.css`)
- Modify: `src/i18n/en.ts`, `src/i18n/es.ts`

**Interfaces:**
- Consumes: `Scanner` avec `onSealed` (Task 3) ; `findSet`, `rankSealed` (Task 2) ; `tcgSets`, `tcgSealed` ; `tcgCover` (`src/lib/tcg.ts`) ; `saveSealed`, `Sealed` (store, champs inchangés : `image` = photo du produit, `src` = `cat/groupe/id`).

- [ ] **Step 1: Nouvel ordre des étapes (nouvel objet)**

1. Jeu (puces existantes) et bouton « Scanner un objet » (ouvre `Scanner` en mode scellé ; `onSealed` saute à l'étape 4).
2. Extension : liste des extensions TCGplayer du jeu (`tcgSets(cat)`), avec l'image de l'extension (`tcgCover(cat, id)`, déjà utilisée pour les couvertures ; les numéros d'extension TCGplayer ne sont pas ceux de `SetMark` pour Pokémon) et champ de recherche ; plus récentes d'abord, extensions « À venir » retirées.
3. Produits : grille des `tcgSealed(cat, id)` avec photo et prix en euros ; filtre par type (Booster, Display, ETB, Coffret, Tin, Deck) d'après `guessKind`. Lien discret « Je ne le trouve pas » : retour au formulaire libre actuel (type dessiné + nom).
4. Détails : photo du produit en grand, nom, combien, j'ai payé (pour un), acheté le, prix d'aujourd'hui pré-rempli avec `toEur(item.price)` arrondi à l'euro. « Enregistrer » appelle `saveSealed` avec `image`, `src`, `kind = guessKind(name) ?? 'coffret'`, `setName`, `name = item.name`.
- Modifier un objet existant : ouvrir directement l'étape 4 avec ses valeurs.

- [ ] **Step 2: Couleurs**

La fenêtre prend `var(--card)`, `var(--text)`, `var(--line-2)` comme le reste de l'appli ; aucun fond sombre forcé ; vérifier en clair et en sombre que le titre et le compteur « Combien » sont lisibles. Le dessin `SealedArt` ne sert plus que dans le formulaire libre.

- [ ] **Step 3: Traductions, types, lint**

Run: `npx tsc -p tsconfig.app.json --noEmit && npx oxlint src/components/SealedSheet.tsx`
Expected: aucune erreur.

- [ ] **Step 4: Commit**

```bash
git add src/components/SealedSheet.tsx src/*.css src/i18n/en.ts src/i18n/es.ts
git commit -m "Scellé : choisir l'extension puis le vrai produit en photo avec son prix, ou le scanner ; fenêtre claire ou sombre comme l'appli"
```

---

### Task 6: Vérification dans le navigateur

**Files:** aucun (corrections éventuelles dans les fichiers des tâches précédentes).

- [ ] **Step 1: Lancer les tests**

Run: `node --experimental-strip-types scripts/scan.test.ts && node --experimental-strip-types scripts/identify.test.ts && node --experimental-strip-types scripts/merge.test.ts`
Expected: `scan OK`, `identify OK`, et le test de fusion sans erreur.

- [ ] **Step 2: Contrôle visuel (preview `cardora`)**

Ordinateur et téléphone (375×812), clair et sombre : page Ajouter ; Scanner sans compte (écran « Le scan demande un compte ») ; caméra absente (zone « Dépose ta photo ») ; fenêtre du scellé : Pokémon puis une extension récente, produits en photo et prix, enregistrement, puis modification de l'objet enregistré. Aucune erreur dans la console.

- [ ] **Step 3: Lister ce qui reste à l'utilisateur**

Clé `GEMINI_API_KEY` dans Vercel, SQL 006 dans Supabase Cardora (avec son accord), accord pour publier, test sur iPhone (trois cartes dont une japonaise, un booster).
