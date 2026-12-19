# Fluxo de oferta até os grupos WhatsApp

## Objetivo
Definir uma esteira rastreável entre produto validado, link afiliado, conteúdo, aprovação e envio a um grupo autorizado. Este documento não configura nem executa envios.

## Entidades relacionadas
- Product: item e dados observados na origem.
- AffiliateLink: URL original, URL convertida e resultado da validação.
- Campaign: categoria, grupo de destino, texto, mídia e janela de envio.
- Approval: responsável, decisão, motivo e timestamp.
- PublicationJob: campanha aprovada, destino, estado, tentativas e chave idempotente.
- ActivityLog: trilha de auditoria sem segredos.

## Pré-condições para criar uma campanha
1. Produto existe e não está bloqueado, expirado ou marcado como duplicado.
2. Preço e disponibilidade têm origem e horário de observação.
3. Link afiliado foi gerado por integração autorizada e destino validado.
4. Categoria confirmada e grupo ativo pertencem à mesma classificação.
5. Conteúdo não contém alegações não comprovadas nem preço desatualizado.
6. Regras de aprovação da categoria foram aplicadas.
7. Provedor WhatsApp oficial/autorizado e consentimento aplicável estão confirmados.

## Máquina de estados
draft → ready_for_review → approved → scheduled → sending → sent.
Alternativas: rejected, paused, cancelled, failed, expired.

A transição para approved exige permissão administrativa. A transição para scheduled/sending exige integração habilitada, destino autorizado, janela válida e ausência de pausa global/categoria.

## Regra obrigatória — Sex Shop VIP
Toda campanha desta categoria exige aprovação manual explícita imediatamente antes do agendamento. Nenhuma pontuação, automação ou aprovação genérica substitui essa etapa.

## Controles operacionais
- Chave idempotente por campanha + grupo + versão do conteúdo.
- Limites de frequência por grupo e por provedor.
- Respeitar políticas de mensagens, opt-in, templates e janelas aplicáveis ao canal utilizado.
- Backoff exponencial em falhas transitórias; não repetir indefinidamente.
- Ao receber rate limit, bloqueio ou erro de autorização: pausar fila e alertar administrador.
- Botão/controle administrativo para pausar envios globalmente e por categoria.
- Não contornar limites, banimentos ou mecanismos de proteção.
- Registrar resultado do provedor e identificador da mensagem quando fornecido.
- Descadastro e solicitações de não contato devem bloquear novos envios ao destinatário conforme aplicável.

## Checklist antes do primeiro envio real
- Confirmar provedor e modalidade oficial do WhatsApp.
- Revisar termos, consentimentos e políticas de mensagens.
- Configurar secrets no servidor, nunca no frontend/GitHub.
- Testar em ambiente de homologação e número/grupo de teste autorizado.
- Testar duplicidade, falhas, rate limit, pausa e retomada.
- Confirmar auditoria e processo de suporte.
- Liberar envio gradualmente após aprovação do administrador.

## Situação
Interface e fluxo documentados. Nenhum grupo, provedor, destinatário ou job de envio está conectado ou ativo.
