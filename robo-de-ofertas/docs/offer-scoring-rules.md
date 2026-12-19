# Garimpador VIP — Regras de pontuação

## Finalidade
A pontuação prioriza a fila de análise. Não prevê vendas, não garante conversão e não aprova publicação.

## Pesos do score (0–100)
| Critério | Máximo | Evidência exigida |
|---|---:|---|
| Completude | 25 | Título, URL HTTPS, preço e moeda |
| Qualidade da fonte | 20 | Plataforma, ID de origem e avaliação confiável |
| Atratividade de preço | 20 | Preço comparável verificado na mesma moeda |
| Sinal de comissão | 20 | Comissão estimada informada oficialmente |
| Adequação da categoria | 15 | Confiança de classificação entre 0 e 1 |

Dados ausentes recebem zero e são listados em `missing`. A comissão é sempre identificada como estimada até confirmação na plataforma. Não usar números inventados ou inferidos.

## Faixas
- 75–100: prioridade alta para revisão.
- 45–74: revisão normal.
- 0–44: baixa prioridade.
- Menos de dois critérios com evidência: dados insuficientes.

## Bloqueios independentes do score
- Link fora de HTTPS ou inválido: não encaminhar.
- Produto sem identidade de origem: manter em revisão.
- Conflito de preço, variante ou vendedor: revisão humana.
- Sex Shop VIP: aprovação manual obrigatória.
- Nenhum score libera publicação; a autorização é controlada pelo fluxo de aprovação e pelas permissões administrativas.

## Testes
Arquivo `supabase/functions/_shared/offer-scoring.test.ts`, compatível com Deno test. Os testes foram versionados, mas ainda não foram executados neste ambiente.
