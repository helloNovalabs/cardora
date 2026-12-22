# 22/12 : ouverture, connexion, lancement et scan (publié le 22/12)

- **Ouverture** : un booster argenté qu'on déchire du doigt (ou qui s'ouvre seul vers 1 s), 8 cartes de 8 jeux, prix réels. `CardFlow.tsx`, `gate.css`, `lib/stars.ts`, `public/etoiles/`. Aussi sur ordinateur.
- **Connexion / création** : scène noire, éventail de cartes de plusieurs jeux (`CardHand.tsx`, `auth.css`), messages clairs si l'e-mail ou le nom manque. « Retour » ramène à l'écran d'entrée.
- **Lancement** : l'écran d'entrée se charge seul (`main.tsx`), l'appli derrière (`full.tsx`), traductions à la demande. 4G lente et processeur ralenti ×4 : 3,2 s avant, 1,0 s après. Invité : accueil en 2,5 s (pas de mesure d'avant).
- **Accueil** : une collection vide ouvrait la page de présentation (`Home.tsx`), même connecté ; maintenant toujours l'accueil, centré sur téléphone. `lib/seen.ts` retiré.
- **Scan** :
  - serveur (`api/scan.ts`) : 30 jeux au lieu de 5, 4 modèles Gemini à la suite si l'un est saturé (un seul scan compté) ;
  - recherche (`identify.ts`) : par code d'extension et numéro, nom mal lu accepté, cartes japonaises, Yu-Gi-Oh! français, plusieurs illustrations proposées ;
  - photo (`Scanner.tsx`) : 4 images et on garde la plus nette, 1600 px, mise au point continue et lampe si le téléphone les donne.
- **Pas testé** : la vraie lecture d'une carte par l'IA (il faut un compte connecté, en ligne). À faire après publication avec 4 ou 5 cartes de jeux différents.
- Contrôles : `npx vitest run`, `node scripts/identify.test.ts`, `node scripts/scan.test.ts`.
- Reste : lien TikTok (`TIKTOK` dans `Socials.tsx`). Ne pas commiter `docs/RESUME-2026-12-21-nuit.md`.
