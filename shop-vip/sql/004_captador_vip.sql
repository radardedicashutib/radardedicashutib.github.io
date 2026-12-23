-- Captador VIP: campos mínimos para registrar interesse e consentimento.
-- Migração aditiva: não apaga nem sobrescreve cadastros existentes.
begin;
alter table public.members
  add column if not exists category_id uuid references public.offer_categories(id) on delete set null,
  add column if not exists consent_purpose text,
  add column if not exists consent_version text,
  add column if not exists consent_source text,
  add column if not exists opted_out_at timestamptz;
create index if not exists robo_members_category_consent_idx
  on public.members(category_id, consent_status, created_at desc);
commit;
