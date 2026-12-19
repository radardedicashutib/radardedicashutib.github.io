-- ROBO DE OFERTAS
-- Migration 001: foundation schema
-- Review and apply only after the Supabase project is verified and backed up.
-- No credentials belong in this repository. Keep service-role keys server-side.

create extension if not exists pgcrypto;

create table if not exists public.robo_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.offer_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  publication_mode text not null default 'auto'
    check (publication_mode in ('auto','manual')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.whatsapp_groups (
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

create table if not exists public.products (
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

create unique index if not exists products_fingerprint_unique
  on public.products(content_fingerprint) where content_fingerprint is not null;
create index if not exists products_category_status_idx
  on public.products(category_id, status, created_at desc);

create table if not exists public.affiliate_accounts (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('shopee','mercado_livre','amazon','other')),
  account_label text not null,
  connection_status text not null default 'not_connected'
    check (connection_status in ('not_connected','pending','connected','expired','error')),
  external_account_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  channel text not null check (channel in ('instagram','facebook','tiktok','pinterest','google','whatsapp','other')),
  source_code text not null unique,
  destination_url text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  display_name text,
  contact_hash text,
  source_campaign_id uuid references public.campaigns(id) on delete set null,
  consent_status text not null default 'unknown'
    check (consent_status in ('unknown','opted_in','opted_out')),
  consent_recorded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists members_campaign_idx on public.members(source_campaign_id);

create table if not exists public.approvals (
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

create table if not exists public.publication_jobs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  group_id uuid references public.whatsapp_groups(id) on delete set null,
  approval_id uuid references public.approvals(id) on delete set null,
  status text not null default 'queued'
    check (status in ('queued','running','sent','failed','cancelled','paused')),
  scheduled_at timestamptz,
  sent_at timestamptz,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  last_error text,
  created_at timestamptz not null default now()
);
create index if not exists publication_jobs_queue_idx
  on public.publication_jobs(status, scheduled_at);

create table if not exists public.robot_runs (
  id uuid primary key default gen_random_uuid(),
  robot_key text not null check (robot_key in ('captador_vip','garimpador_vip','robo_ofertas_vip')),
  status text not null default 'queued'
    check (status in ('queued','running','completed','failed','paused','cancelled')),
  started_at timestamptz,
  finished_at timestamptz,
  items_processed integer not null default 0 check (items_processed >= 0),
  error_summary text,
  created_at timestamptz not null default now()
);

create table if not exists public.integration_limits (
  id uuid primary key default gen_random_uuid(),
  integration_key text not null unique,
  requests_per_window integer not null check (requests_per_window > 0),
  window_seconds integer not null check (window_seconds > 0),
  enabled boolean not null default false,
  paused_until timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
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
create index if not exists activity_logs_created_idx on public.activity_logs(created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists whatsapp_groups_updated_at on public.whatsapp_groups;
create trigger whatsapp_groups_updated_at before update on public.whatsapp_groups
for each row execute function public.set_updated_at();

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists affiliate_accounts_updated_at on public.affiliate_accounts;
create trigger affiliate_accounts_updated_at before update on public.affiliate_accounts
for each row execute function public.set_updated_at();

drop trigger if exists integration_limits_updated_at on public.integration_limits;
create trigger integration_limits_updated_at before update on public.integration_limits
for each row execute function public.set_updated_at();

-- Enable RLS and deliberately add no client-facing policies yet.
-- Until reviewed authentication/authorization policies exist, browser clients
-- cannot read or mutate these tables. Backend workers must use server-side
-- credentials stored only in the hosting provider's secret manager.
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

insert into public.offer_categories (slug, name, publication_mode)
values
 ('moda','Moda VIP','auto'),
 ('casa','Casa VIP','auto'),
 ('ferramentas','Ferramentas VIP','auto'),
 ('eletronicos','Eletrônicos VIP','auto'),
 ('pet','Pet VIP','auto'),
 ('sex-shop','Sex Shop VIP','manual')
on conflict (slug) do update
set name = excluded.name,
    publication_mode = excluded.publication_mode;
