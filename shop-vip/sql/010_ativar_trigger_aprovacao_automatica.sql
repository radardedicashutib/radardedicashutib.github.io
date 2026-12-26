-- ROBO GE OFERTAS — ativar o gatilho de aprovação automática
-- Execute no SQL Editor do projeto Supabase dskuazxuqttwwrzaehbo.
-- A função public.robo_auto_approve_product() deve ter sido criada pelo SQL 009.
-- Este script não altera ofertas existentes e não envia mensagens.

begin;

do $$
begin
  if to_regprocedure('public.robo_auto_approve_product()') is null then
    raise exception 'A função robo_auto_approve_product() não existe. Execute primeiro o SQL 009.';
  end if;
end
$$;

drop trigger if exists robo_products_auto_approve on public.products;

create trigger robo_products_auto_approve
after insert or update of
  title,
  category_id,
  source_platform,
  source_url,
  affiliate_url,
  current_price,
  previous_price,
  status
on public.products
for each row
execute function public.robo_auto_approve_product();

commit;

-- Confirma que o gatilho está instalado e habilitado.
select
  t.tgname as trigger_name,
  t.tgenabled as trigger_enabled,
  pg_get_triggerdef(t.oid) as trigger_definition
from pg_trigger t
where t.tgrelid = 'public.products'::regclass
  and t.tgname = 'robo_products_auto_approve'
  and not t.tgisinternal;
