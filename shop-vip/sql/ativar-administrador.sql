-- ROBO GE OFERTAS — ativação do primeiro administrador
-- Execute manualmente no SQL Editor do projeto Supabase correto.
-- Este script NÃO cria tabelas, NÃO altera produtos e NÃO ativa integrações.
-- Confirme que a conta abaixo é a conta administrativa autorizada.

insert into public.robo_admins (user_id, display_name)
select u.id, 'Administrador ROBO GE OFERTAS'
from auth.users u
where lower(u.email) = lower('geesportesrusticorustico@gmail.com')
on conflict (user_id) do update
set display_name = excluded.display_name;

-- Diagnóstico: deve retornar exatamente 1 linha para confirmar o cadastro.
select a.user_id, u.email, a.display_name, a.created_at
from public.robo_admins a
join auth.users u on u.id = a.user_id
where lower(u.email) = lower('geesportesrusticorustico@gmail.com');

-- Verifique também se a função/política administrativa existe.
-- Se o SELECT acima retornar 0 linhas, pare e confira se o usuário já existe
-- em Authentication > Users. Não crie uma conta nova por este script.
