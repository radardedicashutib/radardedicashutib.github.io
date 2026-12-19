# Configuração do acesso administrativo

## Arquivos
- `login.html`: formulário de entrada por e-mail e senha.
- `painel.html`: valida sessão e associação em `public.robo_admins` antes de exibir o painel.
- `supabase-config.js`: recebe somente a URL do projeto e a chave publicável.
- `supabase-config.example.js`: modelo de configuração sem credenciais.

## Configurar no novo projeto
1. Criar um projeto Supabase separado do sistema legado.
2. Revisar e aplicar as migrations em ambiente de teste, na ordem documentada.
3. Em Authentication, criar o usuário administrador com e-mail e senha.
4. Inserir o UUID desse usuário em `public.robo_admins` pelo SQL Editor confiável.
5. Copiar a Project URL e a chave publicável para `supabase-config.js`.
6. Testar login com administrador e com usuário comum; somente o administrador deve acessar o painel.
7. Testar logout, sessão expirada e acesso direto a `painel.html`.

## Segurança
- A chave publicável pode estar no navegador; nunca usar `service_role`.
- Não habilitar cadastro público de administradores.
- Não aplicar migrations no Supabase legado.
- O painel não deve ser considerado liberado até concluir os testes acima.
- A proteção de página no navegador é complementar: tabelas e Edge Functions devem manter RLS e validação no servidor.
