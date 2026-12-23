# Reprise Cardora, 23 décembre 2026 (nuit) : formules, cartes gradées, scan

État : PUBLIÉ le 23/12 avec l’accord de l’utilisateur. SQL 013 à lancer dans Supabase avant d'ouvrir les abonnements.

- **Formules** Gratuit, Plus 3,99 €, Ultra 7,99 €, au mois seulement (tableau de l'utilisateur, 23/12). Tout est dans `src/lib/plusInfo.ts`. Tant que les paiements ne sont pas ouverts, rien n'est limité et la page n'est pas liée dans l'appli.
  Serveur : `api/_plus.ts` (`tierOf`), `api/abonnement.ts` (`payer`, `ultra`), `api/scan.ts` (compteurs par mois), `api/alerts.ts` (`keepAlerts`), `supabase/013_formules.sql`. Ultra : garde-fou à 3 000 scans et 300 pages par mois, écrit dans les conditions.
  À l'ouverture : changer aussi la réponse « Cardora est-il gratuit ? » de l'accueil (elle dit 30 lectures par jour).
- **Liste de vente** : `src/components/SaleList.tsx`, dans Investir, Objets.
- **Cartes gradées** : onglet « Gradée » du scanner, boîtier `src/components/Slab.tsx`, note, certificat et valeur gardés. Les ventes eBay viennent de Pokémon Price Tracker, formule gratuite réservée à un usage non commercial : à régler avant de vendre Plus.
- **Scan** : cartes japonaises (28 118) et petits jeux ajoutés, voir `scripts/empreintes/LISEZ-MOI.md`.
- **Prix des cartes anciennes** : 40 % Europe et 60 % États-Unis quand l'écart dépasse 30 %.
- **Catalogue** : McDonald's, kits et promos en français (`public/fr`, 786 photos), images des extensions sans logo (`scripts/couvertures.py`).
- **Aussi** : lancement avec cartes qui défilent, discussion au téléphone, amis par identifiant.
- Pas testé : vraie lecture d'un boîtier par l'IA, caméra d'un vrai téléphone, vrai paiement.
