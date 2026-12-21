-- ROBO GE OFERTAS — instalação inicial no projeto GE SHOP VIP
-- Execute no SQL Editor do projeto Supabase correto.
-- A tabela antiga public.products é RENOMEADA para public.products_legacy_shopee_vip.
-- Seus 537 registros ficam preservados, sem serem usados pelo novo painel.
-- Não ativa WhatsApp, afiliados, robôs nem publicações.

begin;

do $$
begin
  if to_regclass('public.products') is null then
    raise exception 'A tabela public.products não foi encontrada. Instalação interrompida.';
  end if;
  if to_regclass('public.products_legacy_shopee_vip') is not null then
    raise exception 'A tabela de arquivo public.products_legacy_shopee_vip já existe. Nada foi alterado.';
  end if;
end $$;

alter table public.products rename to products_legacy_shopee_vip;

create extension if not exists pgcrypto;

create table public.robo_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table public.offer_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  publication_mode text not null default 'manual'
    check (publication_mode in ('auto','manual')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.whatsapp_groups (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.offer_categories(id) on delete set null,
  name text not null,
  external_group_ref text,
  connection_status text not null default 'disconnected'
    check (connection_status in ('disconnected','pending','connected','paused','error')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.offer_categories(id) on delete set null,
  title text not null,
  description text,
  image_url text,
  source_url text,
  affiliate_url text,
  source_platform text check (source_platform in ('shopee','mercado_livre','amazon','other')),
  current_price numeric(12,2) check (current_price is null or current_price >= 0),
  previous_price numeric(12,2) check (previous_price is null or previous_price >= 0),
  commission_estimated numeric(12,2) check (commission_estimated is null or commission_estimated >= 0),
  commission_confirmed numeric(12,2) check (commission_confirmed is null or commission_confirmed >= 0),
  status text not null default 'draft'
    check (status in ('draft','review','approved','published','rejected','archived')),
  content_fingerprint text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index robo_products_fingerprint_unique
  on public.products(content_fingerprint) where content_fingerprint is not null;
create index robo_products_category_status_idx
  on public.products(category_id, status, created_at desc);

create table public.affiliate_accounts (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('shopee','mercado_livre','amazon','other')),
  account_label text not null,
  connection_status text not null default 'not_connected'
    check (connection_status in ('not_connected','pending','connected','expired','error')),
  external_account_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  channel text not null check (channel in ('instagram','facebook','tiktok','pinterest','google','whatsapp','other')),
  source_code text not null unique,
  destination_url text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  display_name text,
  contact_hash text,
  source_campaign_id uuid references public.campaigns(id) on delete set null,
  consent_status text not null default 'unknown'
    check (consent_status in ('unknown','opted_in','opted_out')),
  consent_recorded_at timestamptz,
  created_at timestamptz not null default now()
);
create index robo_members_campaign_idx on public.members(source_campaign_id);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade,
  category_id uuid references public.offer_categories(id) on delete set null,
  requested_by text not null default 'system',
  decision text not null default 'pending'
    check (decision in ('pending','approved','rejected')),
  reviewer_user_id uuid references auth.users(id) on delete set null,
  reviewer_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.publication_jobs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  group_id uuid references public.whatsapp_groups(id) on delete set null,
  approval_id uuid references public.approvals(id) on delete set null,
  status text not null default 'paused'
    check (status in ('queued','running','sent','failed','cancelled','paused')),
  scheduled_at timestamptz,
  sent_at timestamptz,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  last_error text,
  created_at timestamptz not null default now()
);
create index robo_publication_jobs_queue_idx
  on public.publication_jobs(status, scheduled_at);

create table public.robot_runs (
  id uuid primary key default gen_random_uuid(),
  robot_key text not null check (robot_key in ('captador_vip','garimpador_vip','robo_ofertas_vip')),
  status text not null default 'paused'
    check (status in ('queued','running','completed','failed','paused','cancelled')),
  started_at timestamptz,
  finished_at timestamptz,
  items_processed integer not null default 0 check (items_processed >= 0),
  error_summary text,
  created_at timestamptz not null default now()
);

create table public.integration_limits (
  id uuid primary key default gen_random_uuid(),
  integration_key text not null unique,
  requests_per_window integer not null check (requests_per_window > 0),
  window_seconds integer not null check (window_seconds > 0),
  enabled boolean not null default false,
  paused_until timestamptz,
  updated_at timestamptz not null default now()
);

create table public.activity_logs (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_type text not null default 'system'
    check (actor_type in ('system','admin','robot','integration')),
  event_key text not null,
  entity_type text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index robo_activity_logs_created_idx on public.activity_logs(created_at desc);

create or replace function public.robo_set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger robo_whatsapp_groups_updated_at before update on public.whatsapp_groups
for each row execute function public.robo_set_updated_at();
create trigger robo_products_updated_at before update on public.products
for each row execute function public.robo_set_updated_at();
create trigger robo_affiliate_accounts_updated_at before update on public.affiliate_accounts
for each row execute function public.robo_set_updated_at();
create trigger robo_integration_limits_updated_at before update on public.integration_limits
for each row execute function public.robo_set_updated_at();

alter table public.robo_admins enable row level security;
alter table public.offer_categories enable row level security;
alter table public.whatsapp_groups enable row level security;
alter table public.products enable row level security;
alter table public.affiliate_accounts enable row level security;
alter table public.campaigns enable row level security;
alter table public.members enable row level security;
alter table public.approvals enable row level security;
alter table public.publication_jobs enable row level security;
alter table public.robot_runs enable row level security;
alter table public.integration_limits enable row level security;
alter table public.activity_logs enable row level security;

create or replace function public.is_robo_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.robo_admins a where a.user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_robo_admin() from public;
grant execute on function public.is_robo_admin() to authenticated;

create policy "robo admin reads own membership"
on public.robo_admins for select to authenticated
using (user_id = (select auth.uid()));

do $$
declare tbl text;
begin
  foreach tbl in array array[
    'offer_categories','whatsapp_groups','products','affiliate_accounts',
    'campaigns','members','approvals','publication_jobs','robot_runs',
    'integration_limits','activity_logs'
  ] loop
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select public.is_robo_admin())) with check ((select public.is_robo_admin()))',
      'robo admin full access', tbl
    );
  end loop;
end $$;

revoke all on table
  public.robo_admins, public.offer_categories, public.whatsapp_groups,
  public.products, public.affiliate_accounts, public.campaigns, public.members,
  public.approvals, public.publication_jobs, public.robot_runs,
  public.integration_limits, public.activity_logs
from anon, authenticated;

grant select on public.robo_admins to authenticated;
grant select, insert, update, delete on
  public.offer_categories, public.whatsapp_groups, public.products,
  public.affiliate_accounts, public.campaigns, public.members, public.approvals,
  public.publication_jobs, public.robot_runs, public.integration_limits,
  public.activity_logs
to authenticated;
grant usage, select on sequence public.activity_logs_id_seq to authenticated;

insert into public.offer_categories (slug, name, publication_mode) values
 ('ofertas-sex-shop','Ofertas Sex Shop','manual'),
 ('moda-masculina','Moda Masculina','manual'),
 ('moda-feminina','Moda Feminina','manual'),
 ('casa','Casa','manual'),
 ('eletronicos','Eletrônicos','manual'),
 ('infantil','Infantil','manual'),
 ('aparelhos-celulares','Aparelhos Celulares','manual'),
 ('caixas-de-som','Caixas de Som','manual'),
 ('sandalias-e-tenis','Sandálias e Tênis','manual'),
 ('relogios','Relógios','manual'),
 ('pet','Pet','manual'),
 ('tudo-para-seu-carro','Tudo para seu Carro','manual')
on conflict (slug) do nothing;

insert into public.robo_admins (user_id, display_name)
select u.id, 'Administrador ROBO GE OFERTAS'
from auth.users u
where lower(u.email) = lower('geesportesrusticorustico@gmail.com')
on conflict (user_id) do update set display_name = excluded.display_name;

commit;

-- Verificação final: confira se a conta administrativa apareceu.
select u.email, a.display_name
from public.robo_admins a
join auth.users u on u.id = a.user_id
where lower(u.email) = lower('geesportesrusticorustico@gmail.com');

-- Conferência da nova estrutura e arquivo antigo.
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in (
    'products','products_legacy_shopee_vip','robo_admins',
    'offer_categories','whatsapp_groups','approvals','publication_jobs'
  )
order by table_name;
