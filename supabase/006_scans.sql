-- Cardora : scans par IA, 30 par jour et par personne (05/12/2026)
-- Seul le serveur (api/scan.ts, clé secrète) lit et écrit : aucune règle pour les visiteurs.
create table if not exists public.scans (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,                -- jour UTC
  n int not null default 0,         -- scans faits ce jour-là
  primary key (user_id, day)
);
alter table public.scans enable row level security;

-- Prend un scan : renvoie ceux qui restent après celui-ci, ou null si la limite est atteinte.
create or replace function public.take_scan(p_user uuid, p_limit int) returns int
language sql security definer set search_path = public as $$
  insert into scans (user_id, day, n) values (p_user, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set n = scans.n + 1 where scans.n < p_limit
  returning p_limit - n;
$$;

-- Rend un scan (l'IA n'a pas répondu ou n'a rien lu) : on ne compte que les scans utiles.
create or replace function public.give_back_scan(p_user uuid) returns void
language sql security definer set search_path = public as $$
  update scans set n = greatest(n - 1, 0) where user_id = p_user and day = (now() at time zone 'utc')::date;
$$;

revoke all on function public.take_scan(uuid, int) from public, anon, authenticated;
revoke all on function public.give_back_scan(uuid) from public, anon, authenticated;
grant execute on function public.take_scan(uuid, int) to service_role;
grant execute on function public.give_back_scan(uuid) to service_role;
