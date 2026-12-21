# Cardora : résumé du 21 décembre 2026 (nuit)

Projet : ~/Downloads/cardora (React + TypeScript + Vite). Site : https://cardora-ecru.vercel.app.
`git push` sur main = publié. Toujours avec mon accord.

## Fait aujourd'hui

1. **Extensions sans logo : EN LIGNE**
   - Les quelque 3 400 extensions sans logo ont une plaque à la couleur de leur jeu : filet de couleur à gauche, fond légèrement teinté, code en grand (ex. « BT27 »).
   - Sans code : le nom et l'année (deux séries promo peuvent avoir le même nom).
   - Fichiers : `src/components/SetLogo.tsx` (classe `sl-plate`), `src/theme.css`.
   - Reste l'étape 2 : les vrais logos jeu par jeu dans `public/logos/ext` et `src/lib/extLogos.ts`. Ordre : Pokémon japonais, Yu-Gi-Oh!, One Piece, Lorcana, Pokémon, Dragon Ball Fusion World, Digimon, Star Wars Unlimited, Gundam, Riftbound.

2. **Code reçu par e-mail : 8 cases**
   - Supabase envoie un code à 8 chiffres (le réglage à 6 du 19/12 ne tient plus). L'écran a 8 cases ; un code à 6 ou 7 chiffres marche aussi, après une pause.
   - Corrigé ce soir : une 9ᵉ case apparaissait après le 8ᵉ chiffre.
   - Fichiers : `src/components/AuthScreen.tsx` (CodeBoxes), `src/auth.css`.

3. **E-mail qui tombait en indésirable : réglé**
   - Avant : il partait de hello.novalabs@outlook.com par Brevo, Outlook le marquait « Non vérifié ».
   - Maintenant : expéditeur **Cardora <cardora@brilva.fr>**, ajouté et vérifié dans Brevo (brilva.fr y était déjà authentifié). Dans Supabase (projet Cardora), réglages SMTP : « Sender email » = cardora@brilva.fr.
   - Le compte Supabase de Cardora n'est pas celui de Luxie : je me connecte moi-même dans Chrome.

4. **Nouvel e-mail du code**
   - Fond clair, trois vraies cartes en haut (Nymphali-ex, Dracaufeu-ex, Ire-Foudre-ex), le code en blanc sur noir, « Réalisé par » et le logo BRILVA Labs en bas.
   - Les images des cartes sont sur le site (`public/mail/`), pas chez un autre site.
   - Modèle : `docs/a-coller/email-code.html`. Il va dans Supabase, Authentication, Emails, Templates : « Magic link or OTP » et « Confirm sign up ».

5. **Écran de connexion : EN LIGNE**
   - Le panneau noir et tout ce qui « faisait IA » sont partis : pastille Connexion / Créer un compte, titre géant « Content de te revoir », liste d'avantages à icônes, « Gratuit, aucune carte bancaire », slogan.
   - Il reste : « Connexion » en titre simple, une phrase, la case e-mail, le bouton, « Pas encore de compte ? Créer un compte », et les prix Cardmarket du jour sur fond blanc.

## À vérifier
- Demander un vrai code : l'e-mail arrive-t-il dans la boîte de réception, avec le nouveau design ? Si non, cliquer « Courrier légitime » une fois.
- Taper les 8 chiffres : pas de 9ᵉ case.

## Règles à garder
- Style sobre, façon boutique. Pas de grands aplats noirs, pas d'icônes dans des carrés noirs avec des phrases d'avantages, pas de titres géants accueillants, pas de pastilles à bascule, pas de slogans. De vrais chiffres et de vraies cartes.
- Pas d'anglais mêlé au français, pas de « → » ni de « · », pas de titres en capitales.
- Tout texte nouveau passe par `tr('…')` et se traduit dans `src/i18n/en.ts` et `es.ts`.
- Contrôles : `npx vitest run ; npx tsc -p tsconfig.app.json --noEmit ; npx vite build ; node scripts/scan.test.ts ; node scripts/identify.test.ts`.
- Aperçu local : serveur « cardora » (port 5191, ou 5192 s'il est pris).
- Supabase et clés secrètes : c'est moi qui les règle et qui les colle.
