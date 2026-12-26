-- ROBO GE OFERTAS — cadastro público de interessados por categoria
-- Registra somente nome opcional, categoria e consentimento; não coleta telefone/e-mail.
begin;

create or replace function public.register_public_group_interest(
  p_category_slug text,
  p_display_name text default null,
  p_source text default 'pagina_publica'
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_id uuid;
  clean_name text;
begin
  if p_category_slug is null or length(p_category_slug) > 80 then
    return false;
  end if;
  if p_source is null or length(p_source) > 100 then
    return false;
  end if;
  clean_name := nullif(left(trim(coalesce(p_display_name, '')), 80), '');
  select c.id into target_id
  from public.offer_categories c
  where c.slug = p_category_slug and c.active = true
  limit 1;
  if target_id is null then
    return false;
  end if;

  insert into public.members (
    display_name, consent_status, consent_recorded_at,
    category_id, consent_purpose, consent_version, consent_source
  ) values (
    clean_name, 'opted_in', now(), target_id,
    'Receber convite e ofertas no grupo WhatsApp da categoria escolhida',
    'public-group-interest-v1', left(p_source, 100)
  );
  return true;
end;
$$;

revoke all on function public.register_public_group_interest(text, text, text) from public;
grant execute on function public.register_public_group_interest(text, text, text) to anon, authenticated;

commit;
