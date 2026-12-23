-- Cardora : ma bannière, et une photo de la galerie pour l'image d'un groupe (23/12/2026).
-- À lancer après 011_plus.sql. Peut être relancé sans risque : rien n'est effacé.

-- Ma bannière : une photo recadrée sur l'appareil, ou l'image d'une carte. Elle part avec le compte.
alter table public.people add column if not exists banner text;
alter table public.people drop constraint if exists people_banner_check;
alter table public.people add constraint people_banner_check check (
  (length(banner) <= 150000 and banner ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$') or (length(banner) <= 400 and banner ~ '^https://[^[:space:]<>"]+$'));

-- Changer ma bannière ('' la retire). Réponses : ok, photo (image refusée).
create or replace function public.save_banner(p_banner text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  if p_banner is null then return 'photo'; end if;
  insert into public.people as p (user_id, banner) values (me, nullif(p_banner, ''))
  on conflict (user_id) do update set banner = excluded.banner, updated_at = now();
  return 'ok';
exception when check_violation then return 'photo';
end $$;

-- La bannière de quelqu'un : la mienne (p_id vide), ou celle d'un ami ou d'un membre de mes groupes. Sinon rien.
create or replace function public.person_banner(p_id uuid default null) returns text
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  if p_id is not null and p_id <> me and not public.are_linked(me, p_id) then return null; end if;
  return (select p.banner from public.people p where p.user_id = coalesce(p_id, me));
end $$;

-- L'image d'un groupe : celle d'une carte, ou maintenant une petite photo recadrée
alter table public.groups drop constraint if exists groups_pic_check;
alter table public.groups add constraint groups_pic_check check (
  (length(pic) <= 60000 and pic ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$') or (length(pic) <= 400 and pic ~ '^https://[^[:space:]<>"]+$'));
create or replace function public.group_pic(p_group uuid, p_pic text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'pas connecté'; end if;
  if p_pic is null or public.group_boss(p_group) is distinct from auth.uid() then return false; end if;
  update public.groups set pic = nullif(p_pic, '') where id = p_group;
  return true;
exception when check_violation then return false;
end $$;

revoke all on function public.save_banner(text), public.person_banner(uuid), public.group_pic(uuid, text) from public, anon;
grant execute on function public.save_banner(text), public.person_banner(uuid), public.group_pic(uuid, text) to authenticated;
