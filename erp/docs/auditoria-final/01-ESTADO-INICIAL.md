# 01 · Estado inicial (DEV · RD-EXCELLENCE-001)

Data: 2026-12-20. Âmbito: `C:\dev\razao-dinamica\erp`. Sem commit, push, publicação, dados reais nem reinício do 8820. Evidência de nível D (observação interna) salvo indicação.

## Aplicação real vs. legado (confirmado no código)
| Parte | Estado | Evidência |
|---|---|---|
| `backoffice/` (HTML/JS/CSS sem framework, `app.js` ~4 960 linhas, `styles.css` ~2 580) | **Aplicação real** servida por Worker | `wrangler.jsonc` (`assets.directory`) |
| `worker/*.mjs` (Cloudflare Worker, 25 módulos) | **API real** | `main` em `wrangler.jsonc` |
| `migrations/` 0001..0027 (salto em 0007) | Esquema D1 real | `ls migrations` |
| `backoffice/data.js` (252 linhas) | Dados fictícios do protótipo, usado fora do modo real | `app.real` em `app.js` |
| `src/` (React/Vite, `ClientesPage.tsx`) e `server/*.mjs` | **Legado/protótipo.** `npm run build` só compila `src/` (191 kB); não é o produto | `vite.config.ts`, `package.json` |
| `app.backup-pre-*.js` (6), `styles.backup-*.css` (2), `*.log` (~30) | Cópias manuais soltas, não fazem parte do produto | raiz de `erp/` |

Ambientes: local (`scripts/ensaio-ux.mjs`, D1 simulada em memória), homologação Worker (`wrangler.homolog.jsonc`, Supabase), preview (`wrangler.preview.jsonc`), produção (`wrangler.jsonc`, **ainda com R2 e sem `ARMAZENAMENTO=supabase`**, INT-08). D1 de produção em 0006 e não implantada (INT-01). Tecnologias: Node >= 24 (medido em v26.13.1), Wrangler 4, Vite 7, TypeScript 5.9 (só `src/`), sem biblioteca de UI.

## Estado Git (preservado)
- Ramo com 24 ficheiros modificados e 29 itens não versionados no `erp/` antes das minhas alterações (inclui trabalho de v7/v8 do DEV anterior, mockups e capturas). **Nada foi revertido nem apagado.**
- Não versionados e necessários: `migrations/0025`, `0026` (e a minha `0027`), 5 testes CRM. `git ls-files migrations` = 23 de 27.
- Últimos commits: `d9cc6b1` (posto de trabalho), `b1594f4`, `13f305e`.
- Higiene: acrescentadas entradas ao `.gitignore` da raiz para backups e ensaios (INT-10); os ficheiros em si não foram movidos.

## Base de verificação (antes das minhas alterações)
| Verificação | Resultado |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | **332 testes, 0 falhas** |
| `npm run build` | OK (vite, 30 módulos) |
| Documentação anterior | Pareceres 02, 03, 04, 05, 06, 07, 08, 10, 11, 12, 14, 20 lidos; achados abertos listados em `16` |

## Referências de contexto históricas (a confirmar, não assumir)
32 ecrãs S01..S32: confirmado (`S['sNN-…']` em `app.js`, 38 entradas contando auxiliares). 227 testes: desatualizado (332 → 338). Protótipo `data.js` e servidor SQLite legado: `server/` existe mas não é usado pelo Worker.

## Lacunas
Sem testes em browser real nem Worker/D1 reais nesta ronda; capturas visuais iniciais são do UX QA (`evidencias/antes/ux`).
