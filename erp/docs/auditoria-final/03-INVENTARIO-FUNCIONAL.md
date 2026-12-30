# 03 · Inventário funcional e fase zero (RD-EXCELLENCE-001)

Auditor: ERP Integration QA · Data: 2026-12-20 · Ramo auditado: `mvp/ux10-ajustes` (164 commits, último `d9cc6b1`, 2026-12-18).
Âmbito: leitura do código e execução em cópia sintética isolada. Sem alterações de código, dados reais, produção, commit ou publicação.
Convenção: **N/V** = não verificado. Nada aqui é estimativa apresentada como medição.

## 1. Estado do repositório (fase zero)

| Facto | Observado | Evidência |
|---|---|---|
| Ramo / último commit | `mvp/ux10-ajustes`, `d9cc6b1` «consolidar posto de trabalho, ajuda e tempos precisos» | `git log` (só leitura) |
| Alterações por submeter | 64 entradas em `git status`: trabalho em curso do DEV/Mockups (worker/index, contactos, leads, backoffice) | `git status --short` |
| **Ficheiros necessários não versionados** | `migrations/0025_comunicacao_categoria.sql`, `migrations/0026_crm_historico.sql`, `migrations/0027_*.sql` (v9) e 6 testes (os 5 CRM mais `excelencia-001`) (`crm-acesso`, `crm-configuracao`, `crm-revisao-qa`, `crm-ui-permissao`, `notas-empresa`) | ver problema INT-10 |
| Lixo não versionado | 6 × `app.backup-pre-*.js`, `styles.backup-*.css`, vários `*.log`, capturas em docs | idem |
| AGENTS.md | **não existe** | INT-09 |
| README | desatualizado (descreve a 1.ª fatia local, `dev:ensaio-ux` na porta 8791) | INT-09 |

## 2. Aplicação real vs protótipos vs legado

| Componente | Estado | Conclusão |
|---|---|---|
| `worker/*.mjs` (25 ficheiros, ≈3 124 linhas) | API real, Cloudflare Worker + D1 | **é a aplicação** |
| `backoffice/` (app.js, ajuda.js, campos-ajuda.js, perfis.js, styles.css, legal-data.js; ≈5 739 linhas de JS) | interface web em JS puro servida pelo Worker | **é a interface** |
| `backoffice/data.js` | dados do protótipo antigo | legado, não é fonte de verdade |
| `src/` (React/Vite, `ClientesPage.tsx`) e `server/` (`carteira/registo/tarefas.mjs`) | primeira fatia local anterior ao Worker | legado; ainda compilado no `npm run check` |
| `dist/` | saída do build, ignorada pelo git | não é código |
| Repositório-pai `C:\dev\razao-dinamica` | site, `crm/`, `RD-ERP/`, `_homolog-backup`, `_homolog-snap` (não versionados) | fora do âmbito; `_homolog-*` não tocados |

As afirmações históricas («S01..S32», «227 testes», servidor SQLite legado, `data.js`) foram **confirmadas em código**, não assumidas: o servidor legado existe em `server/`, o `data.js` existe, e a contagem atual de testes é **332** (não 227).

## 3. Dependências e ambientes

- `package.json`: Node ≥ 24; scripts `check` = typecheck + `npm test` + `vite build`. Testes com `node:test` e SQLite simulada por `node:sqlite` (D1 real **N/V**).
- Ambientes: **8820** ensaio sintético (meu, PID 13216; manifesto v8 `aceitacao-ux-05719ec5d35a`, 69 ficheiros, 0 diferenças; não reiniciado); **8799** DEV (não tocado); **8802/8804** desligados (não tocados); `rd-erp-homolog` (Workers.dev + Supabase, dados sintéticos; **N/V**: não acedido); `rd-erp-preview` desligado e com dados reais (D01), não tocado; produção D1 `rd-erp` só na migração 0006 e **não implantada** (`docs/PRODUCAO.md`).

## 4. Módulos do Worker (função, ficheiro, linhas)

| Módulo | Ficheiro | Linhas | Função |
|---|---|---|---|
| Entrada e CSRF/cabeçalhos | `index.mjs` | 170 | roteamento `/api`, Origin em não-GET, CSP e cabeçalhos |
| Autenticação | `auth.mjs` | 170 | PBKDF2+pepper, sessões, bloqueio por conta/IP |
| Utilizadores | `utilizadores.mjs` | 146 | criar, cargo, desativar com transferência, reativar |
| Cargos e permissões | `cargos.mjs`, `permissoes.mjs`, `perfis.mjs`, `access.mjs` | 99+121+19+57 | catálogo de 11 áreas, âmbito global/carteira |
| Clientes | `clientes.mjs` | 217 | ficha, NIF, versão otimista, importação CSV |
| Obrigações fiscais | `obrigacoes.mjs`, `obrigacoes-regras.mjs`, `geracao.mjs` | 242+60+123 | máquina de estados, evidência, geração mensal (`scheduled`) |
| Tarefas | `tarefas.mjs` | 145 | CRUD, ligação a obrigação |
| Horas e cronómetro | `horas.mjs` | 229 | registo manual, cronómetro único, janela temporal, 12 h |
| Cofre e acessos | `acessos.mjs`, `cofre.mjs` | 92+151 | AES-GCM, reautenticação 15 min, teto 300/h, anomalia |
| Documentos | `documentos.mjs`, `documentos-nome.mjs`, `armazenamento.mjs` | 103+43+55 | convenção NIF_tipo_mês_ano, Supabase ou R2 |
| Pedidos ao cliente / contactos | `pedidos.mjs`, `contactos.mjs` | 171+66 | pedidos de documentos, registo de contactos |
| Leads (CRM) | `leads.mjs`, `mudancas.mjs` | 184+178 | funil, histórico (0026), mudanças |
| Portal do cliente | `portal.mjs` | 219 | entrar, palavra, resumo, entregar |
| Auditoria | `auditoria.mjs` | 25 | trilho `auditoria` |
| Utilitários | `util.mjs` | 39 | `Falha`, validações |

Catálogo de permissões (`permissoes.mjs`): clientes, obrigações, tarefas, horas, documentos, pedidos, comunicação, cofre, portal, equipa, auditoria. `equipa.gerir` e `cargos.gerir` são só de Administrador. Os cargos legados CC/TC (âmbito carteira) **não têm** `cofre.revelar` nem `acessos.*` por desenho.

## 5. Estado funcional por módulo (testado vs não testado)

| Módulo | Testado por mim (automático) | Resultado | N/V |
|---|---|---|---|
| Autenticação, sessões, CSRF | 56 verificações (grupos A, B) | OK | interface de início de sessão no browser |
| Permissões (36 rotas × 7 perfis) | 252 sondas (C01) | OK | rotas fora das 36 da matriz (cobertura exata por rota não inventariada) |
| Isolamento por carteira | 58 (D) | OK | |
| Cofre | 18 (E) | OK | extensão do browser/copiar para o clipboard |
| Portal | 20 (F) | OK | |
| Fluxos (S1–S7) | 63 passos (v8 e v9) | OK | cliques, ecrãs, dificuldades humanas |
| Migrações e persistência | 36 | OK | D1 real, Time Travel |
| Desempenho | 4 volumes | medido em processo | LCP/INP/CLS e navegação no browser |
| Suite do projeto | `npm run check`: typecheck OK, **338 testes, 0 falhas**, build OK (1,46 s) na v9 (v8: 332) | OK | cobertura de código (não medida) |

Ecrãs e fluxos da interface: ver `02-INVENTARIO-DE-ECRAS.md` (UX QA). Este documento cobre só a camada API/dados.

## 6. Funcionalidades incompletas ou ausentes (confirmadas em código)

- Purga de auditoria: existe na v9, **opcional e desligada por omissão** (`AUDITORIA_RETENCAO_DIAS` ≥ 90 dias); a política de 2 anos das minutas não está ativa. → INT-03 (índice corrigido)
- Sem rota de apagamento/anonimização de clientes ou utilizadores. → INT-12
- Reativar utilizador não devolve a carteira transferida. → INT-11
- Sem paginação em `/api/arranque` e `/api/periodo`. → INT-02
- Portal: v9 acrescenta inatividade de 60 min e limite de 20 falhas por IP em 15 min. → INT-04 corrigido e verificado em ensaio
- Numeração de migrações com salto (sem 0007), 0025/0026/0027 não versionadas. → INT-10
- MFA: retirado por decisão (DECISIONS 2026-12-14); a segunda camada prevista é o Cloudflare Access, ainda por configurar. → INT-01

## 7. Problemas priorizados

Ver tabela completa, com reprodução e reteste, em `11-SEGURANCA.md` §8 (INT-01 a INT-12). Aqui só os que afetam o inventário: INT-02, INT-09, INT-10, INT-11, INT-12 (INT-03 e INT-04 corrigidos na v9).

## 8. Evidências

`evidencias/testes/integracao/`: `seguranca-isolamento.json`, `migracoes-persistencia.json`, `fluxos-desempenho.json`, `scripts/`, `logs/` (incl. `npm-check-resumo.txt`).
