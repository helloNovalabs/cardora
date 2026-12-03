-- Cardora : prix des cartes gradées (ventes eBay par société et par note), gardés 5 jours (03/12/2026)
-- Rempli par le serveur (api/graded.ts) avec la clé secrète. Lecture publique, aucune écriture pour les visiteurs.
create table if not exists public.graded_prices (
  tp bigint primary key,            -- numéro du produit TCGplayer
  data jsonb not null,              -- { "PSA 10": { "median": 660, "count": 27, "last": "2026-11-30" }, ... } en dollars
  fetched_at timestamptz not null default now()
);
alter table public.graded_prices enable row level security;
drop policy if exists "prix gradés lisibles par tous" on public.graded_prices;
create policy "prix gradés lisibles par tous" on public.graded_prices for select using (true);
