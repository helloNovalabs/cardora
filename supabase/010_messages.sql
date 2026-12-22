-- Cardora : messages et appels entre amis (22/12/2026). À lancer après 007, 008 et 009. Peut être relancé sans risque.
-- La table est fermée à tout le monde : on ne passe que par les fonctions ci-dessous, qui vérifient qui demande.
-- On n'écrit et on n'appelle que ses amis, ou les membres d'un de ses groupes. Un message s'efface tout seul au bout d'un an.

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender uuid not null references auth.users on delete cascade,
  receiver uuid references auth.users on delete cascade,     -- à un ami…
  group_id uuid references public.groups on delete cascade,  -- … ou à un groupe
  kind text not null default 'text' check (kind in ('text', 'card', 'set', 'call')),
  body text not null default '' check (length(body) <= 1000),
  data jsonb check (length(data::text) <= 3000),             -- la carte ou la sortie envoyée
  created_at timestamptz not null default now(),
  check ((receiver is null) <> (group_id is null))
);
create index if not exists messages_pair on public.messages (least(sender, receiver), greatest(sender, receiver), id desc) where receiver is not null;
create index if not exists messages_group on public.messages (group_id, id desc) where group_id is not null;
create index if not exists messages_old on public.messages (created_at);
create index if not exists messages_day on public.messages (sender, created_at desc);

-- Jusqu'où j'ai lu chaque discussion (room : l'ami ou le groupe)
create table if not exists public.message_seen (
  user_id uuid not null references auth.users on delete cascade,
  room uuid not null,
  upto bigint not null default 0,
  primary key (user_id, room)
);
create table if not exists public.message_likes (
  message bigint not null references public.messages on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  face text not null check (face in ('coeur', 'feu', 'rire', 'wow', 'pouce')),
  primary key (message, user_id)
);
-- Messages signalés : à regarder dans Supabase (copie du texte, au cas où il serait effacé)
create table if not exists public.message_reports (
  message bigint not null,
  by_user uuid not null references auth.users on delete cascade,
  sender uuid references auth.users on delete cascade,
  body text,
  created_at timestamptz not null default now(),
  primary key (message, by_user)
);
-- Les sonneries, seulement pour empêcher d'appeler quelqu'un sans arrêt (effacées au bout d'un jour)
create table if not exists public.call_log (
  sender uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists call_log_s on public.call_log (sender, created_at desc);

alter table public.messages enable row level security;
alter table public.message_seen enable row level security;
alter table public.message_likes enable row level security;
alter table public.message_reports enable row level security;
alter table public.call_log enable row level security;
revoke all on public.messages, public.message_seen, public.message_likes, public.message_reports, public.call_log from anon, authenticated;

-- Outil interne : prévenir une personne tout de suite, sur son canal privé. Si le temps réel est en panne, le message est quand même gardé.
create or replace function public.ping_user(p_to uuid, p_event text, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(p_data, p_event, 'moi:' || p_to::text, true);
exception when others then null;
end $$;

-- Outil interne : ai-je le droit d'écrire ici ? (un ami, ou un groupe dont je suis membre)
create or replace function public.can_chat(me uuid, p_room uuid, p_group boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_group then public.in_group(p_room, me) else public.are_friends(me, p_room) and not public.are_blocked(me, p_room) end;
$$;

-- Outil interne : un message, prêt à afficher
create or replace function public.message_json(m public.messages, me uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'who', m.sender, 'mine', m.sender = me, 'kind', m.kind, 'body', m.body, 'data', m.data, 'at', m.created_at,
    'likes', coalesce((select jsonb_agg(jsonb_build_object('f', l.face, 'mine', l.user_id = me)) from public.message_likes l where l.message = m.id), '[]'::jsonb));
$$;

-- Mes discussions : le dernier message de chacune et combien j'en ai à lire
create or replace function public.my_chats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  return coalesce((
    with rooms as (
      select case when f.a = me then f.b else f.a end as room, false as g from public.friends f where f.status = 'ok' and me in (f.a, f.b)
      union all
      select m.group_id, true from public.group_members m where m.user_id = me and m.status = 'ok'
    ), last as (
      select r.room, r.g, l.m,
        (select count(*) from (select 1 from public.messages x
          where x.id > coalesce((select s.upto from public.message_seen s where s.user_id = me and s.room = r.room), 0) and x.sender <> me
            and (case when r.g then x.group_id = r.room and not public.are_blocked(me, x.sender) else x.receiver = me and x.sender = r.room end) limit 99) c) as n
      from rooms r cross join lateral (
        select x as m from public.messages x
        where case when r.g then x.group_id = r.room and not public.are_blocked(me, x.sender)
          else least(x.sender, x.receiver) = least(me, r.room) and greatest(x.sender, x.receiver) = greatest(me, r.room) end
        order by x.id desc limit 1) l
      where r.g or not public.are_blocked(me, r.room)
    )
    select jsonb_agg(jsonb_build_object('room', room, 'group', g, 'new', n, 'last', public.message_json(m, me)) order by (m).id desc) from last), '[]'::jsonb);
end $$;

-- Une discussion : 40 messages, les plus récents (p_before : ceux d'avant). Tout ce qui est montré est marqué comme lu.
create or replace function public.chat_page(p_room uuid, p_group boolean default false, p_before bigint default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r jsonb; top bigint;
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not public.can_chat(me, p_room, p_group) then return null; end if;
  select coalesce(jsonb_agg(public.message_json(x, me) order by x.id), '[]'::jsonb), max(x.id) into r, top from (
    select m.* from public.messages m
    where (p_before is null or m.id < p_before)
      and case when p_group then m.group_id = p_room and not public.are_blocked(me, m.sender)
        else least(m.sender, m.receiver) = least(me, p_room) and greatest(m.sender, m.receiver) = greatest(me, p_room) end
    order by m.id desc limit 40) x;
  if p_before is null and top is not null then
    insert into public.message_seen as s (user_id, room, upto) values (me, p_room, top)
      on conflict (user_id, room) do update set upto = greatest(s.upto, excluded.upto);
  end if;
  return jsonb_build_object('list', r, 'seen', case when p_group then null else (select s.upto from public.message_seen s where s.user_id = p_room and s.room = me) end);
end $$;

-- Écrire. Réponses : le message, ou « trop » (30 par minute, 600 par jour), « vide », « ferme » (plus amis, plus dans le groupe).
create or replace function public.send_message(p_room uuid, p_group boolean, p_body text, p_kind text default 'text', p_data jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); m public.messages; b text := trim(coalesce(p_body, '')); u uuid;
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not public.can_chat(me, p_room, p_group) then return to_jsonb('ferme'::text); end if;
  if p_kind not in ('text', 'card', 'set', 'call') or length(b) > 1000 or (p_kind = 'text' and b = '') or (p_kind in ('card', 'set') and jsonb_typeof(p_data) is distinct from 'object')
    or length(coalesce(p_data::text, '')) > 3000 then return to_jsonb('vide'::text); end if;
  if (select count(*) from public.messages x where x.sender = me and x.created_at > now() - interval '1 minute') >= 30
    or (select count(*) from public.messages x where x.sender = me and x.created_at > now() - interval '1 day') >= 600 then return to_jsonb('trop'::text); end if;
  delete from public.messages x where x.created_at < now() - interval '1 year';
  insert into public.messages (sender, receiver, group_id, kind, body, data)
    values (me, case when p_group then null else p_room end, case when p_group then p_room end, p_kind, b, case when p_kind = 'text' then null else p_data end) returning * into m;
  insert into public.message_seen as s (user_id, room, upto) values (me, p_room, m.id) on conflict (user_id, room) do update set upto = greatest(s.upto, excluded.upto);
  -- Le canal ne porte que « il y a du nouveau ici », jamais le texte
  if p_group then
    for u in select g.user_id from public.group_members g where g.group_id = p_room and g.status = 'ok' and g.user_id <> me and not public.are_blocked(me, g.user_id) loop
      perform public.ping_user(u, 'message', jsonb_build_object('room', p_room));
    end loop;
  else perform public.ping_user(p_room, 'message', jsonb_build_object('room', me)); end if;
  return public.message_json(m, me);
end $$;

-- Réagir à un message (null : retirer), effacer le mien, signaler celui d'un autre
create or replace function public.like_message(p_id bigint, p_face text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); m public.messages;
begin
  if me is null then raise exception 'pas connecté'; end if;
  select * into m from public.messages x where x.id = p_id;
  if not found or not public.can_chat(me, coalesce(m.group_id, case when m.sender = me then m.receiver else m.sender end), m.group_id is not null)
    or (m.group_id is null and me not in (m.sender, m.receiver)) then return false; end if;
  if p_face is null then delete from public.message_likes l where l.message = p_id and l.user_id = me;
  elsif p_face not in ('coeur', 'feu', 'rire', 'wow', 'pouce') then return false;
  else insert into public.message_likes (message, user_id, face) values (p_id, me, p_face) on conflict (message, user_id) do update set face = excluded.face; end if;
  if m.sender <> me then perform public.ping_user(m.sender, 'message', jsonb_build_object('room', coalesce(m.group_id, me)));
  elsif m.receiver is not null then perform public.ping_user(m.receiver, 'message', jsonb_build_object('room', me)); end if;
  return true;
end $$;

create or replace function public.delete_message(p_id bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); m public.messages;
begin
  if me is null then raise exception 'pas connecté'; end if;
  delete from public.messages x where x.id = p_id and x.sender = me returning * into m;
  if not found then return false; end if;
  if m.receiver is not null then perform public.ping_user(m.receiver, 'message', jsonb_build_object('room', me)); end if;
  return true;
end $$;

create or replace function public.report_message(p_id bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); m public.messages;
begin
  if me is null then raise exception 'pas connecté'; end if;
  select * into m from public.messages x where x.id = p_id and x.sender <> me and (x.receiver = me or (x.group_id is not null and public.in_group(x.group_id, me)));
  if not found then return false; end if;
  insert into public.message_reports (message, by_user, sender, body) values (p_id, me, m.sender, m.body) on conflict do nothing;
  return true;
end $$;

-- Appels : la base ne fait que porter la sonnerie et les réponses d'un ami à l'autre. Le son et l'image passent d'un appareil à l'autre.
-- Réponses : ok, ferme (plus amis), trop (20 appels par heure).
create or replace function public.call_signal(p_to uuid, p_data jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); t text := p_data ->> 't';
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not public.can_chat(me, p_to, false) then return 'ferme'; end if;
  if t is null or t not in ('ring', 'yes', 'no', 'bye') or length(p_data::text) > 24000 then return 'vide'; end if;
  if t = 'ring' then
    delete from public.call_log c where c.created_at < now() - interval '1 day';
    if (select count(*) from public.call_log c where c.sender = me and c.created_at > now() - interval '1 hour') >= 20 then return 'trop'; end if;
    insert into public.call_log (sender) values (me);
  end if;
  -- L'appelant est toujours celui que la base connaît, jamais celui que le message prétend être
  perform public.ping_user(p_to, 'call', p_data || jsonb_build_object('from', me));
  return 'ok';
end $$;

-- Un ami retiré : les messages entre vous partent aussi
create or replace function public.friend_gone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'ok' then
    delete from public.messages m where (m.sender = old.a and m.receiver = old.b) or (m.sender = old.b and m.receiver = old.a);
    delete from public.message_seen s where (s.user_id = old.a and s.room = old.b) or (s.user_id = old.b and s.room = old.a);
  end if;
  return null;
end $$;
drop trigger if exists friend_gone on public.friends;
create trigger friend_gone after delete on public.friends for each row execute function public.friend_gone();

-- Chacun n'écoute que son propre canal, et personne ne peut y parler directement
drop policy if exists "cardora : mon canal" on realtime.messages;
create policy "cardora : mon canal" on realtime.messages for select to authenticated
  using (realtime.topic() = 'moi:' || (select auth.uid())::text and extension = 'broadcast');

-- Qui peut appeler quoi
revoke all on function public.ping_user(uuid, text, jsonb), public.can_chat(uuid, uuid, boolean), public.message_json(public.messages, uuid), public.friend_gone() from public, anon, authenticated;
revoke all on function public.my_chats(), public.chat_page(uuid, boolean, bigint), public.send_message(uuid, boolean, text, text, jsonb), public.like_message(bigint, text),
  public.delete_message(bigint), public.report_message(bigint), public.call_signal(uuid, jsonb) from public, anon;
grant execute on function public.my_chats(), public.chat_page(uuid, boolean, bigint), public.send_message(uuid, boolean, text, text, jsonb), public.like_message(bigint, text),
  public.delete_message(bigint), public.report_message(bigint), public.call_signal(uuid, jsonb) to authenticated;
