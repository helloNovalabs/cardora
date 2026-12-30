-- Cardora : les pannes de l'appli, pour les réparer (30/12/2026)
-- Aucune donnée personnelle : ni compte, ni adresse IP, ni carte. Une ligne par panne et par jour, avec le nombre de fois.
-- Seul le serveur (api/panne.ts, clé secrète) écrit ; aucun visiteur ne peut lire.
create table if not exists public.pannes (
  day date not null,                -- jour UTC
  id text not null,                 -- empreinte de la panne (message + endroit + page + version)
  message text not null,
  place text not null default '',   -- fichier:ligne:colonne
  page text not null default '',    -- partie du site, sans détail
  device text not null default '',  -- genre d'appareil de la première fois
  lang text not null default '',
  build text not null default '',   -- version de l'appli
  n int not null default 1,
  primary key (day, id)
);
alter table public.pannes enable row level security;
revoke all on public.pannes from public, anon, authenticated;
grant select, insert, update, delete on public.pannes to service_role;

-- Ajoute une panne, ou compte une fois de plus. 200 pannes différentes par jour au plus ; tout s'efface après 90 jours.
create or replace function public.note_panne(p_message text, p_at text, p_page text, p_device text, p_lang text, p_build text) returns void
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'utc')::date; k text := md5(concat_ws('|', p_message, p_at, p_page, p_build));
begin
  update public.pannes set n = n + 1 where day = d and id = k;
  if found then return; end if;
  delete from public.pannes where day < d - 90;
  if (select count(*) from public.pannes where day = d) >= 200 then return; end if;
  insert into public.pannes (day, id, message, place, page, device, lang, build)
    values (d, k, left(p_message, 200), left(p_at, 600), left(p_page, 60), left(p_device, 40), left(p_lang, 5), left(p_build, 10))
    on conflict (day, id) do update set n = public.pannes.n + 1;
end $$;
revoke all on function public.note_panne(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.note_panne(text, text, text, text, text, text) to service_role;
