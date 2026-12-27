# 20 · Checklist de produção (contribuição do ERP Integration QA)

2026-12-20 · Estados: **Verificado** (com teste, evidência indicada), **Parcial**, **Aberto** (comprovadamente por fazer), **N/V** (não verificado).
Este documento **não decide GO/NO-GO**: a homologação final (item 19 da missão) é do MASTER com o Luiz. Do meu âmbito (API, dados, segurança, persistência) o parecer técnico é **GO CONDICIONAL para continuar em homologação sintética** e **NO-GO para dados reais** enquanto os itens «Aberto» de bloqueio não estiverem fechados. Sem nota numérica.

## 1. Qualidade do código e compilação

| Item | Estado | Evidência |
|---|---|---|
| Typecheck | Verificado | `logs/npm-check-resumo.txt` |
| Testes do projeto | Verificado (v9): 338 passam, 0 falhas, 0 cancelados, 0 ignorados (77,3 s); v8: 332 | idem |
| Build (`vite build`) | Verificado (v9: 1,46 s) | idem |
| Cobertura de testes | N/V | não medida |
| Ficheiros necessários versionados (0025, 0026, 0027 e testes CRM) | **Aberto** (INT-10; `.gitignore` parcialmente tratado) | `git status` |
| Árvore limpa de backups/logs | **Aberto** (INT-10) | `git status` |

## 2. Base de dados

| Item | Estado | Evidência |
|---|---|---|
| 0001..0027 aplicam-se em base limpa, integridade e FK OK | Verificado | M03–M05, M07 |
| Atualização 0006 → 0027 (20 migrações) preserva dados e esquema | Verificado em cópia sintética | M12–M15 |
| Migrações em D1 de homologação | N/V (não aplicadas por mim) | — |
| D1 de produção só em 0006 (20 migrações pendentes) | **Aberto** | `docs/PRODUCAO.md` |
| Índices em consultas quentes | Verificado na v9 (33 índices; 0 consultas com varrimento total em 17) | M11, INT-03 |

## 3. Segurança

| Item | Estado | Evidência |
|---|---|---|
| Autenticação, CSRF, sessões, bloqueios | Verificado (56 checks v8 e v9) | `seguranca-isolamento.json` A, B |
| Permissões por cargo (252 sondas) e escalada | Verificado (+2 sondas UX-001 na v9) | C |
| Isolamento por carteira | Verificado (58) | D |
| Cofre (cifra, reautenticação, tetos, revogação) | Verificado (18) | E |
| Portal | Verificado (28 na v9: inatividade 60 min e limite por IP 20/15 min, ensaio sintético; IP de produção via Cloudflare N/V) | INT-04 corrigido | F |
| Cabeçalhos e CSP | Verificado; `style-src 'unsafe-inline'` residual (INT-06) | A13–A15 |
| PBKDF2 100 000 vs OWASP | **Aberto**, risco residual (INT-07) | G10 |
| MFA | Retirado por decisão 2026-12-14 (risco aceite) | DECISIONS |
| Cloudflare Access (2.ª camada) | **Aberto** (bloqueio de produção) | INT-01 |
| Teste de intrusão externo | N/V | — |

## 4. Privacidade (ver 12)

| Item | Estado |
|---|---|
| Minutas RGPD aprovadas pelo gabinete e revistas por jurista | **Aberto** |
| Política de retenção e purga implementadas | **Parcial**: purga opcional existe (desligada por omissão, H01–H06); política e prazo legal por decidir (INT-03, INT-12) |
| DPA/região de Cloudflare e Supabase | N/V |
| Procedimento de apagamento/acesso ensaiado | **Aberto** |

## 5. Backup, restauro e recuperação

| Item | Estado | Evidência |
|---|---|---|
| Exportação, restauro, hash por tabela, backup cifrado | Verificado em cópia sintética | P01–P19 |
| Restauro real na D1/Time Travel | N/V | — |
| Rotina de backup agendada e restauro ensaiado em homologação | **Aberto** | `PRODUCTION_GATE` |
| Custódia da `CHAVE_COFRE` e do `PEPPER` fora do backup | **Aberto** (INT-01; sem eles o cofre e logins não recuperam: P07, P08) | — |
| Restauro do armazenamento de documentos | N/V | — |

## 6. Configuração e ambientes

| Item | Estado |
|---|---|
| Homologação 8820 sintética, manifesto v8 sem diferenças, 7/7 logins | Verificado |
| `wrangler.jsonc` de produção alinhado com Supabase | **Aberto** (INT-08) |
| Conta Cloudflare, domínio, lista de utilizadores | **Aberto** (`PRODUCAO.md`) |
| Segredos (`CHAVE_COFRE`, `PEPPER`) definidos na produção | N/V |
| Observability/alertas | N/V |

## 7. Desempenho (servidor, em processo)

Medido até 1 000 clientes: ≤ 53 ms p95 no servidor e até 1 026 KiB em `/api/periodo` (ver `10-BASE-DE-DADOS.md`). Paginação ausente (INT-02). **LCP/INP/CLS, navegação e carga em Workers/D1: N/V** (precisam de browser e ambiente real).

## 8. Testes humanos

Cliques, ecrãs, dificuldades e tempo real nos 7 cenários, utilizadores com pouca experiência digital, teste de utilizadores: **N/V**.

## 9. Bloqueios antes de dados reais (para decisão do Luiz)

1. Cloudflare Access e conta/domínio de produção. 2. Custódia de chaves e backup/restauro ensaiado. 3. Validação RGPD por jurista e política de retenção. 4. Migrações 0008..0027 e armazenamento alinhado na produção. 5. Versionar 0025/0026/0027 e testes (INT-10). 6. Decisão sobre INT-07 e sobre ativar a retenção da auditoria (INT-03/INT-04 já corrigidos na v9).

## 10. Reteste

Repetir `ex-seguranca.mjs` (189), `ex-migracoes.mjs` (36), `ex-fluxos.mjs` (63 passos) e `npm run check` (338 testes) após correções, em cópia sintética; para os itens N/V, medições em browser e Worker de homologação.
