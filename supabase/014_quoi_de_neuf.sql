-- Cardora : la page Amis qui vit (27/12/2026). À lancer après 013_formules.sql. Peut être relancé sans risque : rien n'est effacé, aucune table n'est touchée.

-- En une seule lecture, chez tous mes amis qui montrent leurs cartes :
--   news : ce qu'ils ont ajouté depuis 30 jours (30 cartes au plus par ami) ; get : ce que je cherche et qu'ils ont ; give : ce qu'ils cherchent et que j'ai.
-- Jamais ce qui a été payé, vendu ou prévu : seulement la carte, le nombre, le prix du marché, la note et le jour d'ajout.
create or replace function public.friends_feed() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); mine jsonb; now_ms numeric := extract(epoch from now()) * 1000;
begin
  if me is null then raise exception 'pas connecté'; end if;
  select c.data into mine from public.collections c where c.user_id = me;
  return (
    with pals as materialized (
      select p.user_id as id, public.part_of(c.data, 'owned') as owned, public.part_of(c.data, 'wish') as wish
        from public.friends f
          join public.people p on p.user_id = case when f.a = me then f.b else f.a end and p.show_cards
          join public.collections c on c.user_id = p.user_id
        where f.status = 'ok' and (f.a = me or f.b = me) and not public.are_blocked(me, p.user_id)
        limit 100)
    select jsonb_build_object(
      'news', coalesce((select jsonb_agg(x.j order by x.at desc) from (
        select n.at, jsonb_build_object('who', a.id, 'at', n.at, 'card', n.v -> 'card', 'qty', n.v -> 'qty', 'price', n.v -> 'price', 'by', n.v #> '{grade,by}', 'g', n.v #> '{grade,g}') as j
          from pals a cross join lateral (
            select o.v, o.at from (
              select e.value as v, case when jsonb_typeof(e.value -> 'addedAt') = 'number' then (e.value ->> 'addedAt')::numeric end as at from jsonb_each(a.owned) e) o
            where o.at between now_ms - 2592000000 and now_ms + 3600000
            order by o.at desc limit 30) n
          order by n.at desc limit 300) x), '[]'::jsonb),
      'get', coalesce((select jsonb_agg(x.j) from (
        select jsonb_build_object('who', a.id, 'card', o.v -> 'card', 'qty', o.v -> 'qty', 'price', o.v -> 'price', 'by', o.v #> '{grade,by}', 'g', o.v #> '{grade,g}') as j
          from jsonb_object_keys(public.part_of(mine, 'wish')) k(key) cross join pals a cross join lateral (select a.owned -> k.key as v) o where o.v is not null limit 200) x), '[]'::jsonb),
      'give', coalesce((select jsonb_agg(x.j) from (
        select jsonb_build_object('who', a.id, 'card', o.v -> 'card', 'price', o.v -> 'price') as j
          from pals a cross join lateral jsonb_each(a.wish) o(key, v) where public.part_of(mine, 'owned') ? o.key limit 200) x), '[]'::jsonb)));
end $$;

-- Seulement pour une personne connectée
revoke all on function public.friends_feed() from public, anon;
grant execute on function public.friends_feed() to authenticated;
