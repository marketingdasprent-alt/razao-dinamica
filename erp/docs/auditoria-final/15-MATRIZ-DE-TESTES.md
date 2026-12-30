# 15 · Matriz de testes

Atualizado em 2026-12-20 por ERP Integration QA (secções 1 a 6, com a 2.ª regressão v10 acrescentada em colunas e na secção 6A; as provas v9 mantêm-se em `*-v9.*`). A secção 7 é reservada à UX QA (testes visuais, de ecrã e de acessibilidade): não foi preenchida por mim.
Candidatos testados: `v9-dev-excelencia-001` e `v10-dev-excelencia-001-ronda2` (ver `evidencias/testes/candidato.md`). Linha de base: v8 `aceitacao-ux-05719ec5d35a`. O v10 só difere do v9 em `backoffice/app.js`, `backoffice/styles.css` e um teste novo: **Worker e migrações são iguais ao v9** (comparação sha256 dos manifestos).

Regras: cada suíte aparece uma só vez. Tudo o que é automático corre em **cópia sintética isolada** (SQLite em memória, Worker real, sem rede, sem browser). **Resultado automático não é teste humano nem prova de ausência de falhas.** N/V = não verificado. Níveis de evidência: A observada por mim, B oficial, C estudo, D comercial.

## 1. Resumo por suíte

| # | Suíte | Script / comando | v8 | v9 | **v10** | Evidência (nível A) |
|---|---|---|---|---|---|---|
| S1 | Projeto: typecheck, testes, build | `npm run check` | 332/332 | **338/338** (0 falhas, 0 cancelados, 0 ignorados, 77,3 s); build 1,46 s | **342/342** (0 falhas, 0 cancelados, 0 ignorados, 143,9 s com CPU ocupada); build 2,54 s | v9: `logs/npm-check-v9-completo.log`; v10: `integracao/v10/npm-check-v10-completo.log` |
| S2 | Segurança, isolamento, permissões, privacidade | `scripts/ex-seguranca.mjs` | 173/173 | **189/189** | **189/189** | v10: `integracao/v10/seguranca-isolamento.json`, `ex-seguranca-v10.log`; v9: `*-v9.*`; v8: `*-v8-inicial.*` |
| S3 | Migrações, integridade, persistência, recuperação | `scripts/ex-migracoes.mjs` | 36/36 | **36/36** | **36/36** | v10: `integracao/v10/migracoes-persistencia.json`; v9: `migracoes-persistencia-v9.json` |
| S4 | Fluxos ponta a ponta (API) e desempenho | `scripts/ex-fluxos.mjs` | 63/63 passos | **63/63 passos** | **63/63 passos** | v10: `integracao/v10/fluxos-desempenho.json`; v9: `fluxos-desempenho-v9.json` |
| S5 | A/B dos índices da auditoria | `scripts/ex-ab-auditoria.mjs` | n/a | medido | não repetida (sem alteração de Worker nem de migrações) | `integracao/ab-auditoria-indices.json` |
| S6 | Integridade do candidato (manifesto e servidor) | `scripts/verificar-manifesto-v9.mjs`, `verificar-candidato.mjs` | n/a | 74/74, delta 6/6, 8821 7/7 logins | **75/75**, delta 3/3 (v9→v10: 2 alterados + 1 teste novo), 8821 serve v10, 7/7 logins, dados preservados | `evidencias/testes/candidato.md` |
| S7 | Testes visuais, UX, acessibilidade | UX QA | — | ver §7 | por rever pela UX QA (§7) | UX QA |

Total automático v9 (S1 a S4): 338 + 189 + 36 + 63 = 626 verificações, **0 falhas**. Total automático v10: 342 + 189 + 36 + 63 = **630**, **0 falhas** (+4 testes de código-fonte do DEV; S2 a S4 idênticas à v9). A soma mistura unidades diferentes (testes unitários, sondas, verificações, passos): usar só como resumo.

## 2. S2 · Segurança, isolamento e permissões (189)

A coluna v10 repete a v9 porque o Worker não mudou; foi reexecutado e deu o mesmo resultado em todos os grupos.

| Grupo | v8 | v9 e v10 | O que cobre |
|---|---|---|---|
| A Autenticação obrigatória, CSRF, cabeçalhos, robustez | 17 | 17 | 401 sem sessão, `Origin`, CSP, corpos inválidos |
| B Login, bloqueio, sessões, palavras-passe, contas | 39 | 39 | |
| C Matriz de permissões | 5 | 7 | 252 sondas (36 rotas × 7 perfis) mais C06/C07 (UX-001: sem `clientes.editar` nunca há 200) |
| D Isolamento por carteira | 58 | 58 | cofre, documentos, pedidos, tarefas, horas, obrigações, clientes |
| E Cofre | 18 | 18 | cifra, reautenticação, tetos, revogação |
| F Portal do cliente | 20 | 28 | v9: F20–F28 (coluna `ultimo_uso`, inatividade 60 min, limite 20 falhas/IP, índices) |
| G Privacidade e fugas | 16 | 16 | |
| H Purga opcional da auditoria | — | 6 | desligada por omissão, mínimo 90 dias, valores inválidos ignorados |
| **Total** | **173** | **189** | |

Diferença 173 → 189: F20 antiga substituída (−1), F20–F28 (+9), C06/C07 (+2), H01–H06 (+6).

## 3. S3 · Migrações e base de dados (36)

v10 = v9 em todos os itens (M01–M11 e P00–P19 reexecutados).

| Item | v8 | v9 e v10 |
|---|---|---|
| Ficheiros de migração | 25 (0001..0026) | 26 (0001..0027) |
| Base nova, integridade e FK após cada migração | OK | OK |
| Tabelas / índices explícitos / chaves estrangeiras | 31 / 31 / 53 | 31 / **33** / 53 |
| Colunas de ligação sem índice à cabeça | 7 | 6 |
| Atualização 0006 → última com dados | OK (19 migrações) | OK (20 migrações), esquema igual ao de uma base nova |
| Reaplicação (informativo; a D1 não reaplica) | 23 falham | 24 falham, 2 idempotentes |
| Consultas analisadas / com varrimento total | 16 / 3 | 17 / **0** |
| Persistência e recuperação P00–P19 | 20/20 | 20/20 |

## 4. S4 · Fluxos (63 passos em 7 cenários)

| Cenário | Passos | Resultado v9 e v10 |
|---|---|---|
| S1 | 6 | OK |
| S2 | 9 | OK |
| S3 | 15 | OK |
| S4 | 9 | OK |
| S5 | 10 | OK |
| S6 | 8 | OK |
| S7 | 6 | OK |

Tamanho das respostas idêntico ao da v8 (N=1 000: `/api/arranque` Admin 562 241 B, `/api/periodo` 1 050 261 B): **INT-02 (paginação) continua aberto**.

Tamanhos v10 = v9 (idênticos byte a byte). Tempos de servidor v10 (N=1 000, p50): `/api/arranque` Admin 29,9 ms, `/api/periodo` Admin 46,1 ms, login 59,4 ms (v9: 23,7, 74,7, 93,2; v8: 27,8, 38,2, 50,5). Variam nos dois sentidos sem alteração do Worker: ruído de CPU, não é regressão nem melhoria. Tempos de servidor: na corrida v9 o login (PBKDF2) subiu de ≈ 51 para 93–113 ms sem alteração de código nem de payload; é ruído de CPU na máquina (processos concorrentes), **não é regressão** e **não é comparável** com a v8. A comparação válida é a S5.

## 5. S5 · A/B dos índices (41 789 linhas de auditoria, mesmo processo)

| Consulta | v8 (até 0026) p50 / p95 ms | v9 (até 0027) p50 / p95 ms |
|---|---|---|
| Listagem de 500 mais recentes | 62,9 / 78,6 | 0,75 / 1,42 |
| Filtro por ação (`LIKE` com prefixo) | 8,9 / 15,9 | 6,4 / 8,3 |
| Contador de revelações do cofre | 3,28 / 5,65 | 0,013 / 0,026 |

Confirma o relatório do DEV. Em SQLite em memória; D1 real **N/V**.

## 6. Bloqueios, abertos e N/V

| Item | Estado |
|---|---|
| INT-01 portões de produção (Cloudflare Access, custódia de chaves, restauro ensaiado, validação RGPD) | Aberto (processo, P1) |
| INT-02 paginação de `/api/arranque` e `/api/periodo` | Aberto (P2) |
| INT-03 auditoria sem índice/purga | **Corrigido e verificado** (índices); purga opcional desligada, retenção por decidir |
| INT-04 portal sem inatividade/limite por IP | **Corrigido e verificado** (ensaio sintético) |
| INT-05, INT-06, INT-07, INT-08, INT-11, INT-12 | Abertos |
| INT-09 documentação | Parcial (README alterado; `AGENTS.md` inexistente) |
| INT-10 ficheiros por versionar | Parcial (0025, 0026, 0027 e testes não rastreados; precisa de commit com aprovação do Luiz) |
| UX-001 (AF2 edita cliente) | API confirmada: 403 sem `clientes.editar`; AF tem a permissão por desenho. Avaliação de interface com a UX QA |
| Cobertura de código | N/V |
| Browser real, LCP/INP/CLS, testes humanos, concorrência | N/V |
| D1/Workers reais, homologação `rd-erp-homolog` | N/V (não acedida) |
| Teste de intrusão externo, prazos legais de retenção | N/V |

Porta 8820 em estado misto (front-end do repositório, hoje v10, sobre Worker v8): não usar como evidência; usar 8821. Detalhe em `candidato.md`.

Decisão de GO, GO CONDICIONAL ou NO-GO: do MASTER e do Luiz. Esta matriz não declara conformidade com o RGPD nem pontuação máxima.

## 6A. 2.ª regressão (v10): divergências e riscos

| Item | Resultado |
|---|---|
| Divergência entre v9 e v10 no meu âmbito (API, permissões, migrações, fluxos) | Nenhuma: 0 diferenças nas 4 suítes |
| `app.js` v10 | Sintaxe validada; carrega na 8821 (7/7 logins e página 200). **Comportamento visual não é coberto por mim** (UX-002, 005, 014, 015, 016, contraste, alvos): é para a UX QA |
| Os 4 testes novos do DEV (`excelencia-002`) | Afirmam o que está no código-fonte; não provam o comportamento no browser |
| `npm run check` demorou 143,9 s (v9: 77,3 s) | Máquina com carga em simultâneo; sem relação com o código |
| 8820 | Continua em estado misto (front-end v10 do repositório, Worker v8). **Não usar.** Usar 8821 |
| Risco de integridade | O manifesto cobre o repositório; a 8821 usa uma cópia congelada com o front-end v10 sobreposto (73/73 ficheiros não-teste iguais ao manifesto). O Worker em memória da 8821 é o v9, igual ao v10 |
| Docs 16, 17, 18 do DEV | Ainda não copiados para o `delta` do manifesto (segundo o DEV); estão no repositório |

## 7. Testes da UX QA (reservado)

Atualizado em 2026-12-20 pela UX QA sobre o candidato 8821 (v9). Testes **automáticos por script no browser** e inspeção visual de capturas; **não são testes humanos**. Detalhe em `06`, `07` e `14`; provas em `evidencias/depois/ux/`.

| # | Teste visual / UX | Resultado v9 |
|---|---|---|
| V1 | Varrimento de 18 rotas, AD, 1280×720 escuro: 1 h1, sem campos sem rótulo, sem overflow | Passou; 4 estados vazios com salto de título |
| V2 | Larguras 1366, 1440, 1536, 1920 (8 rotas): overflow e altura | Sem overflow; Editar cliente com scroll em 1280 e 1366 (falha mantida) |
| V3 | 2560 claro, Painel | Sem overflow; vazio sob coluna esquerda (falha mantida) |
| V4 | Zoom 200% emulado, 12 rotas | Sem overflow; botão de pesquisa partido (falha mantida) |
| V5 | Contraste de texto, 6 rotas × 2 temas | 0 falhas exceto 1 par (4,20:1, 12 px) na Ficha |
| V6 | Portal, entrada a 360/390/768 | Sem overflow; alvo «Iniciar sessão no ERP» 18 px de altura |
| V7 | Fluxo Novo cliente (9 interações) | Passou; erro de validação só nativo (P2) |
| V8 | Fluxo Pedir documentos (3 interações) | Passou |
| V9 | Perfis sem edição (AU/AF2/TC) na UI | **N/V** (login 8821 manual; só AD e SG) |
| V10 | Portal autenticado, 125/150% reais, leitor de ecrã, humano | **N/V** |

### 7.1 Revalidação v10 (UX QA, 2026-12-20, 8821 `v10-dev-excelencia-001-ronda2`)

**Limite principal:** a sessão autenticada da 8821 tinha expirado (401 em `/api/auth/eu`), o Vault só tem logins da origem 8820 e o pedido de takeover não foi repetido. Por isso **nenhum ecrã autenticado foi medido por mim na v10**. Medi só o que é público; o resto assenta nas evidências do DEV (nível D: 8845 sintético, iframes) e **não está confirmado de forma independente**. Provas: `evidencias/depois/ux-v10/`.

| # | Teste | Resultado v10 | Origem |
|---|---|---|---|
| W1 | Login, 1280×720 e 390 (claro): h1, overflow, alvos | 1 h1, 0 saltos, sem overflow; 2 alvos de 18 px (ligações do rodapé) | Medido por mim |
| W2 | Entrada do portal, 1280 e 390 | 1 h1, sem overflow; 1 alvo de 18 px (igual à v9) | Medido por mim |
| W3 | Teclado no login: 9 Tab | 7 paragens úteis, ordem lógica, foco visível em todas (outline 1,6 px ou sombra 2,4 px); o skip link aparece duas vezes no DOM (primeiro e último) | Medido por mim |
| W4 | Submissão vazia no login | Foco no Email, 2 campos `aria-invalid`, mensagem inline por campo; sem resumo | Medido por mim |
| W5 | UX-014/016: Novo cliente vazio, 1280×720 | «Há 7 campos por corrigir», ligações por campo, Guardar visível; sem balão nativo | **DEV (captura vista por mim, não reproduzida)** |
| W6 | UX-002: Guardar a y 712 (1280×720) e 760 (1366×768); página ≈1094 px | Parcial: Guardar visível; scroll mantém-se | DEV (medição) |
| W7 | UX-015 mês 161/175 px; CON-01 5,5:1; UX-008 8 px; UX-005 0 saltos em 18 rotas; alvos 26→3 (1280) e 23→3 (640); pesquisa 44×44 a 640 | Declarados corrigidos/parciais | DEV (medição), **N/V por mim** |
| W8 | Fluxos S1–S7 (63 passos) | Passam (API, Integração QA, 63/63). **Tempos e cliques na interface N/V** na v10 | Integração QA |
| W9 | Perfis AU/AF/AF2/CC/TC; portal autenticado; zoom real; 2560 real; leitor de ecrã | **N/V** | — |

## 8. Como repetir (cópia sintética)

Os scripts em `evidencias/testes/integracao/scripts/` são cópias de referência. Correm a partir da pasta `qa-ensaio` do agente ERP Integration QA (precisam de `base.mjs` e de `../.segredos/ensaio-qa.json`, fora do repositório; as palavras-passe estão só no Vault do OpenBot). A partir dessa pasta:

```
node ex-seguranca.mjs      # 189
node ex-migracoes.mjs      # 36
node ex-fluxos.mjs         # 63 passos
node ex-ab-auditoria.mjs   # A/B de índices
```

`npm run check` corre na pasta `erp` do repositório.

Para não sobrescrever provas anteriores, os scripts aceitam a variável `QA_OUT` (pasta de saída dos JSON); as corridas v10 usaram `QA_OUT=.../integracao/v10/`.

## Fase v10 autenticada (RD-EXCELLENCE-002, base de comparação)

Medição ANTES das correções sobre a v10 preservada (8820, perfil SG, dados sintéticos): ver `Shared/RD-EXCELLENCE-002/ux-v10/MEDICOES-V10.md` (12 operações, atritos F-A…F-N, Etapa 3 parcial) e `medicoes-v10.json`. Atritos novos: Carteira com overflow horizontal a 375 px; histórico do cliente sem validação de pedido nem horas; «Situação do mês» da Carteira contradiz o Mapa; valor por omissão de «Mudar estado para» diferente do estado atual. Perfis AD/AF/AF2/CC/TC/AU e portal autenticado: N/V até desbloqueio de separadores de outro agente. Sem alterações a código.
