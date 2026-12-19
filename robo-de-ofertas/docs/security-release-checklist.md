# Checklist de validação — ROBO DE OFERTAS

## Antes de implantar
- [ ] Confirmar projeto Supabase de desenvolvimento separado do ambiente antigo.
- [ ] Fazer backup completo do banco e Storage do projeto antigo.
- [ ] Testar restauração do backup.
- [ ] Aplicar migrations 001 e 002 somente no projeto novo/de teste.
- [ ] Criar o primeiro usuário administrador pelo painel confiável de Auth.
- [ ] Inserir manualmente o UUID desse usuário em `robo_admins` pelo SQL Editor.
- [ ] Configurar secrets da Edge Function no painel Supabase; nunca no Git.
- [ ] Definir `ROBO_ALLOWED_ORIGINS` com a origem exata do painel hospedado.
- [ ] Confirmar que a função exige JWT e que o servidor valida o usuário e a associação de administrador.

## Testes de autorização
- [ ] Sem Authorization: HTTP 401.
- [ ] Token inválido/expirado: HTTP 401.
- [ ] Usuário autenticado sem registro em `robo_admins`: HTTP 403.
- [ ] Administrador autorizado: HTTP 200.
- [ ] Origin não permitida: HTTP 403.
- [ ] Método diferente de GET/OPTIONS: HTTP 405.
- [ ] Secrets ausentes: HTTP 503 sem revelar valores.

## Testes de dados e publicação
- [ ] Usuário comum não lê nem altera tabelas administrativas.
- [ ] Administrador consegue operar somente após autenticação.
- [ ] Sex Shop não entra na fila de envio sem aprovação humana registrada.
- [ ] Membros com consentimento revogado não entram em campanhas.
- [ ] Produto duplicado é identificado por fingerprint.
- [ ] Comissão estimada nunca é somada à confirmada.
- [ ] Limite atingido pausa a integração; não tenta contornar o limite.
- [ ] Falhas transitórias usam retry limitado e backoff.
- [ ] Bloqueio/restrição do provedor abre pausa e alerta, sem retry automático.
- [ ] Logs não armazenam tokens, secrets ou dados pessoais desnecessários.

## Critério de liberação
Nenhuma integração de afiliado, WhatsApp ou publicação automática será habilitada até que todos os testes relevantes passem em ambiente isolado e exista procedimento de rollback.
