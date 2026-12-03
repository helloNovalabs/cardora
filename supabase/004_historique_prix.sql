-- Cardora : historique long des prix, un point par carte et par jour (03/12/2026)
-- Rempli chaque matin par le serveur (api/alerts.ts, clé secrète) pour toutes les cartes
-- que quelqu'un possède ou veut. Les prix sont publics : tout le monde peut les lire, personne ne peut écrire.
create table if not exists public.price_history (
  card_key text not null,
  d date not null,
  v numeric not null,
  cur text not null default 'EUR',
  primary key (card_key, d)
);
alter table public.price_history enable row level security;
drop policy if exists "prix lisibles par tous" on public.price_history;
create policy "prix lisibles par tous" on public.price_history for select using (true);
