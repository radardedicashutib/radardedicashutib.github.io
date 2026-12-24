-- ROBO GE OFERTAS — consolidar nomes repetidos no painel de cliques.
-- Mantém os registros originais e soma categorias com o mesmo nome (ignorando maiúsculas/minúsculas).
create or replace function public.robo_group_invite_stats()
returns table(category_name text, click_count bigint, last_click timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    min(c.name) as category_name,
    count(gic.id) as click_count,
    max(gic.clicked_at) as last_click
  from public.offer_categories c
  left join public.group_invite_clicks gic on gic.category_id = c.id
  where (select public.is_robo_admin())
  group by lower(trim(c.name))
  order by count(gic.id) desc, min(c.name);
$$;
revoke all on function public.robo_group_invite_stats() from public;
grant execute on function public.robo_group_invite_stats() to authenticated;
