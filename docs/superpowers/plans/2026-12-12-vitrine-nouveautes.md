# Vitrine des nouveautés — plan

> Exécution : en ligne dans la session (choix habituel de l'utilisateur, « fais tout ici »).

**Goal :** montrer le badge Scannée, Mes exemplaires et PSA 10 sur l'accueil et la présentation ; mise à jour du 12/12 dans Nouveautés.
**Spec :** docs/superpowers/specs/2026-12-12-vitrine-nouveautes-design.md

## Global Constraints
- Rien de payant. Style sobre façon boutique (pas de téléphones, pas de brouillon). Textes FR traduits EN/ES. Clair + sombre.

## Review Focus
- Téléphone 375 px : les 3 aperçus s'empilent sans déborder.
- Présentation (/decouvrir) a son propre style sombre : l'aperçu reste lisible.
- Collectionneur sans carte Pokémon : le bouton mène quand même à une de ses cartes.
- Bandeau : disparaît après ouverture de Nouveautés (id 2026-12-12).
- Image TCGdex qui ne charge pas : l'aperçu garde sa taille.

### Task 1 : `Showcase` (src/components/Showcase.tsx)
- `export function Showcase()` : titre « Range ta collection comme un pro », 3 cases (Scannée / Mes exemplaires / PSA 10, valeur marquée « exemple »), réutilise `.scan-badge`, `.copies-list`, `LangTag`, `IScan`. CSS `.sc-*` dans theme.css (grille 3 colonnes, 1 colonne < 760 px).
- Placé dans `Welcome` (Home.tsx) après `vt-hero`, et dans Landing après `<Tour />`.
- Vérif : tsc + aperçu desktop/téléphone, clair/sombre. Commit.

### Task 2 : mise à jour du 12/12
- Entrée `id: '2026-12-12'` en tête de `UPDATES` (news.ts) avec les nouveautés du jour.
- Bandeau Home : texte du 12 décembre + lien « Essayer sur une de mes cartes » vers `cardUrl(top[0] ?? owned[0])` (pane Ma carte via `?onglet=mine` si la page le gère, sinon la page carte).
- Vérif : tsc + vitest + aperçu. Commit.
