# Garimpador VIP — Pipeline de ofertas

## Objetivo
Receber ofertas de fontes autorizadas, normalizar os dados, evitar duplicidade, classificar oportunidades e encaminhar itens para validação. Esta especificação não habilita captura nem publicação.

## Fontes aceitas
- APIs oficiais de programas de afiliados e marketplaces, conforme credenciais e termos vigentes.
- Feeds de produtos disponibilizados oficialmente pelo parceiro.
- Importação manual de CSV/JSON fornecido pelo administrador.
- Webhooks documentados e autorizados.

Não usar scraping proibido, sessão de usuário, engenharia reversa ou mecanismos para contornar bloqueios, limites e controles das plataformas.

## Contrato normalizado de entrada
Campos mínimos:
- source_platform: identificador da fonte.
- source_item_id: identificador do produto na origem, quando disponível.
- title: título original.
- product_url: URL original.
- currency e price: moeda e preço observados.
- captured_at: data/hora da captura.
Campos opcionais: seller_name, image_url, category_hint, commission_value, commission_currency, availability, raw_payload_reference.

Guardar a origem e o horário de observação. Comissão estimada nunca deve ser apresentada como comissão confirmada.

## Etapas
1. **Ingestão:** autenticar a fonte, validar esquema e tamanho, registrar execução e origem.
2. **Normalização:** limpar espaços e formatos sem alterar o significado do título; validar moeda, preço e URL.
3. **Deduplicação:** prioridade para source_platform + source_item_id; fallback para URL canônica e hash normalizado de título + vendedor. Não fundir registros automaticamente quando houver conflito de variante, vendedor ou condição.
4. **Classificação:** sugerir uma das categorias Moda VIP, Casa VIP, Ferramentas VIP, Eletrônicos VIP, Pet VIP ou Sex Shop VIP. Manter categoria sugerida separada da categoria confirmada.
5. **Qualidade:** checar campos obrigatórios, destino HTTPS, disponibilidade informada pela fonte e coerência de preço.
6. **Pontuação:** calcular score explicável com critérios configuráveis. Não inventar vendas, avaliações, estoque ou comissão.
7. **Revisão:** enviar divergências e baixa confiança para fila humana.
8. **Preparação:** apenas depois da validação, gerar material de campanha e encaminhar para o fluxo de aprovação/publicação existente.

## Pontuação inicial (proposta, não ativa)
- Dados completos e link válido: até 25 pontos.
- Qualidade/avaliação fornecida pela fonte: até 20 pontos.
- Atratividade de preço com histórico confiável: até 20 pontos.
- Comissão informada oficialmente: até 20 pontos.
- Adequação à categoria e campanha: até 15 pontos.

Sem dados confiáveis, o critério fica sem pontuação; não estimar valores ausentes. Exibir motivos e dados que contribuíram para cada score.

## Regras de segurança
- Sex Shop VIP: aprovação manual obrigatória, sem exceção.
- Demais categorias: publicação automática só poderá ser habilitada após integração, testes, regras por categoria e autorização administrativa.
- Respeitar limites oficiais; aplicar fila, backoff, circuit breaker e pausa em erro/limite.
- Não publicar link sem validação do destino e conversão afiliada autorizada.
- Registrar auditoria de importação, edição, aprovação, rejeição e publicação.
- Consentimento, privacidade e descadastro devem ser respeitados em campanhas.

## Estados do produto
received → normalized → review_required / validated → approved → queued → published
Estados alternativos: duplicate_candidate, rejected, unavailable, blocked, failed.
Transições devem ser auditadas; não permitir pular aprovação exigida.

## Critérios de aceite
- Reimportar o mesmo item não cria produto duplicado.
- Conflitos de variante/vendedor ficam para revisão.
- Link inválido não entra na fila de publicação.
- Comissão estimada e confirmada aparecem separadamente.
- Categoria Sex Shop nunca avança sem aprovação manual.
- Limite/erro repetido pausa a fonte e registra alerta.
- Testes cobrem entradas inválidas, duplicidade, permissões e transições.

## Situação
Documento de especificação. Nenhuma API foi conectada, nenhum dado real foi importado e nenhuma publicação está ativa.
