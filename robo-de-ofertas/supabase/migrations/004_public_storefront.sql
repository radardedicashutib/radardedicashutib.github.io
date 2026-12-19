-- ROBO DE OFERTAS
-- Migration 004: read-only public catalog for the storefront.
-- Apply only to the NEW/staging Supabase project after migrations 001-003
-- have been reviewed and the schema has been verified.
--
-- The view intentionally exposes only published offers and a limited set
-- of storefront fields. It does not grant public access to the products table.

create or replace view public.storefront_offers
with (security_barrier = true)
as
select
  p.id,
  p.title,
  p.description,
  p.image_url,
  p.affiliate_url,
  p.current_price,
  p.previous_price,
  p.source_platform,
  c.slug as category_slug,
  c.name as category_name,
  p.updated_at
from public.products p
left join public.offer_categories c on c.id = p.category_id
where p.status = 'published'
  and (c.id is null or c.active = true);

revoke all on public.storefront_offers from public;
revoke all on public.storefront_offers from anon, authenticated;
grant select on public.storefront_offers to anon, authenticated;

comment on view public.storefront_offers is
  'Read-only public catalog. Only published offers and approved display fields are exposed.';
