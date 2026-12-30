# 10 · Base de dados, migrações, persistência, recuperação e desempenho

Auditor: ERP Integration QA · 2026-12-20 · Scripts: `evidencias/testes/integracao/scripts/ex-migracoes.mjs`, `ex-fluxos.mjs` · Resultados: `migracoes-persistencia.json`, `fluxos-desempenho.json`.
Tudo correu em **cópia sintética isolada** (SQLite em memória por `node:sqlite`, ou ficheiro temporário apagado no fim). **Não é a D1 da Cloudflare**: comportamento, latência e limites reais da D1 são N/V.

## 1. Migrações (36/36 verificações OK)

| Verificação | Resultado |
|---|---|
| Ficheiros | 26 (`0001`..`0027`), numeração crescente, **sem 0007** (salto, informativo) |
| Base vazia + 0001..0027 em sequência, `foreign_keys=ON` | sem erro |
| `integrity_check` / `foreign_key_check` | `ok` / sem violações; também limpo **após cada migração** |
| Inventário | 31 tabelas, **33** índices explícitos (v8: 31), 53 chaves estrangeiras |
| Atualização 0006 → 0027 (20 migrações) com dados sintéticos | utilizadores e clientes mantidos; integridade OK; **esquema (tabelas e colunas, por ordem) idêntico** a uma base nova |
| Reaplicar tudo (informativo) | só 2 migrações são idempotentes; 24 falham (`ALTER TABLE`/`CREATE TABLE` repetidos). Esperado: a D1 regista aplicadas em `d1_migrations` e não reaplica |

Estado em produção: D1 `rd-erp` só na 0006 e **sem implantação** (`docs/PRODUCAO.md`): 20 migrações a aplicar (0008..0027) na entrada em produção. Não foram aplicadas migrações a nenhuma instância partilhada nem à homologação.

Facto operacional: 0025, 0026 e 0027 **não estão versionadas** (INT-10). Um clone limpo ficaria sem elas.

## 2. Índices e planos de consulta (`EXPLAIN QUERY PLAN`, 17 consultas; v9: 0 com varrimento total, v8: 3)

| Consulta típica | Plano | Nota |
|---|---|---|
| sessão por token, utilizador por email, obrigações/acessos do cliente, segredo por acesso | `SEARCH ... USING INDEX` | OK |
| documentos do cliente e deduplicação por hash | índices `documentos_cliente`, `documentos_unico` | OK |
| pedidos, tarefas do responsável, contactos, leads por estado, cronómetros, falhas de login por IP | `SEARCH` com índice (a última é índice de cobertura) | OK |
| `auditoria ORDER BY em DESC LIMIT 500` | v9: `SCAN ... USING INDEX auditoria_em` (percurso ordenado, sem `TEMP B-TREE`); v8: `SCAN` + `TEMP B-TREE` | corrigido pela 0027 (INT-03) |
| `auditoria WHERE acao LIKE ?` | v9: percurso pelo índice `auditoria_em`, sem ordenação | ganho pequeno (8,9 → 6,4 ms) |
| contador de revelações (`utilizador`, `acao`, `em`) | v9: `SEARCH ... COVERING INDEX auditoria_util_acao_em`; v8: `SCAN auditoria` | corre a cada revelação do cofre; 3,28 → 0,013 ms |
| horas por utilizador/intervalo | v9: `SEARCH` com índice (consulta corrigida para a coluna `dia`; na v8 estava mal escrita por mim, não era defeito) | OK |

Colunas de ligação sem índice à cabeça (informativo, v9: 6; v8: 7 com `auditoria.utilizador`, resolvida pela 0027): `contactos.pedido`, `cronometros.tarefa`, `cronometros.cliente`, `lead_registos.lead`, `obrigacoes_eventos.utilizador`, `tarefas_eventos.utilizador`. Nenhuma tem uso quente medido. `auditoria` também não tem chave estrangeira (registo de auditoria independente dos utilizadores: decisão defensável, a confirmar).

## 3. Persistência e recuperação (P00–P19, 20/20 OK)

| Teste | Resultado |
|---|---|
| Exportação completa estilo D1 | 69 KiB, 31 tabelas, 180 linhas |
| `testarRestauro()` de `scripts/backup-d1.mjs` (função real do projeto) | contagens por tabela coincidem |
| Restauro numa base nova | **todas as tabelas com igual contagem e igual hash de conteúdo**; integridade OK |
| Login com a palavra original após restauro | funciona (hash, sal e pepper preservados) |
| Cofre após restauro | decifra com a mesma `CHAVE_COFRE` |
| `CHAVE_COFRE` errada | não revela nada (falha fechada) |
| `PEPPER` errado | **login falha**: chave e pepper não estão no backup, perdê-los torna a base irrecuperável para acessos e cofre (INT-01) |
| Backup cifrado (RDB1, AES-256-GCM) | sem texto em claro; decifra com a chave certa; chave errada recusada; **1 bit adulterado detetado**; chave inválida recusada antes de exportar |
| Export | inclui hashes de sessões ativas (8 no ensaio) e segredos cifrados: **ficheiro confidencial, cifrar sempre** |
| Persistência em ficheiro (`VACUUM INTO`, fechar e reabrir) | todas as tabelas idênticas; alteração gravada persiste |
| Recuperação seletiva (tabela `horas` apagada e reposta do export) | 0 → 1 linha recuperada |
| Lote com erro a meio | rollback completo, sem linhas parciais |

**Não verificado:** D1 Time Travel e restauro real na Cloudflare (a página oficial de backups/Time Travel foi consultada; a página de migrações da D1 **não** foi obtida), RPO/RTO reais, rotina de backup agendada e testada em produção, restauro do armazenamento de documentos (Supabase/R2) e guarda da chave de backup. Estes são requisitos em aberto de `PRODUCTION_GATE` (INT-01).

## 4. Desempenho do servidor (item 12 da missão)

**Ambiente:** Node v26.13.1, Windows 11 (10.0.26300), i7-8650U 1,9 GHz, 8 núcleos, 15,8 GB, SQLite em memória, **chamada em processo, sem rede, sem browser, sem D1/Workers**. **Amostragem:** 3 aquecimentos + 30 amostras por operação (10 no login); percentis por ordenação simples. Dados sintéticos: auditoria ≈ 40 linhas por cliente, 1/3 dos clientes com segredo no cofre, ≈ 81 obrigações por cliente (81 466 a N=1 000).

**Tempo no servidor, p50 / p95 (ms), linha de base v8 (`fluxos-desempenho-v8-inicial.json`):**

| Operação | N=10 | N=100 | N=500 | N=1000 |
|---|---|---|---|---|
| GET `/api/arranque` (Admin) | 1,9 / 2,7 | 3,7 / 7,3 | 14,1 / 20,7 | 27,8 / 52,5 |
| GET `/api/arranque` (CC, carteira) | 1,8 / 2,3 | 3,4 / 5,9 | 10,2 / 11,9 | 21,1 / 28,0 |
| GET `/api/periodo` (Admin) | 1,6 / 2,4 | 4,6 / 7,0 | 21,3 / 27,3 | 38,2 / 51,9 |
| GET `/api/periodo` (CC) | 1,4 / 3,1 | 4,0 / 5,0 | 16,3 / 22,8 | 29,6 / 34,8 |
| POST `/api/cofre/procurar` | 0,7 / 1,1 | 1,3 / 1,5 | 5,2 / 6,9 | 7,2 / 8,8 |
| GET `/api/auditoria` (500 recentes) | 2,1 / 3,5 | 3,3 / 5,4 | 3,3 / 5,4 | 3,7 / 4,5 |
| POST editar cliente | 2,6 / 4,5 | 2,3 / 3,2 | 2,3 / 3,3 | 2,3 / 3,8 |
| POST alterar 1 obrigação | 0,75 / 1,05 | 0,72 / 0,86 | 0,62 / 0,94 | 0,71 / 0,81 |
| POST criar tarefa | 0,9 / 1,4 | 1,0 / 1,3 | 1,3 / 1,6 | 2,1 / 2,9 |
| POST login (PBKDF2 100 000, CPU) | 50,9 / 59,3 | 51,4 / 58,4 | 52,0 / 65,2 | 50,5 / 61,7 |

**Tamanho das respostas (KiB) e da base:**

| | N=10 | N=100 | N=500 | N=1000 |
|---|---|---|---|---|
| `/api/arranque` Admin | 10 | 59 | 277 | 549 |
| `/api/periodo` Admin | 15 | 107 | 515 | 1 026 |
| `/api/periodo` CC | 11 | 58 | 262 | 517 |
| Base (MB) | 0,6 | 2,6 | 11,6 | 23,0 |
| Linhas de auditoria | 539 | 4 289 | 20 955 | 41 789 |

Leitura:
- O tempo de servidor cresce **aproximadamente de forma linear** com a carteira e é baixo (≤ 53 ms p95 a 1 000 clientes) em ambiente ideal. **Não prova** nada sobre D1/Workers.
- O que cresce a sério é o **volume transferido**: `/api/periodo` passa de 1 MiB a 1 000 clientes (sem paginação, INT-02). Impacto no browser (parse, render, LCP/INP): **N/V**.
- Operações de escrita não degradam com o volume (≈ 1–3 ms).
- A auditoria (500 recentes) mantém-se estável, mas o `SCAN` aparece no plano; a degradação a mais volume é N/V.
- Login ≈ 50–65 ms de CPU por PBKDF2: o limite de CPU dos Workers (e do plano) é **N/V**.
- Metas da missão (LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1, pesquisa < 500 ms, navegação < 300 ms): **só a pesquisa do cofre foi medida no servidor** (≤ 9 ms p95 sem rede). As restantes são **N/V**: exigem browser (Lighthouse/CrUX ou medição real).

## 5. Problemas desta área (resumo; fichas completas em `11-SEGURANCA.md` §8)

| ID | Sev. | Resumo | Reteste |
|---|---|---|---|
| INT-02 | P2 | `/api/arranque` e `/api/periodo` sem paginação (549 KiB / 1 MiB a 1 000 clientes) | repetir `ex-fluxos.mjs`; esperado: bytes limitados ou paginação; medir render no browser |
| INT-03 | P2 | **corrigido e verificado (índices 0027; purga opcional desligada)** | M11 e F27/F28 verdes; política de retenção por ativar (legal N/V) |
| INT-10 | P2 | migrações 0025, 0026, 0027 e testes CRM não versionados; salto 0007 | `git ls-files migrations` lista 0001..0027 (aprovação do Luiz para commit) |

## 6. Fontes (consultadas em 2026-12-20; níveis A observada, B oficial, C estudo, D comercial)

- Cloudflare D1, Time Travel e backups (B). Página de migrações D1: **não obtida** (lacuna).
- SQLite: `EXPLAIN QUERY PLAN` e `PRAGMA integrity_check/foreign_key_check` (B, conhecimento do motor; URL não reconsultado nesta sessão).
- web.dev Core Web Vitals (B): INP ≤ 200 ms, CLS ≤ 0,1 e LCP ≤ 2,5 s (esta última por cópia traduzida).

Lacunas: sem medição em D1 real, sem browser, sem testes de carga concorrente (só um utilizador de cada vez), sem medição de memória do Worker.
