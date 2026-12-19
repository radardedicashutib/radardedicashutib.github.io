-- ROBO DE OFERTAS
-- Migration 002: admin-only access policies
-- Apply only in a separate/staging Supabase project after reviewing migration 001.
-- Bootstrap the first administrator manually from the trusted SQL editor:
-- insert into public.robo_admins (user_id, display_name)
-- select id, 'Administrador principal' from auth.users
-- where email = 'EMAIL_ADMIN_CONFIRMADO';
-- Do not expose service_role keys to browser clients.

create or replace function public.is_robo_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.robo_admins a
    where a.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_robo_admin() from public;
grant execute on function public.is_robo_admin() to authenticated;

-- Admins can read their own membership record; no self-promotion is allowed.
drop policy if exists "admin reads own membership" on public.robo_admins;
create policy "admin reads own membership"
on public.robo_admins for select
to authenticated
using (user_id = (select auth.uid()));

-- Every operational table is private to authenticated administrators.
do $$
declare
  tbl text;
  tables text[] := array[
    'offer_categories',
    'whatsapp_groups',
    'products',
    'affiliate_accounts',
    'campaigns',
    'members',
    'approvals',
    'publication_jobs',
    'robot_runs',
    'integration_limits',
    'activity_logs'
  ];
begin
  foreach tbl in array tables loop
    execute format('drop policy if exists %I on public.%I', 'admin full access', tbl);
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select public.is_robo_admin())) with check ((select public.is_robo_admin()))',
      'admin full access', tbl
    );
  end loop;
end $$;

-- Explicitly remove default client privileges before granting narrowly.
revoke all on table
  public.robo_admins,
  public.offer_categories,
  public.whatsapp_groups,
  public.products,
  public.affiliate_accounts,
  public.campaigns,
  public.members,
  public.approvals,
  public.publication_jobs,
  public.robot_runs,
  public.integration_limits,
  public.activity_logs
from anon, authenticated;

grant select on public.robo_admins to authenticated;
grant select, insert, update, delete on
  public.offer_categories,
  public.whatsapp_groups,
  public.products,
  public.affiliate_accounts,
  public.campaigns,
  public.members,
  public.approvals,
  public.publication_jobs,
  public.robot_runs,
  public.integration_limits,
  public.activity_logs
to authenticated;

-- Identity bootstrap is deliberately manual through the trusted SQL editor.
-- Never add a public signup policy that can insert into robo_admins.
