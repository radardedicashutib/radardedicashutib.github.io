# Central de Afiliados — Contrato de integração

## Objetivo
Padronizar Shopee Afiliados e Mercado Livre Afiliados sem presumir que APIs, permissões ou credenciais estejam disponíveis. Cada integração deve ser habilitada somente após confirmar a documentação e autorização atuais do programa.

## Adaptadores
Cada plataforma implementa um adaptador isolado:
- `authorize()`: inicia ou valida autorização oficial.
- `refreshAuthorization()`: renova tokens quando o fluxo oficial permitir.
- `convertLink(originalUrl)`: solicita link afiliado por endpoint/método permitido.
- `validateDestination(affiliateUrl)`: verifica HTTPS, domínio esperado e destino final sem seguir redirecionamentos para domínios não permitidos.
- `getCommissionReport(range)`: importa somente dados fornecidos oficialmente, quando o parceiro disponibilizar esse recurso.

Não implementar scraping, extração de cookies, automação de sessão, endpoints privados ou bypass de limites.

## Modelo lógico
### affiliate_connections
- id, platform, account_label, status, authorized_scopes
- token_secret_reference (referência ao secret do servidor; nunca o token)
- authorized_at, expires_at, last_sync_at, last_error_code

### affiliate_links
- id, product_id, connection_id, platform
- original_url, affiliate_url, destination_url
- conversion_status, validation_status
- created_at, validated_at, last_checked_at

### affiliate_commissions
- id, affiliate_link_id, external_order_reference
- amount, currency, commission_status
- source_reported_at, confirmed_at
- evidence_reference

Comissões estimadas e confirmadas devem permanecer em campos/estados separados. Não somar estimativas como receita realizada.

## Estados
Conexão: pending_authorization → active → expiring / paused / revoked / error.
Conversão: received → validating → converting → converted → destination_checked.
Falhas: invalid_url, unsupported_platform, permission_denied, rate_limited, provider_error, destination_mismatch.

## Segurança
- Secrets apenas em ambiente servidor/secret manager.
- Nunca retornar tokens ao frontend ou incluí-los em logs.
- Validar usuário admin e permissões por operação.
- CORS por allowlist; HTTPS obrigatório.
- Aplicar limites por conta e plataforma, fila, backoff e circuit breaker.
- Pausar após respostas de limite ou sinais de bloqueio; não tentar contornar.
- Registrar auditoria sem payloads sensíveis.
- Permitir revogação e desconexão segura.

## Critérios de aceite
- Sem credencial/autorização válida, conversão não é executada.
- URL de origem permanece preservada.
- Domínio final incompatível bloqueia o link.
- Rate limit pausa a fila e gera alerta.
- Falha de uma plataforma não interrompe a outra.
- Comissão só é marcada como confirmada com evidência de relatório oficial.
- Reprocessamento idempotente não duplica links ou comissões.

## Situação atual
Contrato de arquitetura e interface versionados. Nenhuma conexão foi autorizada, nenhum token foi cadastrado, nenhuma API foi chamada e nenhuma comissão real foi importada.
