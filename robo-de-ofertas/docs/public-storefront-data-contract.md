# Vitrine pública — contrato de dados

A página inicial do ROBO DE OFERTAS deve consumir somente a view `public.storefront_offers`.

## Campos públicos
- `id`: identificador do produto.
- `title`, `description`: nome e descrição para a vitrine.
- `image_url`: imagem pública do produto.
- `affiliate_url`: destino do botão de compra, quando houver link autorizado.
- `current_price`, `previous_price`: preços registrados na última validação.
- `source_platform`: origem (Shopee, Mercado Livre ou outra).
- `category_slug`, `category_name`: categoria.
- `updated_at`: última atualização do registro.

## Regras
- Somente produtos com `status = 'published'` aparecem.
- Categorias inativas não aparecem.
- A vitrine tem leitura pública; não recebe permissão de escrita.
- A view usa `security_invoker = true`; as permissões e políticas RLS das tabelas base continuam valendo.
- O papel `anon` recebe leitura apenas das colunas necessárias e políticas limitadas a produtos publicados e categorias ativas.
- As tabelas operacionais continuam restritas a administradores pela RLS.
- Não mostrar desconto, comissão ou selo de “mais vendido” sem dado comprovável.
- Se não houver ofertas publicadas, mostrar estado vazio em vez de inventar produtos.

## Ativação
A migration `004_public_storefront.sql` é um rascunho. Revisar e aplicar apenas no novo projeto Supabase de desenvolvimento, após conferir migrations anteriores e testar o retorno da view com usuário anônimo. Não aplicar no banco legado.
