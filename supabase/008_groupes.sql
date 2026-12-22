-- Cardora : groupes d'amis (22/12/2026). À lancer après 007_amis.sql.
-- Un groupe réunit des personnes invitées par leurs amis. Entre membres, on voit les cartes et les envies (si la personne le veut bien)
-- et on se propose des échanges. Les tables sont fermées : on ne passe que par les fonctions ci-dessous.

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 40),
  owner uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

-- status : ask = invité, ok = membre, no = a dit non (on ne la réinvite pas pendant 7 jours)
create table if not exists public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  status text not null default 'ask' check (status in ('ask', 'ok', 'no')),
  invited_by uuid references auth.users on delete set null,
  show_trades boolean not null default true,          -- le groupe voit mes échanges acceptés avec ses membres
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_u on public.group_members (user_id, status);

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
revoke all on public.groups, public.group_members from anon, authenticated;

-- Un groupe sans plus aucun membre disparaît (départ du dernier, compte supprimé)
create or replace function public.group_clean() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.groups g where g.id = old.group_id and not exists (select 1 from public.group_members m where m.group_id = g.id and m.status = 'ok');
  return null;
end $$;
drop trigger if exists group_clean on public.group_members;
create trigger group_clean after delete on public.group_members for each row execute function public.group_clean();

-- Outils internes
create or replace function public.in_group(g uuid, x uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members m where m.group_id = g and m.user_id = x and m.status = 'ok');
$$;
create or replace function public.are_blocked(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks k where (k.user_id = x and k.other = y) or (k.user_id = y and k.other = x));
$$;
-- Celui qui gère : le créateur, ou le plus ancien membre s'il est parti
create or replace function public.group_boss(g uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.user_id from public.group_members m join public.groups o on o.id = m.group_id
    where m.group_id = g and m.status = 'ok' order by (m.user_id = o.owner) desc nulls last, m.joined_at, m.user_id limit 1;
$$;
-- Amis, ou membres d'un même groupe (sauf si l'un a bloqué l'autre)
create or replace function public.are_linked(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select x <> y and (public.are_friends(x, y) or (not public.are_blocked(x, y) and exists (
    select 1 from public.group_members a join public.group_members b on b.group_id = a.group_id
      where a.user_id = x and b.user_id = y and a.status = 'ok' and b.status = 'ok')));
$$;

-- Mes groupes et leurs membres, et les groupes où l'on m'invite (sans la liste des membres tant que je n'ai pas dit oui)
create or replace function public.my_groups() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  return jsonb_build_object(
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'boss', public.group_boss(g.id), 'show', mine.show_trades,
        'members', (select jsonb_agg(m.user_id order by m.joined_at, m.user_id) from public.group_members m where m.group_id = g.id and m.status = 'ok' and not public.are_blocked(me, m.user_id)),
        'waiting', (select count(*) from public.group_members m where m.group_id = g.id and m.status = 'ask')) order by lower(g.name))
      from public.group_members mine join public.groups g on g.id = mine.group_id where mine.user_id = me and mine.status = 'ok'), '[]'::jsonb),
    'asked', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'by', p.pseudo,
        'n', (select count(*) from public.group_members m where m.group_id = g.id and m.status = 'ok')) order by mine.joined_at desc)
      from public.group_members mine join public.groups g on g.id = mine.group_id left join public.people p on p.user_id = mine.invited_by
      where mine.user_id = me and mine.status = 'ask'), '[]'::jsonb),
    -- Les autres membres, une seule fois chacun
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.user_id, 'pseudo', p.pseudo, 'photo', p.photo, 'show', p.show_cards))
      from public.people p where p.user_id <> me and p.pseudo is not null and not public.are_blocked(me, p.user_id) and exists (
        select 1 from public.group_members a join public.group_members b on b.group_id = a.group_id
          where a.user_id = me and b.user_id = p.user_id and a.status = 'ok' and b.status = 'ok')), '[]'::jsonb)
  );
end $$;

-- Outil interne : invite ceux de la liste qui sont mes amis. 30 personnes au plus par groupe.
create or replace function public.group_ask(g uuid, me uuid, ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.group_members as m (group_id, user_id, invited_by)
    select g, x.id, me from (select distinct unnest(ids[1:30]) as id) x
      where public.are_friends(me, x.id)
      limit greatest(0, 30 - (select count(*) from public.group_members k where k.group_id = g and k.status in ('ask', 'ok')))
    on conflict (group_id, user_id) do update set status = 'ask', invited_by = excluded.invited_by, joined_at = now()
      where m.status = 'no' and m.joined_at < now() - interval '7 days';
end $$;

-- Créer un groupe. Réponses : ok, pseudo (choisis d'abord le tien), nom, trop.
create or replace function public.new_group(p_name text, p_ids uuid[] default '{}') returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v uuid; n text := trim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:][:space:]]+', ' ', 'g'));
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not exists (select 1 from public.people p where p.user_id = me and p.pseudo is not null) then return 'pseudo'; end if;
  if length(n) not between 2 and 40 then return 'nom'; end if;
  if (select count(*) from public.group_members m where m.user_id = me and m.status = 'ok') >= 20 then return 'trop'; end if;
  insert into public.groups (name, owner) values (n, me) returning id into v;
  insert into public.group_members (group_id, user_id, status) values (v, me, 'ok');
  perform public.group_ask(v, me, p_ids);
  return 'ok';
end $$;

-- Un membre invite ses propres amis
create or replace function public.invite_group(p_group uuid, p_ids uuid[]) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not public.in_group(p_group, me) then return false; end if;
  perform public.group_ask(p_group, me, p_ids);
  return true;
end $$;

-- Répondre à une invitation. Réponses : ok, trop (20 groupes au plus), fini (elle n'existe plus).
create or replace function public.answer_group(p_group uuid, p_yes boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  if p_yes and (select count(*) from public.group_members m where m.user_id = me and m.status = 'ok') >= 20 then return 'trop'; end if;
  update public.group_members set status = case when p_yes then 'ok' else 'no' end, joined_at = now()
    where group_id = p_group and user_id = me and status = 'ask';
  return case when found then 'ok' else 'fini' end;
end $$;

-- Gérer : renommer, retirer quelqu'un, supprimer (seulement celui qui gère). Faux = pas le droit, ou nom refusé.
create or replace function public.edit_group(p_group uuid, p_name text default null, p_out uuid default null, p_delete boolean default false) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n text := trim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:][:space:]]+', ' ', 'g'));
begin
  if me is null then raise exception 'pas connecté'; end if;
  if public.group_boss(p_group) is distinct from me then return false; end if;
  if p_delete then delete from public.groups where id = p_group; return true; end if;
  if p_out is not null and p_out <> me then delete from public.group_members where group_id = p_group and user_id = p_out; end if;
  if p_name is not null then
    if length(n) not between 2 and 40 then return false; end if;
    update public.groups set name = n where id = p_group;
  end if;
  return true;
end $$;

-- Mes choix dans un groupe : partir, ou montrer mes échanges
create or replace function public.leave_group(p_group uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'pas connecté'; end if;
  delete from public.group_members where group_id = p_group and user_id = auth.uid() and status = 'ok';
end $$;
create or replace function public.show_group(p_group uuid, p_show boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'pas connecté'; end if;
  update public.group_members set show_trades = coalesce(p_show, false) where group_id = p_group and user_id = auth.uid() and status = 'ok';
end $$;

-- Outil interne : les cartes ou les envies de quelqu'un (jamais une erreur si la case est vide)
create or replace function public.part_of(d jsonb, k text) returns jsonb
language sql immutable set search_path = '' as $$ select case when jsonb_typeof(d -> k) = 'object' then d -> k else '{}'::jsonb end $$;

-- La page d'un groupe : qui a ce que je cherche, qui cherche ce que j'ai, et les échanges acceptés entre membres.
create or replace function public.group_page(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); mine jsonb;
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not public.in_group(p_group, me) then return null; end if;
  select c.data into mine from public.collections c where c.user_id = me;
  return (
    with mates as materialized (
      select m.user_id as id, public.part_of(c.data, 'owned') as owned, public.part_of(c.data, 'wish') as wish
        from public.group_members m join public.people p on p.user_id = m.user_id and p.show_cards left join public.collections c on c.user_id = m.user_id
        where m.group_id = p_group and m.status = 'ok' and m.user_id <> me and not public.are_blocked(me, m.user_id))
    select jsonb_build_object(
      'get', coalesce((select jsonb_agg(x.j) from (select jsonb_build_object('who', a.id, 'card', o.v -> 'card', 'qty', o.v -> 'qty', 'price', o.v -> 'price', 'by', o.v #> '{grade,by}', 'g', o.v #> '{grade,g}') as j
        from jsonb_object_keys(public.part_of(mine, 'wish')) k(key) cross join mates a cross join lateral (select a.owned -> k.key as v) o where o.v is not null limit 200) x), '[]'::jsonb),
      'give', coalesce((select jsonb_agg(x.j) from (select jsonb_build_object('who', a.id, 'card', o.v -> 'card', 'price', o.v -> 'price') as j
        from mates a cross join lateral jsonb_each(a.wish) o(key, v) where public.part_of(mine, 'owned') ? o.key limit 200) x), '[]'::jsonb),
      'trades', coalesce((select jsonb_agg(x.j) from (select jsonb_build_object('id', t.id, 'from', t.sender, 'to', t.receiver, 'link', t.link, 'at', t.created_at) as j
        from public.friend_trades t
          join public.group_members a on a.group_id = p_group and a.user_id = t.sender and a.status = 'ok' and a.show_trades
          join public.group_members b on b.group_id = p_group and b.user_id = t.receiver and b.status = 'ok' and b.show_trades
        where t.status = 'yes' and t.created_at >= greatest(a.joined_at, b.joined_at)
          and not public.are_blocked(me, t.sender) and not public.are_blocked(me, t.receiver)
        order by t.created_at desc limit 30) x), '[]'::jsonb)));
end $$;

-- « Qui a cette carte ? » dans le groupe
create or replace function public.group_find(p_group uuid, p_text text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); q text := lower(trim(coalesce(p_text, '')));
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not public.in_group(p_group, me) or length(q) not between 2 and 60 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(x.j) from (
    select jsonb_build_object('who', m.user_id, 'card', o.v -> 'card', 'qty', o.v -> 'qty', 'price', o.v -> 'price', 'by', o.v #> '{grade,by}', 'g', o.v #> '{grade,g}') as j
      from public.group_members m join public.people p on p.user_id = m.user_id and p.show_cards join public.collections c on c.user_id = m.user_id
        cross join lateral jsonb_each(public.part_of(c.data, 'owned')) o(key, v)
      where m.group_id = p_group and m.status = 'ok' and m.user_id <> me and not public.are_blocked(me, m.user_id)
        and position(q in lower(o.v #>> '{card,name}')) > 0
      limit 60) x), '[]'::jsonb);
end $$;

-- Les fonctions de 007, ouvertes aussi aux membres d'un même groupe -------------------------------------------------

create or replace function public.my_friends() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  return jsonb_build_object(
    'me', (select jsonb_build_object('pseudo', p.pseudo, 'photo', p.photo, 'show', p.show_cards, 'code', p.code) from public.people p where p.user_id = me),
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', p.user_id, 'pseudo', p.pseudo, 'photo', p.photo, 'show', p.show_cards) order by lower(p.pseudo))
      from public.friends f join public.people p on p.user_id = case when f.a = me then f.b else f.a end
      where f.status = 'ok' and (f.a = me or f.b = me)), '[]'::jsonb),
    'asked', coalesce((select jsonb_agg(jsonb_build_object('id', p.user_id, 'pseudo', p.pseudo, 'photo', p.photo) order by f.created_at desc)
      from public.friends f join public.people p on p.user_id = f.a where f.b = me and f.status = 'ask'), '[]'::jsonb),
    'sent', coalesce((select jsonb_agg(jsonb_build_object('id', p.user_id, 'pseudo', p.pseudo) order by f.created_at desc)
      from public.friends f join public.people p on p.user_id = f.b where f.a = me and f.status in ('ask', 'no')), '[]'::jsonb),
    'trades', coalesce((select jsonb_agg(x.t order by x.at desc) from (
      select t.created_at as at, jsonb_build_object('id', t.id, 'mine', t.sender = me, 'who', case when t.sender = me then t.receiver else t.sender end,
        'link', t.link, 'status', t.status, 'at', t.created_at) as t
      from public.friend_trades t
      where (t.sender = me or t.receiver = me) and t.status <> 'old' and public.are_linked(t.sender, t.receiver)
      order by t.created_at desc limit 30) x), '[]'::jsonb)
  );
end $$;

create or replace function public.remove_friend(p_id uuid, p_block boolean default false, p_report boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  -- On ne bloque ou signale que quelqu'un avec qui on a un lien
  if (p_block or p_report) and (public.are_linked(me, p_id) or exists (select 1 from public.friends f where (f.a = me and f.b = p_id) or (f.a = p_id and f.b = me))) then
    insert into public.blocks (user_id, other, reported) values (me, p_id, p_report)
      on conflict (user_id, other) do update set reported = public.blocks.reported or excluded.reported;
  end if;
  update public.friends set status = 'gone' where a = me and b = p_id and status = 'no';
  delete from public.friends f where f.status in ('ask', 'ok') and ((f.a = me and f.b = p_id) or (f.a = p_id and f.b = me));
  delete from public.friend_trades t where (t.sender = me and t.receiver = p_id) or (t.sender = p_id and t.receiver = me);
end $$;

create or replace function public.friend_cards(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare d jsonb;
begin
  if auth.uid() is null then raise exception 'pas connecté'; end if;
  if not public.are_linked(auth.uid(), p_id) then return null; end if;
  if not exists (select 1 from public.people p where p.user_id = p_id and p.show_cards) then return null; end if;
  select c.data into d from public.collections c where c.user_id = p_id;
  return jsonb_build_object(
    'cards', coalesce((select jsonb_agg(jsonb_build_object('card', o.v -> 'card', 'qty', o.v -> 'qty', 'price', o.v -> 'price', 'by', o.v #> '{grade,by}', 'g', o.v #> '{grade,g}'))
      from (select e.value as v from jsonb_each(public.part_of(d, 'owned')) e limit 5000) o), '[]'::jsonb),
    'wish', coalesce((select jsonb_agg(jsonb_build_object('card', o.v -> 'card', 'price', o.v -> 'price'))
      from (select e.value as v from jsonb_each(public.part_of(d, 'wish')) e limit 1000) o), '[]'::jsonb)
  );
end $$;

create or replace function public.send_trade(p_id uuid, p_link text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not public.are_linked(me, p_id) then return 'introuvable'; end if;
  if p_link is null or p_link !~ '^#e=[A-Za-z0-9_-]+$' or length(p_link) > 12000 then return 'lien'; end if;
  if (select count(*) from public.friend_trades t where t.sender = me and t.created_at > now() - interval '1 day') >= 40 then return 'trop'; end if;
  update public.friend_trades set status = 'old' where status = 'new' and ((sender = me and receiver = p_id) or (sender = p_id and receiver = me));
  insert into public.friend_trades (sender, receiver, link) values (me, p_id, p_link);
  return 'envoye';
end $$;

create or replace function public.answer_trade(p_trade uuid, p_yes boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  update public.friend_trades t set status = case when t.sender = me then 'old' when p_yes then 'yes' else 'no' end
    where t.id = p_trade and t.status = 'new' and (t.receiver = me or (t.sender = me and not p_yes)) and public.are_linked(t.sender, t.receiver);
  return found;
end $$;

-- Qui peut appeler quoi
revoke all on function public.group_clean(), public.in_group(uuid, uuid), public.are_blocked(uuid, uuid), public.group_boss(uuid), public.are_linked(uuid, uuid),
  public.group_ask(uuid, uuid, uuid[]), public.part_of(jsonb, text) from public, anon, authenticated;
revoke all on function public.my_groups(), public.new_group(text, uuid[]), public.invite_group(uuid, uuid[]), public.answer_group(uuid, boolean),
  public.edit_group(uuid, text, uuid, boolean), public.leave_group(uuid), public.show_group(uuid, boolean), public.group_page(uuid), public.group_find(uuid, text) from public, anon;
grant execute on function public.my_groups(), public.new_group(text, uuid[]), public.invite_group(uuid, uuid[]), public.answer_group(uuid, boolean),
  public.edit_group(uuid, text, uuid, boolean), public.leave_group(uuid), public.show_group(uuid, boolean), public.group_page(uuid), public.group_find(uuid, text) to authenticated;
