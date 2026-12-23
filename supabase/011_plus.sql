-- Cardora Plus : l'abonnement de chacun (23/12/2026). Peut être relancé sans risque.
-- Seul le serveur (api/abonnement.ts, clé secrète) lit et écrit : aucune règle pour les visiteurs.
-- Aucune donnée de carte bancaire ici : Stripe les garde.
create table if not exists public.plus (
  user_id uuid primary key references auth.users on delete cascade,
  customer text unique,                    -- numéro de client chez Stripe
  until timestamptz,                       -- payé jusqu'à cette date
  cancel boolean not null default false,   -- résilié : s'arrête à cette date
  period text check (period in ('month', 'year')),
  updated_at timestamptz not null default now()
);
alter table public.plus enable row level security;
revoke all on public.plus from anon, authenticated;
grant select, insert, update, delete on public.plus to service_role;
