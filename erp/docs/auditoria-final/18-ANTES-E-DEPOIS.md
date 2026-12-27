# 18 · Antes e depois (DEV · RD-EXCELLENCE-001)

Só incluo o que medi. Evidências em `evidencias/antes/dev`, `evidencias/depois/dev`, `evidencias/performance/dev`. Ambiente local sintético, não D1/Workers/produção.

| Indicador | Antes | Depois | Método |
|---|---|---|---|
| Testes automáticos | 332 | **338** (0 falhas) | `npm run check` (tipos, testes, build OK nos dois momentos) |
| Saltos de nível de título (10 ecrãs) | 3 ecrãs com 1 salto (Kanban, Pedidos, Cofre) | **0** | Browser, `antes/dev/titulos.json` e `depois/dev/titulos.json` |
| Auditoria `ORDER BY em DESC LIMIT 500` (41 789 linhas) | p50 39,10 ms, p95 48,50 ms, SCAN + árvore temporária | p50 **0,64** ms, p95 1,05 ms (≈ 61×) | `performance/dev/auditoria-indices.json` |
| Vigilância de anomalia do cofre (por revelação) | p50 2,76 ms, SCAN | p50 **0,001** ms, SEARCH (índice coberto) | idem |
| Sessão do portal inativa | válida até 8 h | recusada após 60 min sem atividade (401) | teste `excelencia-001` |
| Tentativas falhadas por IP no portal | sem limite | 20 em 15 min → 429 | teste `excelencia-001` |
| Retenção do registo de ações | sem purga | purga opt-in (`AUDITORIA_RETENCAO_DIAS` ≥ 90); desligada por omissão | teste `excelencia-001` |
| Respostas de arranque (300 clientes) | 130 KiB | inalterado; 7 KiB comprimido (medição local) | `payload.json` |
| Cliques / etapas | não medidos por mim | não medidos | N/V (cenários S1–S7 são da Integração/UX QA) |

## Notas propostas (escala 0–10; proposta do DEV, **não é a avaliação independente**)
Só as dimensões em que tenho evidência direta. Todas as outras: **N/V** da minha parte.

| Dimensão | Inicial | Final | Porquê |
|---|---|---|---|
| 01 Arquitetura | 7 | 7 | Servidor modular e autorização no servidor; frontend monolítico (`app.js` 4 977 linhas) e legado `src/`/`server/` não tratados |
| 02 Qualidade do código | 7 | 7 | Mudanças pequenas e testadas; sem refatoração estrutural |
| 03 Manutenibilidade | 6 | 6 | `app.js`/`styles.css` grandes; backups soltos (INT-10 parcial) |
| 06 Base de dados | 7 | 7 | Índice de auditoria resolvido; salto 0007, produção em 0006, 0025–0027 não versionadas, sem paginação |
| 04 Segurança | 7 | 7 | INT-04 corrigido, mas INT-01 (P1 de processo), INT-07 e INT-08 abertos limitam o teto |
| 07 Performance (servidor) | 7 | 7 | Ganho real no registo de ações; resto igual; browser N/V |
| 28 Cobertura de testes | 8 | 8 | 332 → 338; sem E2E automatizado nem testes visuais próprios |
| 13 Acessibilidade (títulos) | N/V | N/V | Corrigi um critério; a nota global é da UX QA |

Não proponho 10/10 em nenhuma dimensão. Nenhuma nota sobe por trabalho não verificado.

## Riscos para a auditoria independente
1. **Reteste obrigatório**: `ex-seguranca` (esperado 173/173), `ex-migracoes` (esperado 36/36; o esquema passa a 0027, a verificação «atualização 0006→0026» deve ser estendida), `ex-fluxos` (63 passos).
2. A coluna `portal_sessoes.ultimo_uso` é nula em sessões anteriores à 0027; o código usa `criado_em` nesses casos (comportamento tratado, mas só testado com sessões novas).
3. 60 min de inatividade no portal é decisão de produto não confirmada pelo Luiz.
4. `aria-level` por observador cobre conteúdo dinâmico mas não foi testado com leitor de ecrã real.
5. Reclassificação de UX-001 assenta em código e testes; a UX QA deve confirmar com um cargo sem `clientes.editar` (ex.: TC) no browser.
6. Alterações não commitadas e misturadas com o trabalho v7/v8 já existente; o delta face à v8 está em `Shared/ERP-v9-candidato/delta`.

# Segunda ronda (v10): antes (v9) e depois
Medido por mim no 8845 (sintético, o meu), com iframes de 1280×720, 1366×768, 1440×900, 1920×1080 e 640×360 para emular 200%. «Antes» = v9 (cópia em `Shared/ERP-v9-candidato`); a medição de 4 rotas «antes» foi feita antes de cada correção.

| Indicador | v9 | v10 |
|---|---|---|
| Testes (`npm run check`) | 338 | **342**, 0 falhas |
| Saltos de título pela etiqueta, estados vazios (Tarefas, Kanban, Pedidos, Cofre) | 4 ecrãs | **0** (18 rotas × 2 larguras) |
| Erros de formulário | só balão nativo | resumo com alerta, foco e ligações (7 erros listados no Novo cliente vazio) |
| Novo cliente 1280×720: «Guardar» (borda inferior) | y ≈ 1099, fora da janela | **y 712**, dentro; 1366×768: 1101 → 760 |
| Campo «Primeiro mês» | 61 px (1280), 67 px (1366) | **161 px**, **175 px** |
| Alvos < 24 px (Painel / Carteira / Mapa / Novo cliente, 1280) | 21 / 11 / 6 / 4 | **0 / 0 / 0 / 0** |
| Alvos < 24 px (18 rotas, 1280 / 640) | N/M (v9) | 3 / 3 |
| Contraste «Em aberto» na Ficha | 4,20:1 | 5,5:1 (calculado), 0 pares em falha no script |
| Atalhos do Painel | 0 px de espaço | 8 px |
| Pesquisa a 640 px | pílula partida | 44×44 só com ícone |
| Título da Ficha a 1280 | 90 px de altura (3 linhas) | 30 px (1 linha) |
| Overflow horizontal (18 rotas × 1280 e 640) | 0 | 0 |

**Limites:** zoom real, leitor de ecrã, 2560 real, perfis AU/AF/AF2/CC/TC, impressão e portal autenticado: N/V. As medições dos «antes» das rotas não listadas fora das 4 acima não foram repetidas na v9. Notas por dimensão: **não alteradas** face ao quadro da 1.ª ronda; a UX QA é quem as atribui.

## v11: antes (v10) e depois (v11), Chrome real, dados sintéticos
|Medida|v10|v11|
|---|---:|---:|
|Novo cliente 1280×720, altura da página|1094 px|720 px|
|Barra lateral 1280×720 (altura total/visível)|726/692|692/692|
|Carteira 375 px, largura da página|509 px|360 px|
|Dispersão do topo dos 5 KPI do Painel|15 px|0 px|
|Selo «por validar» sobre a data|sim|não|
|Login vazio: resumo de erros|não|sim (2 itens)|
Evidências: `Shared/RD-EXCELLENCE-002/dev/evidencias/`.

## RD-EXCELLENCE-002 v11 final (ronda complementar)
Corrigido nesta ronda: AU sem «Nova tarefa»; TC/AU em «Novo cliente» com mensagem de permissão; F-B (tarefa nova visível e realçada); F-E/F-F (histórico, filtro de auditoria por cliente); autor `pu_…` com nome e «(portal)»; estado vazio do portal explicado sem expor dados; F-M (Acessos sem 403 nem diálogo automático, reautenticação mantida); F-C/F-K/F-L; VIS-06; alvos do cofre; ficheiro nativo; INT-05 (ids), INT-11 (aviso), medição INT-02. Cobertura do layout 1180–1399 reposta (`tests/excelencia-004.test.mjs`). Detalhe por ID: `Shared/RD-EXCELLENCE-002/dev-final/MATRIZ-39-v11-final.md`. Testes: 365 (364 passam, 1 omitido por depender de servidor de ensaio), 0 falhas.
