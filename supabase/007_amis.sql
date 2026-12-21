-- Cardora : photo de profil, amis et échanges entre amis (21/12/2026)
-- Les tables sont fermées à tout le monde : on ne passe que par les fonctions ci-dessous, qui vérifient qui demande.
-- Tout part avec le compte (on delete cascade), photo comprise.

create table if not exists public.people (
  user_id uuid primary key references auth.users on delete cascade,
  pseudo text check (pseudo ~ '^[A-Za-z0-9À-ÖØ-öø-ÿ_.-]{3,20}$'),
  photo text check (length(photo) <= 60000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
  show_cards boolean not null default true,          -- mes amis voient mes cartes et mes envies
  code uuid not null default gen_random_uuid() unique, -- pour le lien d'invitation
  updated_at timestamptz not null default now()
);
create unique index if not exists people_pseudo on public.people (lower(pseudo));

-- status : ask = demandé, ok = amis, no = refusé, gone = refusé puis retiré par celui qui demandait
create table if not exists public.friends (
  a uuid not null references auth.users on delete cascade, -- celui qui demande
  b uuid not null references auth.users on delete cascade,
  status text not null default 'ask' check (status in ('ask', 'ok', 'no', 'gone')),
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
create unique index if not exists friends_pair on public.friends (least(a, b), greatest(a, b));
create index if not exists friends_b on public.friends (b);

create table if not exists public.blocks (
  user_id uuid not null references auth.users on delete cascade,
  other uuid not null references auth.users on delete cascade,
  reported boolean not null default false,            -- signalé : à regarder dans Supabase
  created_at timestamptz not null default now(),
  primary key (user_id, other)
);

-- status : new = proposé, yes = accepté, no = refusé, old = remplacé par un autre
create table if not exists public.friend_trades (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references auth.users on delete cascade,
  receiver uuid not null references auth.users on delete cascade,
  link text not null check (link ~ '^#e=[A-Za-z0-9_-]+$' and length(link) <= 12000),
  status text not null default 'new' check (status in ('new', 'yes', 'no', 'old')),
  created_at timestamptz not null default now()
);
create index if not exists friend_trades_r on public.friend_trades (receiver, created_at desc);
create index if not exists friend_trades_s on public.friend_trades (sender, created_at desc);

alter table public.people enable row level security;
alter table public.friends enable row level security;
alter table public.blocks enable row level security;
alter table public.friend_trades enable row level security;
revoke all on public.people, public.friends, public.blocks, public.friend_trades from anon, authenticated;

-- Outil interne : ces deux personnes sont-elles amies ?
create or replace function public.are_friends(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friends f where f.status = 'ok' and ((f.a = x and f.b = y) or (f.a = y and f.b = x)));
$$;

-- Tout ce qu'il faut pour la page Amis : moi, mes amis, les demandes et les échanges.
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
    -- Un refus n'est pas annoncé : la demande reste « en attente » pour celui qui l'a faite
    'sent', coalesce((select jsonb_agg(jsonb_build_object('id', p.user_id, 'pseudo', p.pseudo) order by f.created_at desc)
      from public.friends f join public.people p on p.user_id = f.b where f.a = me and f.status in ('ask', 'no')), '[]'::jsonb),
    'trades', coalesce((select jsonb_agg(x.t order by x.at desc) from (
      select t.created_at as at, jsonb_build_object('id', t.id, 'mine', t.sender = me, 'who', case when t.sender = me then t.receiver else t.sender end,
        'link', t.link, 'status', t.status, 'at', t.created_at) as t
      from public.friend_trades t
      where (t.sender = me or t.receiver = me) and t.status <> 'old' and public.are_friends(t.sender, t.receiver)
      order by t.created_at desc limit 30) x), '[]'::jsonb)
  );
end $$;

-- Mon pseudo, ma photo, ce que mes amis voient. Une valeur absente (null) ne change rien ; photo vide ('') = la retirer.
create or replace function public.save_person(p_pseudo text default null, p_photo text default null, p_show boolean default null) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  if p_pseudo is not null then
    if p_pseudo !~ '^[A-Za-z0-9À-ÖØ-öø-ÿ_.-]{3,20}$' then return 'pseudo'; end if;
    if lower(p_pseudo) in ('cardora', 'admin', 'support', 'moderation', 'modération') then return 'pris'; end if;
    if exists (select 1 from public.people p where lower(p.pseudo) = lower(p_pseudo) and p.user_id <> me) then return 'pris'; end if;
  end if;
  if p_photo <> '' and (length(p_photo) > 60000 or p_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$') then return 'photo'; end if;
  insert into public.people as p (user_id, pseudo, photo, show_cards) values (me, p_pseudo, nullif(p_photo, ''), coalesce(p_show, true))
  on conflict (user_id) do update set
    pseudo = coalesce(p_pseudo, p.pseudo),
    photo = case when p_photo is null then p.photo else nullif(p_photo, '') end,
    show_cards = coalesce(p_show, p.show_cards),
    updated_at = now();
  return 'ok';
exception when unique_violation then return 'pris';
end $$;

-- Demander quelqu'un en ami, par son pseudo exact ou par le code de son lien.
-- Réponses : envoye, amis, deja, moi, introuvable, pseudo (choisis d'abord le tien), trop.
create or replace function public.ask_friend(p_pseudo text default null, p_code uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_other uuid; f public.friends;
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not exists (select 1 from public.people p where p.user_id = me and p.pseudo is not null) then return 'pseudo'; end if;
  select p.user_id into v_other from public.people p
    where p.pseudo is not null and (case when p_code is not null then p.code = p_code else lower(p.pseudo) = lower(trim(p_pseudo)) end);
  if v_other is null then return 'introuvable'; end if;
  if v_other = me then return 'moi'; end if;
  if exists (select 1 from public.blocks k where (k.user_id = me and k.other = v_other) or (k.user_id = v_other and k.other = me)) then return 'introuvable'; end if;
  select * into f from public.friends x where (x.a = me and x.b = v_other) or (x.a = v_other and x.b = me);
  if found then
    if f.status = 'ok' then return 'deja'; end if;
    if f.b = me then update public.friends set status = 'ok' where a = v_other and b = me; return 'amis'; end if;
    if f.status = 'gone' then update public.friends set status = 'no' where a = me and b = v_other; end if;
    return 'envoye';
  end if;
  if (select count(*) from public.friends x where x.a = me and x.created_at > now() - interval '1 day') >= 30
    or (select count(*) from public.friends x where x.a = me or x.b = me) >= 500 then return 'trop'; end if;
  insert into public.friends (a, b) values (me, v_other) on conflict do nothing;
  return 'envoye';
end $$;

-- Répondre à une demande reçue
create or replace function public.answer_friend(p_id uuid, p_yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'pas connecté'; end if;
  update public.friends set status = case when p_yes then 'ok' else 'no' end where a = p_id and b = auth.uid() and status = 'ask';
end $$;

-- Retirer un ami ou annuler sa demande ; p_block : ne plus jamais la voir ; p_report : le signaler en plus.
create or replace function public.remove_friend(p_id uuid, p_block boolean default false, p_report boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  -- On ne bloque ou signale que quelqu'un avec qui on a un lien
  if (p_block or p_report) and exists (select 1 from public.friends f where (f.a = me and f.b = p_id) or (f.a = p_id and f.b = me)) then
    insert into public.blocks (user_id, other, reported) values (me, p_id, p_report)
      on conflict (user_id, other) do update set reported = public.blocks.reported or excluded.reported;
  end if;
  update public.friends set status = 'gone' where a = me and b = p_id and status = 'no';
  delete from public.friends f where f.status in ('ask', 'ok') and ((f.a = me and f.b = p_id) or (f.a = p_id and f.b = me));
  delete from public.friend_trades t where (t.sender = me and t.receiver = p_id) or (t.sender = p_id and t.receiver = me);
end $$;

-- Les cartes et les envies d'un ami (seulement s'il le veut bien). Jamais ce qu'il a payé, ni ses ventes, ni son budget.
create or replace function public.friend_cards(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare d jsonb;
begin
  if auth.uid() is null then raise exception 'pas connecté'; end if;
  if not public.are_friends(auth.uid(), p_id) then return null; end if;
  if not exists (select 1 from public.people p where p.user_id = p_id and p.show_cards) then return null; end if;
  select c.data into d from public.collections c where c.user_id = p_id;
  return jsonb_build_object(
    'cards', coalesce((select jsonb_agg(jsonb_build_object('card', o.v -> 'card', 'qty', o.v -> 'qty', 'price', o.v -> 'price', 'by', o.v #> '{grade,by}', 'g', o.v #> '{grade,g}'))
      from (select e.value as v from jsonb_each(case when jsonb_typeof(d -> 'owned') = 'object' then d -> 'owned' else '{}'::jsonb end) e limit 5000) o), '[]'::jsonb),
    'wish', coalesce((select jsonb_agg(jsonb_build_object('card', o.v -> 'card', 'price', o.v -> 'price'))
      from (select e.value as v from jsonb_each(case when jsonb_typeof(d -> 'wish') = 'object' then d -> 'wish' else '{}'::jsonb end) e limit 1000) o), '[]'::jsonb)
  );
end $$;

-- Proposer un échange à un ami (il remplace celui qui était en attente entre vous deux)
create or replace function public.send_trade(p_id uuid, p_link text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not public.are_friends(me, p_id) then return 'introuvable'; end if;
  if p_link is null or p_link !~ '^#e=[A-Za-z0-9_-]+$' or length(p_link) > 12000 then return 'lien'; end if;
  if (select count(*) from public.friend_trades t where t.sender = me and t.created_at > now() - interval '1 day') >= 40 then return 'trop'; end if;
  update public.friend_trades set status = 'old' where status = 'new' and ((sender = me and receiver = p_id) or (sender = p_id and receiver = me));
  insert into public.friend_trades (sender, receiver, link) values (me, p_id, p_link);
  return 'envoye';
end $$;

-- Celui qui reçoit accepte ou refuse ; celui qui a proposé peut retirer sa proposition (p_yes = false).
create or replace function public.answer_trade(p_trade uuid, p_yes boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  update public.friend_trades t set status = case when t.sender = me then 'old' when p_yes then 'yes' else 'no' end
    where t.id = p_trade and t.status = 'new' and (t.receiver = me or (t.sender = me and not p_yes)) and public.are_friends(t.sender, t.receiver);
  return found;
end $$;

revoke all on function public.are_friends(uuid, uuid) from public, anon, authenticated;
revoke all on function public.my_friends(), public.save_person(text, text, boolean), public.ask_friend(text, uuid), public.answer_friend(uuid, boolean),
  public.remove_friend(uuid, boolean, boolean), public.friend_cards(uuid), public.send_trade(uuid, text), public.answer_trade(uuid, boolean) from public, anon;
grant execute on function public.my_friends(), public.save_person(text, text, boolean), public.ask_friend(text, uuid), public.answer_friend(uuid, boolean),
  public.remove_friend(uuid, boolean, boolean), public.friend_cards(uuid), public.send_trade(uuid, text), public.answer_trade(uuid, boolean) to authenticated;
