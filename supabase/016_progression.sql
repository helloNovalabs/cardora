-- Cardora : la progression des amis et des groupes (01/01/2027). À lancer après 015_pannes.sql.
-- Peut être relancé sans risque : rien n'est effacé, aucune table n'est touchée.

-- Les cartes d'un ami : comme avant, avec en plus la version de chaque exemplaire (Normale, Holo, Reverse…), sa langue et le nombre.
-- Jamais l'état des cartes, ce qui a été payé, vendu ou prévu. `versions` dit à l'appli que cette information est là.
create or replace function public.friend_cards(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare d jsonb;
begin
  if auth.uid() is null then raise exception 'pas connecté'; end if;
  if not public.are_linked(auth.uid(), p_id) then return null; end if;
  if not exists (select 1 from public.people p where p.user_id = p_id and p.show_cards) then return null; end if;
  select c.data into d from public.collections c where c.user_id = p_id;
  return jsonb_build_object(
    'versions', true,
    'cards', coalesce((select jsonb_agg(jsonb_build_object('card', o.v -> 'card', 'qty', o.v -> 'qty', 'price', o.v -> 'price', 'by', o.v #> '{grade,by}', 'g', o.v #> '{grade,g}',
        'copies', (select jsonb_agg(jsonb_build_object('v', k.c -> 'v', 'lang', k.c -> 'lang', 'qty', k.c -> 'qty'))
          from jsonb_array_elements(case when jsonb_typeof(o.v -> 'copies') = 'array' then o.v -> 'copies' else '[]'::jsonb end) k(c))))
      from (select e.value as v from jsonb_each(public.part_of(d, 'owned')) e limit 5000) o), '[]'::jsonb),
    'wish', coalesce((select jsonb_agg(jsonb_build_object('card', o.v -> 'card', 'price', o.v -> 'price'))
      from (select e.value as v from jsonb_each(public.part_of(d, 'wish')) e limit 1000) o), '[]'::jsonb)
  );
end $$;

-- Dans un groupe : combien de cartes différentes chaque membre a dans chaque extension. Rien que des nombres, aucune carte.
-- Ceux qui gardent leurs cartes en privé n'y sont pas.
create or replace function public.group_sets(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'pas connecté'; end if;
  if not public.in_group(p_group, me) then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('who', x.who, 'game', x.game, 'set', x.set_id, 'name', x.name, 'n', x.n)) from (
    select m.user_id as who, o.v #>> '{card,game}' as game, o.v #>> '{card,setId}' as set_id, max(o.v #>> '{card,setName}') as name, count(*) as n
      from public.group_members m
        join public.people p on p.user_id = m.user_id and p.show_cards
        join public.collections c on c.user_id = m.user_id
        cross join lateral jsonb_each(public.part_of(c.data, 'owned')) o(key, v)
      where m.group_id = p_group and m.status = 'ok' and m.user_id <> me and not public.are_blocked(me, m.user_id)
        and o.v #>> '{card,game}' is not null and o.v #>> '{card,setId}' is not null
      group by 1, 2, 3 order by n desc limit 6000) x), '[]'::jsonb);
end $$;

-- Seulement pour une personne connectée
revoke all on function public.friend_cards(uuid), public.group_sets(uuid) from public, anon;
grant execute on function public.friend_cards(uuid), public.group_sets(uuid) to authenticated;
