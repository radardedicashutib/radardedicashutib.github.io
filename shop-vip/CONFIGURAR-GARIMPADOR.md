# Ativar o Garimpador Automático — ROBO GE OFERTAS

A Edge Function `auto-discover-offers` já está publicada no projeto Supabase `dskuazxuqttwwrzaehbo`. O agendamento e a busca real ainda dependem de credenciais que não estão configuradas.

## 1. Cadastrar os segredos no GitHub

Abra **Settings → Secrets and variables → Actions → New repository secret**:

https://github.com/radardedicashutib/radardedicashutib.github.io/settings/secrets/actions/new

Cadastre estes três nomes exatamente:

- `SHOPEE_APP_ID` — App ID fornecido para sua integração oficial da Shopee Affiliate Open API.
- `SHOPEE_APP_SECRET` — App Secret correspondente, fornecido pela Shopee.
- `AUTO_DISCOVERY_SECRET` — crie uma senha aleatória forte e exclusiva para autenticar a chamada do robô. Não reutilize senha de conta.

**Nunca coloque valores desses segredos em arquivos do repositório, mensagens, prints ou conversas.** O formulário de secret do GitHub oculta os valores após salvar.

Depois de cadastrar esse secret, execute novamente o workflow **Deploy product import Edge Function** em:

https://github.com/radardedicashutib/radardedicashutib.github.io/actions/workflows/deploy-product-import.yml

A etapa “Configure Garimpador secrets when available” deverá informar que os segredos foram configurados. Se os dados da Shopee ainda não foram fornecidos/aprovados para a conta, não invente App ID ou App Secret.

## 2. Cadastrar os dois segredos no Supabase Vault

Abra o projeto correto:

https://supabase.com/dashboard/project/dskuazxuqttwwrzaehbo

Em **Project Settings → Vault** (ou Vault no menu do projeto), crie:

- Nome: `robo_auto_discovery_url`
  Valor: `https://dskuazxuqttwwrzaehbo.supabase.co/functions/v1/auto-discover-offers`
- Nome: `robo_auto_discovery_secret`
  Valor: o mesmo valor escolhido para o secret GitHub `AUTO_DISCOVERY_SECRET`.

Não compartilhe o valor do secret. Se não conseguir copiar com segurança entre os dois painéis, crie um novo valor e atualize os dois lugares.

## 3. Ativar o agendamento

No SQL Editor do mesmo projeto, abra e execute o arquivo:

`shop-vip/sql/011_agendar_garimpo_automatico.sql`

Link direto:
https://github.com/radardedicashutib/radardedicashutib.github.io/blob/main/shop-vip/sql/011_agendar_garimpo_automatico.sql

O SQL agenda uma chamada a cada seis horas. Ele não envia mensagens e não publica automaticamente no WhatsApp.

## 4. Validar antes de considerar ativo

Após as configurações:

1. Confira se o workflow terminou com sucesso e se a etapa dos segredos não mostrou aviso de credenciais ausentes.
2. Confira no Supabase **Edge Functions → auto-discover-offers → Logs** se a execução autenticada foi recebida.
3. No SQL Editor, confira se existe o job `robo-ge-ofertas-garimpo-6h` e se está ativo:
   `select jobid, jobname, schedule, active from cron.job where jobname = 'robo-ge-ofertas-garimpo-6h';`
4. Confira `robot_runs` e os produtos criados. O trigger de aprovação por categoria deve manter Sex Shop em aprovação manual e os jobs de publicação pausados.

Até esses testes passarem, o Garimpador deve ser considerado **publicado, mas não ativado**.
