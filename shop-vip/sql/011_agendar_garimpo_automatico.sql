-- ROBO GE OFERTAS — agendamento recorrente do garimpo
-- Implantar antes a Edge Function auto-discover-offers.
-- Criar no Supabase Vault os segredos:
-- robo_auto_discovery_url = https://dskuazxuqttwwrzaehbo.supabase.co/functions/v1/auto-discover-offers
-- robo_auto_discovery_secret = mesmo valor configurado como AUTO_DISCOVERY_SECRET
-- Habilitar pg_cron e pg_net no projeto Supabase.
-- Busca e prepara ofertas; não envia mensagens nem publica no WhatsApp.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.unschedule(jobid)
from cron.job
where jobname = 'robo-ge-ofertas-garimpo-6h';

select cron.schedule(
  'robo-ge-ofertas-garimpo-6h',
  '15 */6 * * *',
  $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'robo_auto_discovery_url' limit 1),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-robo-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'robo_auto_discovery_secret' limit 1)
    ),
    body := jsonb_build_object('source', 'supabase_cron')
  );
  $job$
);

select jobid, jobname, schedule, active
from cron.job
where jobname = 'robo-ge-ofertas-garimpo-6h';
