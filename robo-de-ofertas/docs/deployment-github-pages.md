# Publicação segura no GitHub Pages

## Endereço esperado
Depois que a alteração for revisada, integrada à branch `main` e o workflow concluir com sucesso, a vitrine ficará em:

`https://radardedicashutib.github.io/robo-de-ofertas/`

Esse endereço é esperado, não uma confirmação de publicação.

## Preservação do site atual
O workflow `.github/workflows/deploy-pages.yml` envia o repositório completo para o Pages. Assim, a página principal e os diretórios já existentes (`ge-vagas/`, `ge-ads/` e `shop-vip/`) permanecem no artefato publicado. O novo app fica dentro de `robo-de-ofertas/`.

## Como liberar a publicação
1. Revisar e integrar o PR para `main), preservando os arquivos da raiz.
2. Em GitHub → Settings → Pages, confirmar que a origem de publicação é GitHub Actions.
3. Em Actions, abrir o workflow **Publish GitHub Pages** e aguardar os jobs Build e Deploy.
4. Abrir o endereço esperado acima e testar navegação, vitrine e instalação no celular.

## Limite atual
A publicação do site estática não configura o Supabase. Até preencher `supabase-config.js` com a URL e a chave publicável de um NOVO projeto Supabase, a vitrine não carrega ofertas e o login administrativo não funciona. Nunca colocar a chave `service_role`, senha ou token privado no Git.

## Critério de aceite
- A página raiz existente continua funcionando.
- A vitrine abre em `/robo-de-ofertas/`.
- A página de login abre, mas só libera o painel após configurar Supabase Auth e a tabela `robo_admins`.
- Nenhuma migration é aplicada ao banco legado.
