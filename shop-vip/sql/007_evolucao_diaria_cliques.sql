-- ROBO GE OFERTAS — evolução diária dos cliques nos convites.
create or replace function public.robo_group_invite_daily_stats()
returns table(click_day date, click_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (gic.clicked_at at time zone 'America/Sao_Paulo')::date as click_day,
    count(*) as click_count
  from public.group_invite_clicks gic
  where (select public.is_robo_admin())
    and gic.clicked_at >= now() - interval '7 days'
  group by (gic.clicked_at at time zone 'America/Sao_Paulo')::date
  order by click_day;
$$;
revoke all on function public.robo_group_invite_daily_stats() from public;
grant execute on function public.robo_group_invite_daily_stats() to authenticated;
