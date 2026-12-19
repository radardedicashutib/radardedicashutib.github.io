-- ROBO DE OFERTAS
-- Migration 003: product ingestion metadata.
-- Apply only in the NEW/staging project after 001 and 002.
-- Core product fields already defined by 001 are intentionally not repeated.

alter table public.products
  add column if not exists source_item_id text,
  add column if not exists canonical_url text,
  add column if not exists seller_name text,
  add column if not exists currency text,
  add column if not exists observed_price numeric(14,2),
  add column if not exists commission_currency text,
  add column if not exists category_suggested text,
  add column if not exists quality_score smallint,
  add column if not exists quality_reasons jsonb not null default '[]'::jsonb,
  add column if not exists ingestion_status text not null default 'received',
  add column if not exists captured_at timestamptz,
  add column if not exists validated_at timestamptz,
  add column if not exists duplicate_of uuid;

-- Make the migration safe to re-run in a disposable staging database.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'products_quality_score_range'
      and conrelid = 'public.products'::regclass
  ) then
    alter table public.products
      add constraint products_quality_score_range
      check (quality_score is null or quality_score between 0 and 100);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'products_ingestion_status_allowed'
      and conrelid = 'public.products'::regclass
  ) then
    alter table public.products
      add constraint products_ingestion_status_allowed
      check (ingestion_status in (
        'received','normalized','review_required','validated',
        'approved','queued','published','duplicate_candidate',
        'rejected','unavailable','blocked','failed'
      ));
  end if;
end $$;

create index if not exists products_source_identity_idx
  on public.products (source_platform, source_item_id)
  where source_platform is not null and source_item_id is not null;

create index if not exists products_canonical_url_idx
  on public.products (canonical_url)
  where canonical_url is not null;

create index if not exists products_ingestion_status_idx
  on public.products (ingestion_status, captured_at desc);

-- Do not add a unique constraint until existing data has been audited
-- and platform-specific identity rules have been confirmed.
-- Do not store raw credentials or full sensitive provider payloads here.
