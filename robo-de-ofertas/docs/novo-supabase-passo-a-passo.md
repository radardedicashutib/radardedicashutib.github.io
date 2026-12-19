# Preparar o novo Supabase — ROBO DE OFERTAS

Este roteiro cria um ambiente separado para desenvolvimento. **Não use o projeto antigo do SHOP VIP e não execute estas migrations nele.**

## 1. Criar o projeto
1. Entre no painel oficial do Supabase e crie um projeto novo com nome como `robo-de-ofertas-dev`.
2. Guarde a senha do banco em um gerenciador de senhas; ela não é necessária no navegador.
3. Confirme que você tem acesso de proprietário/administrador ao projeto.
4. Antes de qualquer teste, confirme que o projeto está vazio ou que os dados existentes podem ser descartados.

## 2. Revisar e aplicar as migrations
Abra **SQL Editor** no projeto novo. Leia cada arquivo do repositório e execute nesta ordem, um por vez:
1. `supabase/migrations/001_foundation.sql`
2. `supabase/migrations/002_admin_rls_policies.sql`
3. `supabase/migrations/003_product_ingestion.sql`
4. `supabase/migrations/004_public_storefront.sql`

Após cada execução, confira se o Supabase informou sucesso. Se houver erro, pare e corrija antes de seguir; não execute trechos aleatórios nem repita migrations parcialmente sem avaliar o estado do schema.

## 3. Criar o primeiro administrador
1. Em **Authentication → Users**, crie o usuário administrador com o e-mail que será usado no login.
2. Copie o UUID desse usuário.
3. No SQL Editor, insira somente esse UUID na tabela de administradores:

```sql
insert into public.robo_admins (user_id, display_name)
values ('UUID_DO_USUARIO_AUTH', 'Administrador principal');
```

Substitua o texto de exemplo pelo UUID real. Não crie política pública para inserir administradores e não habilite auto-cadastro administrativo.

## 4. Configurar o app
No painel do Supabase, abra **Project Settings → API** (ou a área equivalente de API Keys) e copie:
- Project URL;
- chave publicável (publishable/anon, conforme a interface do projeto).

Cole esses dois valores somente em `robo-de-ofertas/supabase-config.js`, nos campos `url` e `anonKey`. A chave publicável pode ser usada no navegador porque o acesso deve ser limitado por RLS.

**Nunca** cole no JavaScript, GitHub ou conversa:
- `service_role` ou secret key;
- senha do banco;
- token privado;
- chave de acesso de integração.

## 5. Testes obrigatórios antes de liberar
- Login com o administrador cadastrado.
- Login com usuário autenticado que não esteja em `robo_admins`: deve ser negado.
- Abrir `painel.html` diretamente sem sessão: não pode revelar o painel.
- Fazer logout e testar sessão expirada.
- Consultar `storefront_offers` sem login: deve retornar somente ofertas publicadas e categorias ativas.
- Confirmar que visitante anônimo não consegue inserir, alterar ou excluir produtos.
- Confirmar que tabelas operacionais não ficam públicas.
- Não publicar ofertas reais nem ligar integrações até concluir os testes.

## 6. Limites atuais
As migrations são rascunhos de desenvolvimento, não foram executadas nem validadas em um projeto real. O app ainda precisa de testes de ponta a ponta e de revisão de segurança das políticas. O cadastro e a Central de Produtos ainda não estão conectados ao banco. Este roteiro não configura Shopee, Mercado Livre, WhatsApp ou redes sociais.

## Referências no projeto
- `docs/admin-login-setup.md`
- `docs/security-release-checklist.md`
- `docs/public-storefront-data-contract.md`
- `supabase/migrations/`
