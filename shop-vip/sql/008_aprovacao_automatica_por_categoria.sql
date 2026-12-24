-- ROBO GE OFERTAS — aprovação automática segura por categoria
-- Execute no SQL Editor do Supabase do projeto dskuazxuqttwwrzaehbo.
-- Categorias com publication_mode='auto' são aprovadas após validação.
-- A categoria ofertas-sex-shop permanece manual, mesmo se sua configuração mudar.
-- Todas as tarefas de distribuição são criadas como paused. Nenhum envio é feito.

begin;

create or replace function public.robo_auto_approve_product()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category_slug text;
  v_publication_mode text;
  v_approval_id uuid;
begin
  if new.status not in ('draft', 'review') then
    return new;
  end if;

  select c.slug, c.publication_mode
    into v_category_slug, v_publication_mode
  from public.offer_categories c
  where c.id = new.category_id
    and c.active = true;

  if not found
     or v_category_slug = 'ofertas-sex-shop'
     or v_publication_mode <> 'auto' then
    return new;
  end if;

  if pg_catalog.length(pg_catalog.btrim(coalesce(new.title, ''))) < 4
     or new.source_platform is null
     or new.source_url is null
     or new.source_url !~ '^https://[^[:space:]]+$'
     or new.affiliate_url is null
     or new.affiliate_url !~ '^https://[^[:space:]]+$'
     or new.current_price is null
     or new.current_price <= 0
     or (new.previous_price is not null and new.previous_price <= new.current_price) then
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.id::text, 0)
  );

  select a.id into v_approval_id
  from public.approvals a
  where a.product_id = new.id
    and a.decision = 'approved'
  order by a.reviewed_at desc nulls last, a.created_at desc
  limit 1;

  if v_approval_id is null then
    insert into public.approvals (
      product_id, category_id, requested_by, decision,
      reviewer_user_id, reviewer_note, reviewed_at
    ) values (
      new.id, new.category_id, 'system', 'approved',
      null, 'Aprovação automática: categoria configurada para validação automática e dados obrigatórios válidos.',
      pg_catalog.now()
    )
    returning id into v_approval_id;
  end if;

  update public.products
  set status = 'approved'
  where id = new.id
    and status in ('draft', 'review');

  insert into public.publication_jobs (
    product_id, group_id, approval_id, status
  )
  select new.id, g.id, v_approval_id, 'paused'
  from public.whatsapp_groups g
  where g.active = true
    and g.category_id = new.category_id
    and not exists (
      select 1
      from public.publication_jobs j
      where j.product_id = new.id
        and j.group_id = g.id
        and j.status in ('paused', 'queued', 'running', 'sent')
    );

  insert into public.activity_logs (
    actor_type, event_key, entity_type, entity_id, details
  ) values (
    'robot', 'product.auto_approved', 'product', new.id::text,
    pg_catalog.jsonb_build_object(
      'category_slug', v_category_slug,
      'approval_id', v_approval_id,
      'publication_jobs_status', 'paused',
      'whatsapp_sent', false
    )
  );

  return new;
end;
$$;

drop trigger if exists robo_products_auto_approve on public.products;

create trigger robo_products_auto_approve
after insert or update of
  title, category_id, source_platform, source_url, affiliate_url,
  current_price, previous_price, status
on public.products
for each row
execute function public.robo_auto_approve_product();

revoke all on function public.robo_auto_approve_product() from public;

commit;

select slug, name, publication_mode, active
from public.offer_categories
order by name;
