# Garimpador Automático — ROBO GE OFERTAS

## Estado confirmado em 27/12/2026

- Edge Function `auto-discover-offers`: publicada no Supabase.
- Workflow de implantação GitHub Actions: execução 52058544509 concluída com sucesso.
- Agendamento `robo-ge-ofertas-garimpo-6h`: ativo, a cada 6 horas, no minuto 15.
- O teste de chamada HTTP e a primeira execução real ainda precisam ser confirmados.
- Nenhuma publicação ou mensagem automática no WhatsApp é realizada por esta função.

## Diagnóstico de execução

A função registra no campo `robot_runs.error_summary` um resumo das buscas tentadas, categorias ausentes/inativas, pesquisas sem resultados, produtos novos, duplicados, ignorados e erros. O status só será `completed` quando pelo menos uma busca tiver sido tentada e nem todas as buscas tentadas tiverem falhado. Uma execução com falha total fica como `failed`.

## O que a função faz

Pesquisa ofertas Shopee em palavras-chave de 13 grupos de categorias, valida título, links e preço, evita duplicatas pelo identificador do produto e grava novos itens como `draft`. O gatilho de aprovação por categoria pode aprovar automaticamente categorias configuradas como automáticas; Sex Shop continua manual. A fila de publicação deve permanecer pausada para revisão e compartilhamento manual.

## Validação no Supabase

No SQL Editor do projeto `dskuazxuqttwwrzaehbo`, confira o agendamento:

```sql
select jobid, jobname, schedule, active
from cron.job
where jobname = 'robo-ge-ofertas-garimpo-6h';
```

Confira execuções do cron:

```sql
select jobid, status, start_time, end_time, return_message
from cron.job_run_details
where jobid = (select jobid from cron.job where jobname = 'robo-ge-ofertas-garimpo-6h')
order by start_time desc
limit 10;
```

Confira execuções registradas pela função:

```sql
select id, status, started_at, finished_at, items_processed, error_summary
from public.robot_runs
where robot_key = 'garimpador_vip'
order by started_at desc
limit 10;
```

Confira produtos recentes:

```sql
select id, title, status, current_price, source_platform, created_at
from public.products
where source_platform = 'shopee'
order by created_at desc
limit 20;
```

O arquivo `sql/013_diagnostico_garimpador.sql` também verifica, sem mostrar valores secretos:
- se os dois nomes de segredos necessários ao agendamento existem no Vault;
- se cada categoria pesquisada pela função está cadastrada e ativa;
- o resumo das execuções do Garimpador nos últimos 14 dias.

## Se a função retornar 401 ou 500

- 401: o cabeçalho `x-robo-secret` enviado pelo Vault não corresponde ao segredo `AUTO_DISCOVERY_SECRET` disponível na Edge Function, ou esse segredo não está disponível no runtime.
- 500 com credenciais necessárias: verificar a presença de `SHOPEE_APP_ID` e `SHOPEE_APP_SECRET` nos segredos da Edge Function, além das variáveis padrão do Supabase.
- Erros da API Shopee: verificar os logs da Edge Function; não substituir credenciais por valores fictícios.

Não é necessário cadastrar novamente segredos que já estejam corretos. Não registrar valores de segredos em arquivos, SQL, prints ou mensagens.

## Segurança e operação

O workflow de deploy publica as três Edge Functions, mas não altera segredos do projeto: o token de implantação não possui a permissão `edge_functions_secrets_write`. O segredo de autenticação é gerenciado separadamente no Supabase. Não desabilitar a autenticação por segredo da função.

O Garimpador apenas prepara ofertas. Não enviar mensagens, não publicar automaticamente e não ativar campanhas.
