# ROBO DE OFERTAS — fundação técnica

## Estado atual
- Interface inicial em `/robo-de-ofertas/index.html`.
- Modelo inicial de dados em `/robo-de-ofertas/supabase/migrations/001_foundation.sql`.
- Desenvolvimento isolado na branch `feature/robo-de-ofertas`.
- A plataforma antiga permanece em `/shop-vip/` e não foi alterada.
- A branch `backup/pre-robo-de-ofertas-2026-12-19` preserva o estado anterior do repositório.

## Módulos previstos
1. Captador VIP: origem de campanhas, interessados e consentimento.
2. Garimpador VIP: coleta em fontes autorizadas, normalização, deduplicação e classificação.
3. Robô de Ofertas VIP: validação de links de afiliado, conteúdo e fila de publicação.
4. AI Control Center: status, logs, aprovações, alertas e pausa de emergência.

## Regras de publicação
- Moda, Casa, Ferramentas, Eletrônicos e Pet: publicação automática somente depois das validações.
- Sex Shop: aprovação manual obrigatória.
- Uma falha de API, limite ou bloqueio deve pausar a integração afetada; nunca contornar restrições.
- Comissão estimada e comissão confirmada são métricas distintas.

## Segurança — decisões obrigatórias
- Não colocar chaves privadas, tokens, senhas ou credenciais no Git.
- Chaves privilegiadas ficam apenas no ambiente servidor/secret manager.
- RLS está habilitado no rascunho SQL sem políticas de cliente: o acesso pelo navegador permanece bloqueado até implementar e revisar autenticação e autorização.
- Registrar consentimento, descadastro, ações administrativas e execuções dos robôs.
- Aplicar rate limits, filas, backoff, circuit breaker e logs antes de ligar qualquer automação.

## Integrações ainda não verificadas
A plataforma antiga aponta para um projeto Supabase. Isso não comprova que o projeto está acessível nem que seus dados podem ser reutilizados. Antes de qualquer migração:
1. confirmar o proprietário e acesso administrativo;
2. exportar banco e storage;
3. inventariar Edge Functions, tabelas, políticas RLS e secrets sem expor valores;
4. testar restauração;
5. decidir explicitamente o que migrar.

## Configuração do novo banco
Siga `docs/novo-supabase-passo-a-passo.md` para criar um projeto Supabase separado, revisar as migrations, cadastrar o primeiro administrador e configurar somente a chave publicável. Não use o banco legado.

## Próximos passos
1. Confirmar acesso ao Supabase e obter backup verificável.
2. Revisar o SQL com o schema real e testar em ambiente separado.
3. Implementar autenticação administrativa e políticas RLS com testes.
4. Criar API de backend para produtos, filas e logs.
5. Integrar primeiro uma fonte autorizada em modo somente leitura.
6. Testar limites e falhas antes de liberar publicações.
