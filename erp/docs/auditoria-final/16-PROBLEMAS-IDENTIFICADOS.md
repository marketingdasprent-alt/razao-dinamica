# 16 · Problemas identificados (consolidado DEV)

Fontes: 06 (UX), 07 (visual), 14 (acessibilidade), 11 (segurança), 10 (BD), 04/05 (benchmarking) e a minha verificação. IDs originais mantidos; sobreposições fundidas. Todos com evidência de nível D (observação interna) salvo indicação. Estado a 2026-12-20, depois das minhas correções. **Reteste independente pendente (Integração QA e UX QA).**

**Totais após a 2.ª ronda (v10): 38 itens únicos = 0 P0 · 2 P1 · 14 P2 · 22 P3. Corrigidos 9 · parciais 6 · reclassificados (não-defeito) 2 · abertos 21.** Conta auditável na secção «Segunda ronda» no fim. (Após a 1.ª ronda, v9: 34 itens, 3 corrigidos.)

## P1
| ID | Módulo / ecrã | Estado | Nota |
|---|---|---|---|
| UX-001 | Clientes / editar cliente | **Reclassificado, fechado como defeito** | Não reproduzido como falha de permissão: o servidor devolve 403 para cargos sem `clientes.editar` (au, tc1 testados) e a interface já fecha o formulário (`formularioCliente`, `app.js`). O perfil AF2 («Administrativo») **tem** `clientes.editar` por definição do cargo (`permissoes.mjs`), logo guardar é o comportamento esperado. O rótulo «sem edição» do ensaio estava errado. Teste permanente em `tests/excelencia-001.test.mjs`. Se o Luiz quiser um Administrativo sem edição, cria-se um cargo (já suportado) |
| INT-01 | Produção | Aberto (processo) | Portões de produção: Cloudflare Access, custódia de `CHAVE_COFRE`/`PEPPER`, restauro real, RGPD, D1 em 0006 |

## P2
| ID | Descrição | Estado | Ficheiros / nota |
|---|---|---|---|
| A11Y-01 = UX-005 | Salto de nível de título (Kanban, Pedidos, Cofre) | **Corrigido na v10** (v9 só tinha aria-level; ver 2.ª ronda) | `backoffice/app.js`; medição 3 → 0 saltos em 10 ecrãs |
| INT-03 | Auditoria sem índice nem purga | **Corrigido** (índices + retenção opt-in) | `migrations/0027`, `worker/auditoria.mjs`; 39,1 → 0,64 ms |
| INT-04 | Portal sem inatividade nem limite por IP | **Corrigido** (60 min e 20 falhas/15 min por IP); valor de 60 min proposto, a confirmar | `worker/portal.mjs`, 0027 |
| INT-02 | Sem paginação em `/arranque` e `/periodo` | Aberto (mitigação: gzip ≈ 5 % do tamanho, medido localmente) | contrato cliente/servidor |
| INT-07 | PBKDF2 a 100 000 | Aberto | exige teste de CPU em Worker real |
| INT-08 | `wrangler.jsonc` com R2 e sem `ARMAZENAMENTO=supabase` | Aberto, decisão do Luiz | não toquei na configuração de produção |
| INT-10 | Migrações 0025/0026/0027 e 5 testes CRM sem versionamento; backups soltos | Parcial: `.gitignore` atualizado; **commit só com aprovação do Luiz** | `.gitignore` |
| UX-002 = VIS-10 | Editar cliente a 1280×720: «Guardar» fora da dobra, mês cortado | **Parcial na v10** (ver 2.ª ronda); v9: aberto (limitação conhecida abaixo de 1400 px) | `app.js` `formularioCliente`, CSS |
| UX-003 | «Em atraso 0 · 3 com prazo por validar» | Aberto, **decisão do Luiz** sobre a regra de prazos (não alterar regra contabilística por suposição) | |
| UX-004 = VIS-11 | Cargos «(antigo)» | Aberto, decisão do Luiz (cargo das contas antigas) | `permissoes.mjs`, migração 0017 |
| UX-006 | Fecho mensal «Sem permissão» para Administrador | Não é defeito: módulo oculto por desenho em modo real (`MODULOS_OCULTOS`); o texto de recusa pode confundir (P3) | |
| UX-007 = VIS-01 | Painel a 2560 px sem largura máxima | **Parcial na v10** (limite 1840 px a ≥ 2000 px); v9: aberto (decisão visual: `.content.wide`) | `styles.css` |
| BM-P2 | Filtros no hash, seleção múltipla na Carteira, aviso de duplicado e rejeição com motivo em documentos (benchmarking 04) | Aberto, melhorias, decisões do Luiz | |

## P3 (resumo)
UX-008, UX-009 = VIS-07, UX-010 = VIS-08, UX-011, UX-012, UX-013 = A11Y-02, A11Y-03, A11Y-04 = VIS-09, VIS-02..VIS-06, INT-05, INT-06, INT-09 (README **corrigido**; `RGPD.md` e `INDICE.md` por rever com o Luiz), INT-11, INT-12, BM-P3 (grupos vazios, confirmações, exportação do cofre). Todos abertos exceto o README.

## Limitação desta tabela
Não repeti cada reprodução visual dos achados de UX/Visual; confiei nas capturas do UX QA (`evidencias/antes/ux`). Os corrigidos foram reproduzidos e medidos por mim.

## Segunda ronda (v10) · estado por ID e contagem auditável
Origem: revisão independente da v9 (UX QA, mensagem 1106; Integração QA, 1099). Novos itens da revisão: **UX-014** (= A11Y-05, P2), **UX-015** (= VIS-13, P3), **UX-016** (= VIS-12, P3) e **CON-01** (contraste 4,20:1 na Ficha, P3; sem ID próprio na revisão, atribuído aqui). Total 34 + 4 = **38**.

| ID | Sev. | Estado v10 | Evidência (DEV, nível D, 8845 sintético, iframes 1280×720 etc.) |
|---|---|---|---|
| UX-005 = A11Y-01 | P2 | **Corrigido (reaberto e refechado)**: a v9 só corrigia `aria-level`; a v10 corrige as etiquetas (`h2` nos estados vazios e nas colunas do Kanban) | 0 saltos pela etiqueta em 6 ecrãs que a revisão apontou e 0 em 18 rotas × 1280 e 640 |
| UX-014 = A11Y-05 | P2 | **Corrigido**: resumo de erros com alerta, foco, ligações e `aria-invalid` | Novo cliente vazio: «Há 7 campos por corrigir», foco no resumo; captura em `evidencias/depois/dev/` |
| UX-016 = VIS-12 | P3 | **Corrigido** (sem balão nativo) | idem |
| UX-015 = VIS-13 | P3 | **Corrigido**: «Primeiro mês» 61 → 161 px a 1280, 175 px a 1366 | medição |
| CON-01 | P3 | **Corrigido**: contador «Em aberto» da Ficha 4,20 → 5,5:1 | script de contraste: 0 pares em falha na Ficha |
| UX-008 = VIS-02 | P3 | **Corrigido**: atalhos do Painel com 8 px entre botões (era 0) | medição |
| A11Y-04 = VIS-09 | P3 | **Corrigido (emulado)**: pesquisa 44×44 só com ícone até 900 px, «Ctrl K» oculto | 640×360; zoom real N/V |
| UX-002 = VIS-10 | P2 | **Parcial**: «Guardar» sempre visível (barra fixa) e mês legível; a página continua com scroll (≈1094 px de altura para 720) | 1280×720 e 1366×768: Guardar a y 712 e 760, dentro da janela |
| UX-009 = VIS-07 | P3 | **Parcial**: nome do cliente numa linha (90 → 30 px de altura de título a 1280); avatares, ícone «Editar» e colunas desiguais não tratados | medição |
| UX-013 = A11Y-02 | P3 | **Parcial**: alvos < 24 px 26 → 3 a 1280 e 23 → 3 a 640 (18 rotas); restam 3 | medição |
| UX-007 = VIS-01 | P2 | **Parcial**: Painel limitado a 1840 px centrado a ≥ 2000 px; o vazio sob a coluna esquerda diminui mas **não** foi medido a 2544 real | captura iframe escalada; N/V |

Contagem: Corrigidos 9 (UX-005, UX-014, UX-016, UX-015, CON-01, UX-008, A11Y-04, INT-03, INT-04) · Parciais 6 (UX-002, UX-009, UX-013, UX-007, INT-09, INT-10) · Reclassificados 2 (UX-001, UX-006) · Abertos 21 · Total 38. **Retestes que a revisão independente deve fazer:** todos os «Corrigido» e «Parcial» acima no 8821/v10, com zoom real, leitor de ecrã e perfis AU/AF/AF2/CC/TC (não testados por mim).

## v11 (RD-EXCELLENCE-002): estado das 39 ocorrências
Resumo: 6 corrigidas (UX-002, UX-006, UX-010, VIS-03, VIS-04, REV-01), 8 parciais, 9 retestadas, 3 bloqueadas (INT-01, INT-07, INT-08), 13 abertas. Detalhe, medições e limites por ID em `Shared/RD-EXCELLENCE-002/dev/MATRIZ-39-v11.md`. Novas fricções corrigidas: F-A (estado por omissão), F-H (selo sobre a data), F-J (Carteira a 375 px). Nenhuma ocorrência nova de gravidade P0 ou P1.

## RD-EXCELLENCE-002 v11 final (ronda complementar)
Corrigido nesta ronda: AU sem «Nova tarefa»; TC/AU em «Novo cliente» com mensagem de permissão; F-B (tarefa nova visível e realçada); F-E/F-F (histórico, filtro de auditoria por cliente); autor `pu_…` com nome e «(portal)»; estado vazio do portal explicado sem expor dados; F-M (Acessos sem 403 nem diálogo automático, reautenticação mantida); F-C/F-K/F-L; VIS-06; alvos do cofre; ficheiro nativo; INT-05 (ids), INT-11 (aviso), medição INT-02. Cobertura do layout 1180–1399 reposta (`tests/excelencia-004.test.mjs`). Detalhe por ID: `Shared/RD-EXCELLENCE-002/dev-final/MATRIZ-39-v11-final.md`. Testes: 365 (364 passam, 1 omitido por depender de servidor de ensaio), 0 falhas.
