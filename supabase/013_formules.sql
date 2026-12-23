-- Cardora : formules Gratuit, Plus et Ultra, comptées par mois (23/12/2026)
-- Ne retire rien : les compteurs par jour (006, 009) restent et servent tant que les abonnements ne sont pas ouverts.
alter table public.plus add column if not exists tier text not null default 'plus';
alter table public.plus drop constraint if exists plus_tier_check;
alter table public.plus add constraint plus_tier_check check (tier in ('plus', 'ultra'));

create table if not exists public.scan_months (
  user_id uuid not null references auth.users on delete cascade,
  month date not null,              -- premier jour du mois, UTC
  reads int not null default 0,     -- lectures par l'IA
  pages int not null default 0,     -- pages de classeur
  primary key (user_id, month)
);
alter table public.scan_months enable row level security;
revoke all on public.scan_months from anon, authenticated;
grant select, insert, update, delete on public.scan_months to service_role;

-- Prend une lecture (ou une page) du mois : renvoie ce qui reste, ou null si la limite est atteinte.
-- Les scans offerts par le parrainage servent quand les lectures du mois sont finies.
create or replace function public.take_month(p_user uuid, p_page boolean, p_limit int) returns int
language plpgsql security definer set search_path = '' as $$
declare v int; extra int; m date := date_trunc('month', now() at time zone 'utc')::date;
begin
  if p_limit > 0 then
    insert into public.scan_months as s (user_id, month, reads, pages)
      values (p_user, m, case when p_page then 0 else 1 end, case when p_page then 1 else 0 end)
      on conflict (user_id, month) do update set
        reads = s.reads + case when p_page then 0 else 1 end,
        pages = s.pages + case when p_page then 1 else 0 end
        where case when p_page then s.pages else s.reads end < p_limit
      returning p_limit - case when p_page then s.pages else s.reads end into v;
  end if;
  if p_page then return v; end if;
  if v is not null then
    select b.n into extra from public.scan_bonus b where b.user_id = p_user;
    return v + coalesce(extra, 0);
  end if;
  update public.scan_bonus b set n = b.n - 1 where b.user_id = p_user and b.n > 0 returning b.n into v;
  return v;
end $$;

-- Rend une lecture ou une page (l'IA n'a rien lu).
create or replace function public.give_back_month(p_user uuid, p_page boolean) returns void
language sql security definer set search_path = '' as $$
  update public.scan_months set
    reads = greatest(reads - case when p_page then 0 else 1 end, 0),
    pages = greatest(pages - case when p_page then 1 else 0 end, 0)
  where user_id = p_user and month = date_trunc('month', now() at time zone 'utc')::date;
$$;

revoke all on function public.take_month(uuid, boolean, int), public.give_back_month(uuid, boolean) from public, anon, authenticated;
grant execute on function public.take_month(uuid, boolean, int), public.give_back_month(uuid, boolean) to service_role;
