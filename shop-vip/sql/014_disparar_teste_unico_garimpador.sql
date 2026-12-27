-- ROBO GE OFERTAS — disparo manual único do Garimpador
-- Executar no SQL Editor do projeto Supabase.
-- Não revela segredos, não envia WhatsApp e não publica ofertas.
-- Retorna o request_id para consultar a resposta HTTP em net._http_response.

select net.http_post(
  url := (
    select decrypted_secret
    from vault.decrypted_secrets
    where name = 'robo_auto_discovery_url'
    limit 1
  ),
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-robo-secret', (
      select decrypted_secret
      from vault.decrypted_secrets
      where name = 'robo_auto_discovery_secret'
      limit 1
    )
  ),
  body := jsonb_build_object('source', 'manual_validation'),
  timeout_milliseconds := 120000
) as request_id;

-- Depois, consultar a resposta (substitua 123 pelo request_id retornado):
-- select id, status_code, error_msg, content
-- from net._http_response
-- where id = 123;
--
-- E conferir o registro da execução:
-- select id, status, started_at, finished_at, items_processed, error_summary
-- from public.robot_runs
-- where robot_key = 'garimpador_vip'
-- order by created_at desc
-- limit 5;
