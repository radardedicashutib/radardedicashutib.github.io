# Central de Grupos WhatsApp — Governança

## Cadastro do grupo
Guardar apenas metadados necessários:
- nome interno e categoria;
- identificador fornecido pelo provedor autorizado;
- status de conexão e status operacional;
- limite de frequência configurado;
- data de autorização e responsável;
- política de conteúdo e janela de envio.

Não armazenar convites públicos, tokens ou credenciais no frontend. Não presumir que um grupo pode ser automatizado apenas por possuir um link de convite.

## Categorias oficiais
- Moda VIP
- Casa VIP
- Ferramentas VIP
- Eletrônicos VIP
- Pet VIP
- Sex Shop VIP

Cada grupo tem uma categoria principal. A oferta deve ter categoria confirmada antes do roteamento. Categoria sugerida pelo modelo não é suficiente para envio.

## Política de publicação
Moda, Casa, Ferramentas, Eletrônicos e Pet poderão ter automação habilitada depois de integração autorizada, validação, testes e liberação administrativa.
Sex Shop VIP sempre exige aprovação manual específica antes de cada campanha.

## Roteamento
1. Verificar grupo ativo e autorizado.
2. Confirmar correspondência da categoria.
3. Confirmar que o produto e o link afiliado estão válidos.
4. Aplicar limite de frequência e janela permitida.
5. Verificar duplicidade por produto/campanha/grupo.
6. Confirmar consentimento e regras do canal.
7. Encaminhar para aprovação quando exigida.
8. Enfileirar com chave idempotente e trilha de auditoria.

## Pausa e incidentes
Pausar grupo ou fila quando houver rate limit, falha de autorização, bloqueio, reclamação relevante ou divergência de destino. Alertar administrador. Retomar apenas após revisão; nunca contornar mecanismos da plataforma.

## Situação
Tela e governança documentadas. Não existe grupo real conectado e não há envio ativo.
