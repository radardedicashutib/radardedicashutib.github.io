-- ROBO GE OFERTAS — métricas de cliques nos convites públicos.
-- Registra somente categoria e horário; não coleta telefone, IP ou identidade.
begin;

insert into public.offer_categories (slug, name, publication_mode) values
  ('beleza-e-cuidados','Beleza e Cuidados','auto'),
  ('achadinhos-imperdiveis','Achadinhos Imperdíveis','auto')
on conflict (slug) do nothing;

create table if not exists public.group_invite_clicks (
  id bigint generated always as identity primary key,
  category_id uuid not null references public.offer_categories(id) on delete cascade,
  clicked_at timestamptz not null default now()
);
create index if not exists robo_invite_clicks_category_time_idx
  on public.group_invite_clicks(category_id, clicked_at desc);
alter table public.group_invite_clicks enable row level security;
revoke all on table public.group_invite_clicks from anon, authenticated;

create or replace function public.track_group_invite_click(group_slug text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare target_id uuid;
begin
  if group_slug is null or length(group_slug) > 80 then return false; end if;
  select c.id into target_id
  from public.offer_categories c
  where c.slug = group_slug and c.active = true
  limit 1;
  if target_id is null then return false; end if;
  insert into public.group_invite_clicks(category_id) values (target_id);
  return true;
end;
$$;
revoke all on function public.track_group_invite_click(text) from public;
grant execute on function public.track_group_invite_click(text) to anon, authenticated;

create or replace function public.robo_group_invite_stats()
returns table(category_name text, click_count bigint, last_click timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.name, count(gic.id), max(gic.clicked_at)
  from public.offer_categories c
  left join public.group_invite_clicks gic on gic.category_id = c.id
  where (select public.is_robo_admin())
  group by c.id, c.name
  order by count(gic.id) desc, c.name;
$$;
revoke all on function public.robo_group_invite_stats() from public;
grant execute on function public.robo_group_invite_stats() to authenticated;

commit;
