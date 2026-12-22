-- Cardora : parrainage, scans bonus, lien et image d'un groupe (22/12/2026). À lancer après 008_groupes.sql. Peut être relancé sans risque.
-- Un nouveau compte arrivé par le lien d'un ami : quand les deux sont amis, chacun gagne 50 scans, utilisés après les 30 gratuits du jour.
-- Les tables sont fermées : on ne passe que par les fonctions ci-dessous.

create table if not exists public.referrals (
  invited uuid primary key references auth.users on delete cascade, -- une seule fois par personne
  by_user uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  done_at timestamptz,                                              -- le jour où le cadeau est parti
  check (invited <> by_user)
);
create index if not exists referrals_by on public.referrals (by_user);

create table if not exists public.scan_bonus (
  user_id uuid primary key references auth.users on delete cascade,
  n int not null default 0 check (n >= 0),                          -- scans bonus qui restent
  friends int not null default 0                                    -- amis parrainés (10 au plus donnent un cadeau)
);

alter table public.referrals enable row level security;
alter table public.scan_bonus enable row level security;
revoke all on public.referrals, public.scan_bonus from anon, authenticated;

-- Le cadeau part tout seul, au moment où les deux deviennent amis
create or replace function public.referral_gift() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.referrals;
begin
  if new.status <> 'ok' then return null; end if;
  update public.referrals x set done_at = now()
    where x.done_at is null and ((x.invited = new.a and x.by_user = new.b) or (x.invited = new.b and x.by_user = new.a)) returning * into r;
  if not found then return null; end if;
  insert into public.scan_bonus as b (user_id, n) values (r.invited, 50) on conflict (user_id) do update set n = b.n + 50;
  insert into public.scan_bonus as b (user_id, n, friends) values (r.by_user, 50, 1)
    on conflict (user_id) do update set n = b.n + case when b.friends < 10 then 50 else 0 end, friends = b.friends + 1;
  return null;
end $$;
drop trigger if exists referral_gift on public.friends;
create trigger referral_gift after insert or update of status on public.friends for each row execute function public.referral_gift();

-- Ouvrir le lien d'un ami : la demande d'ami part, et le parrainage est noté si le compte a moins de 14 jours.
-- Mêmes réponses que ask_friend.
create or replace function public.claim_invite(p_code uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_other uuid; r text; fresh boolean := false;
begin
  if me is null then raise exception 'pas connecté'; end if;
  select p.user_id into v_other from public.people p where p.code = p_code and p.pseudo is not null;
  if v_other is not null and v_other <> me and exists (select 1 from auth.users u where u.id = me and u.created_at > now() - interval '14 days')
    and not public.are_friends(me, v_other)
    and not exists (select 1 from public.referrals x where x.invited = v_other and x.by_user = me) then
    insert into public.referrals (invited, by_user) values (me, v_other) on conflict (invited) do nothing;
    fresh := found;
  end if;
  r := public.ask_friend(null, p_code);
  if fresh and r not in ('envoye', 'amis') then delete from public.referrals x where x.invited = me and x.done_at is null; end if;
  return r;
end $$;

-- Mes scans bonus et mes amis parrainés. wait : arrivés par mon lien, pas encore amis avec moi.
create or replace function public.my_bonus() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  return jsonb_build_object(
    'n', coalesce((select b.n from public.scan_bonus b where b.user_id = me), 0),
    'friends', coalesce((select b.friends from public.scan_bonus b where b.user_id = me), 0),
    'wait', (select count(*) from public.referrals x where x.by_user = me and x.done_at is null),
    'mine', (select case when x.done_at is null then 'wait' else 'done' end from public.referrals x where x.invited = me));
end $$;

-- Les scans : d'abord les gratuits du jour, puis les bonus. Même nom et mêmes réponses qu'avant (le serveur de scan ne change pas).
create or replace function public.take_scan(p_user uuid, p_limit int) returns int
language plpgsql security definer set search_path = '' as $$
declare v int; extra int;
begin
  insert into public.scans as s (user_id, day, n) values (p_user, (now() at time zone 'utc')::date, 1)
    on conflict (user_id, day) do update set n = s.n + 1 where s.n < p_limit
    returning p_limit - s.n into v;
  if v is not null then
    select b.n into extra from public.scan_bonus b where b.user_id = p_user;
    return v + coalesce(extra, 0);
  end if;
  update public.scan_bonus b set n = b.n - 1 where b.user_id = p_user and b.n > 0 returning b.n into v;
  return v;
end $$;

-- Groupes : une image, et un lien pour rejoindre directement ------------------------------------------------------
alter table public.groups add column if not exists code uuid not null default gen_random_uuid();
alter table public.groups add column if not exists pic text check (length(pic) <= 400 and pic ~ '^https://[^[:space:]<>"]+$');
create unique index if not exists groups_code on public.groups (code);

-- Le lien du groupe, pour un membre. p_new : en faire un nouveau, l'ancien ne marche plus (seulement celui qui gère).
create or replace function public.group_link(p_group uuid, p_new boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v uuid;
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not public.in_group(p_group, me) then return null; end if;
  if p_new then
    if public.group_boss(p_group) is distinct from me then return null; end if;
    update public.groups g set code = gen_random_uuid() where g.id = p_group;
  end if;
  select g.code into v from public.groups g where g.id = p_group;
  return v;
end $$;

-- Ce que voit une personne connectée qui ouvre le lien : le nom, l'image et le nombre de membres. Jamais qui ils sont.
create or replace function public.group_peek(p_code uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  return (select jsonb_build_object('id', g.id, 'name', g.name, 'pic', g.pic, 'in', public.in_group(g.id, me),
      'n', (select count(*) from public.group_members m where m.group_id = g.id and m.status = 'ok'))
    from public.groups g where g.code = p_code and not public.are_blocked(me, public.group_boss(g.id)));
end $$;

-- Rejoindre par le lien. Réponses : ok, introuvable, pseudo (choisis d'abord le tien), trop (20 groupes), plein (30 personnes).
create or replace function public.join_group(p_code uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v uuid;
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not exists (select 1 from public.people p where p.user_id = me and p.pseudo is not null) then return 'pseudo'; end if;
  -- La ligne est gardée le temps de compter : deux arrivées en même temps ne dépassent pas 30
  select g.id into v from public.groups g where g.code = p_code for update;
  if v is null or public.are_blocked(me, public.group_boss(v)) then return 'introuvable'; end if;
  if public.in_group(v, me) then return 'ok'; end if;
  if (select count(*) from public.group_members m where m.user_id = me and m.status = 'ok') >= 20 then return 'trop'; end if;
  if (select count(*) from public.group_members m where m.group_id = v and m.status = 'ok') >= 30 then return 'plein'; end if;
  insert into public.group_members (group_id, user_id, status) values (v, me, 'ok')
    on conflict (group_id, user_id) do update set status = 'ok', joined_at = now();
  return 'ok';
end $$;

-- L'image du groupe : celle d'une carte, choisie par celui qui gère ('' la retire)
create or replace function public.group_pic(p_group uuid, p_pic text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'pas connecté'; end if;
  if public.group_boss(p_group) is distinct from auth.uid() or length(p_pic) > 400 or (p_pic <> '' and p_pic !~ '^https://[^[:space:]<>"]+$') then return false; end if;
  update public.groups set pic = nullif(p_pic, '') where id = p_group;
  return true;
end $$;

-- Les images de mes groupes et de ceux où l'on m'invite
create or replace function public.my_group_pics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'pas connecté'; end if;
  return coalesce((select jsonb_object_agg(g.id, g.pic) from public.groups g join public.group_members m on m.group_id = g.id
    where m.user_id = auth.uid() and m.status in ('ok', 'ask') and g.pic is not null), '{}'::jsonb);
end $$;

-- Quelqu'un est retiré par celui qui gère : le lien change, sinon il reviendrait avec l'ancien
create or replace function public.group_new_code() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'ok' and old.user_id is distinct from auth.uid() then update public.groups g set code = gen_random_uuid() where g.id = old.group_id; end if;
  return null;
end $$;
drop trigger if exists group_new_code on public.group_members;
create trigger group_new_code after delete on public.group_members for each row execute function public.group_new_code();

-- Qui peut appeler quoi
revoke all on function public.referral_gift(), public.group_new_code() from public, anon, authenticated;
revoke all on function public.take_scan(uuid, int) from public, anon, authenticated;
grant execute on function public.take_scan(uuid, int) to service_role;
revoke all on function public.claim_invite(uuid), public.my_bonus(), public.group_link(uuid, boolean), public.group_peek(uuid), public.join_group(uuid),
  public.group_pic(uuid, text), public.my_group_pics() from public, anon;
grant execute on function public.claim_invite(uuid), public.my_bonus(), public.group_link(uuid, boolean), public.group_peek(uuid), public.join_group(uuid),
  public.group_pic(uuid, text), public.my_group_pics() to authenticated;
