# 13 · Performance (DEV · RD-EXCELLENCE-001)

**Todas as medições são locais, em processo, com SQLite em memória (`node:sqlite`) e dados sintéticos. Não são D1, Workers nem browser reais.** Não há LCP/INP/CLS medidos nesta ronda (N/V). Scripts re-executáveis em `evidencias/performance/dev/`.

Ambiente: Windows 11, Node v26.13.1, 1 processo, sem carga concorrente.

## 1. Registo de ações (INT-03), 41 789 linhas, 200 repetições por consulta
Fonte: `performance/dev/auditoria-indices.json` (`medir-auditoria.mjs`). Percentis p50/p95 em ms.

| Consulta | Antes p50 / p95 | Depois p50 / p95 | Plano antes → depois |
|---|---|---|---|
| `ORDER BY em DESC LIMIT 500` | 39,10 / 48,50 | 0,64 / 1,05 | SCAN + TEMP B-TREE → SCAN USING INDEX `auditoria_em` |
| Anomalia por utilizador (cofre, por revelação) | 2,76 / 3,61 | 0,001 / 0,001 | SCAN → SEARCH COVERING INDEX `auditoria_util_acao_em` |
| Revelações em 10 min por utilizador | 2,86 / 4,63 | 0,002 / 0,002 | SCAN → SEARCH COVERING INDEX |
| Últimas 500 por `id DESC` (ecrã Auditoria) | 0,28 / 0,51 | 0,25 / 0,59 | inalterado (já usa a chave primária) |

Leitura: o ganho principal é na vigilância do cofre, que corre a cada revelação, e cresce com a tabela (que não era purgada). Custo: duas escritas de índice por evento (não medido; ordem de microssegundos esperada, **não medida**).

## 2. Tamanho e tempo das respostas por volume (INT-02), p50/p95 sobre 15 pedidos, perfil Administrador
Fonte: `performance/dev/payload.json` (`medir-payload.mjs`).

| Clientes | `/api/arranque` KiB (gzip) · p50 ms | `/api/periodo` KiB (gzip) · p50 ms |
|---|---|---|
| 10 | 7 (1) · 2,1 | 14 (2) · 1,8 |
| 100 | 45 (3) · 3,6 | 79 (3) · 4,5 |
| 300 | 130 (7) · 7,6 | 223 (6) · 10,0 |
| 1 000 (medição da Integração QA) | 549 · 27,8 | 1 026 · 38,2 |

Leitura: crescimento linear. Em texto comprimido o corpo é ~5 % do tamanho (JSON repetitivo). A Cloudflare comprime respostas de texto por omissão para clientes que aceitem gzip/brotli (comportamento de plataforma **não verificado** num Worker real). A paginação (contrato novo) fica aberta e deve ser decidida com medição no browser a 1 000 clientes (LCP/INP).

## 3. Já cumpria as metas internas (servidor)
Escritas 1–3 ms, pesquisa/filtros no cliente sobre dados já carregados, rotas internas ~0,8–1,0 s no browser (medição UX QA, inclui carregamento inicial dos dados). A meta «navegação interna < 300 ms» **não está demonstrada** (N/V; medir com Performance API no browser).

## 4. Impacto das outras correções
- Níveis de título: observador `MutationObserver` com `requestAnimationFrame` (1 execução por quadro, percorre os títulos do `#conteudo`: ≤ 16 por ecrã medido). Custo não medido em ms; sem renderizações adicionais (só atributo `aria-level`).
- Portal: 1 `UPDATE` extra por minuto e por sessão ativa (`TOQUE_MS` 60 s).

## 5. Limitações
Sem D1 real (latência de rede e limites de CPU diferentes), sem concorrência, sem browser (LCP/INP/CLS e memória N/V), sem 1 000+ clientes nos meus scripts (usei 300; 1 000 vem do relatório da Integração QA, método diferente: `ex-fluxos.mjs`).
