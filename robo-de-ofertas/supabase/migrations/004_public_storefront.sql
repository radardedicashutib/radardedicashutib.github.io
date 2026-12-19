-- ROBO DE OFERTAS
-- Migration 004: read-only public catalog for the storefront.
-- Apply only to the NEW/staging Supabase project after migrations 001-003
-- have been reviewed and the schema has been verified.
--
-- The view uses invoker permissions: anonymous users receive SELECT only
-- on the display columns and RLS exposes only published products/active
-- categories. Operational tables remain private.

drop policy if exists "public reads published products" on public.products;
create policy "public reads published products"
on public.products for select
to anon
using (status = 'published');

drop policy if exists "public reads active categories" on public.offer_categories;
create policy "public reads active categories"
on public.offer_categories for select
to anon
using (active = true);

grant select (
  id, category_id, title, description, image_url, affiliate_url,
  current_price, previous_price, source_platform, status, updated_at
) on public.products to anon;

grant select (id, slug, name, active) on public.offer_categories to anon;

create or replace view public.storefront_offers
with (security_barrier = true, security_invoker = true)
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
  'Read-only public catalog. Invoker permissions and RLS restrict results to published offers and active categories.';
