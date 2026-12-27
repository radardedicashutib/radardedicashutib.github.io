-- ROBO GE OFERTAS — diagnóstico seguro do Garimpador
-- Somente leitura. Não exibe segredos, não altera ofertas e não envia WhatsApp.

-- 1) Agendamento e próximo horário
select jobid, jobname, schedule, active
from cron.job
where jobname = 'robo-ge-ofertas-garimpo-6h';

-- 2) Últimas execuções do cron
select jobid, status, start_time, end_time, return_message
from cron.job_run_details
where jobid in (
  select jobid from cron.job where jobname = 'robo-ge-ofertas-garimpo-6h'
)
order by start_time desc
limit 10;

-- 3) Últimas execuções registradas pela Edge Function
select id, status, started_at, finished_at, items_processed, error_summary
from public.robot_runs
where robot_key = 'garimpador_vip'
order by created_at desc
limit 10;

-- 4) Produtos Shopee recentes (sem expor dados de autenticação)
select id, title, status, current_price, commission_estimated, created_at
from public.products
where source_platform = 'shopee'
order by created_at desc
limit 20;

-- 5) Publicações: confirmar que continuam pausadas
select status, count(*) as quantidade
from public.publication_jobs
group by status
order by status;

-- 6) Categorias e modo de aprovação
select slug, name, publication_mode, active
from public.offer_categories
order by name;

-- 7) Respostas HTTP recentes do pg_net, quando disponíveis
select id, status_code, error_msg, created
from net._http_response
order by created desc
limit 10;
