# 17 · Correções realizadas (DEV · RD-EXCELLENCE-001)

Nada foi commitado, publicado nem aplicado a produção. Todas as alterações são reversíveis. Ordem: método da missão (problema → referência → reutilização → menor alteração → testes → antes/depois → regressão).

| # | ID | Alteração | Reutiliza | Referência (nível) | Reversão |
|---|---|---|---|---|---|
| 1 | INT-03 | `migrations/0027_indices_auditoria_portal_inatividade.sql`: índices `auditoria(em)` e `auditoria(utilizador,acao,em)` | Padrão de índices das migrações existentes | SQLite query planner, medido (nível D) | `DROP INDEX auditoria_em; DROP INDEX auditoria_util_acao_em;` |
| 2 | INT-03 | `auditoria.purgar()` chamada no `scheduled`; **só age com `AUDITORIA_RETENCAO_DIAS` ≥ 90**; sem variável, nada é apagado | `scheduled` existente | RGPD art. 5.º(1)(e) (prazo legal **não verificado**, por isso opt-in) | não definir a variável |
| 3 | INT-04 | Portal: sessão termina após 60 min sem atividade (`ultimo_uso`, escrita no máximo 1×/min) | Mesmo desenho de `auth.mjs` (equipa, 30 min) | OWASP Session Management Cheat Sheet (B, citado por `11`) | repor `worker/portal.mjs`; coluna ignorada |
| 4 | INT-04 | Portal: 20 falhas em 15 min por IP bloqueiam (429), chave própria `portal-ip` | Tabela `login_falhas_ip` e `MAX_FALHAS_IP` da equipa | idem | idem |
| 5 | A11Y-01/UX-005 | `niveisTitulos()`: nenhum título expõe nível > anterior + 1 (`aria-level`) | `MutationObserver` nativo, sem dependências | WCAG 1.3.1, técnica H42 (nível B, **não reaberto online nesta ronda**) | remover o bloco em `app.js` |
| 6 | INT-09 | README: aplicação real vs. protótipo `src/`, 0027, 337 testes | | | `git checkout README.md` |
| 7 | INT-10 | `.gitignore` da raiz: backups manuais e ensaios locais | | | remover as linhas |
| 8 | Registo | `DECISIONS.md`: decisão proposta (60 min portal, retenção opt-in) | | | |

## Testes novos (`tests/excelencia-001.test.mjs`, 6)
Índices usados (plano de execução), retenção só com variável válida e só apaga o antigo, inatividade do portal (30 min vale, 2 h recusa 401), bloqueio por IP (20 falhas → 429), regra A11Y no código, UX-001 (403 para `au`/`tc1`; Administrativo guarda).

## Não corrigido de propósito (e porquê)
Paginação (contrato novo, risco alto para o ganho já mitigado por gzip), PBKDF2 (exige Worker real), `cofre/utilizadores` (INT-05, comportamento de conveniência), CSP (INT-06, esforço transversal), prazos «por validar» (regra contabilística, decisão do Luiz), rótulos «(antigo)» (decisão do Luiz), visuais P3 (identidade a preservar; mockups com decisão do Luiz pendente), importação de dados e `wrangler.jsonc` (produção).

## Verificação
`npm run check`: tipos OK · **338 testes** (332 + 6 novos) · 0 falhas · build OK. Regressão específica: nenhum dos 332 anteriores alterado. Pendente: Integração QA repetir `ex-seguranca` (173), `ex-migracoes` (36, o esquema passa a 0027), `ex-fluxos` (63); UX QA revalidar títulos no browser.

# Segunda ronda (v10) · correções
Sem commit nem publicação. Só `backoffice/app.js` e `backoffice/styles.css` mais um teste novo; sem mudanças em regras fiscais, cargos, servidor ou dados. Cópia v9 de referência para reverter: `Shared/ERP-v9-candidato/delta` e o MANIFESTO v9.

| # | ID | Alteração | Reversão |
|---|---|---|---|
| 9 | UX-005 | `stateBox` usa sempre `h2` (era `h3` nos compactos); colunas do Kanban de `h3` para `h2`; CSS `.k-col`, `.state-box` ajustado | repor `h3` nas 3 linhas |
| 10 | UX-014 | Ouvinte `invalid` (captura) que impede o balão nativo, cria `.resumo-erros` (`role=alert`, foco, ligações por campo, `aria-invalid`) e limpa ao corrigir. Serve todos os formulários com validação HTML; o servidor continua a validar | apagar o bloco «UX-014» em `app.js` e o CSS `.resumo-erros` |
| 11 | UX-002/015 | Formulário de cliente 1180-1399 px: espaçamentos compactos, mês com 150 px mínimos, barra «Guardar» fixa até 900 px de altura | apagar blocos «UX-002» no fim de `styles.css` |
| 12 | A11Y-02 | Alvos de 24 px em ligações de listas, tabelas, cartões, calendário e caixa de concluir (20 → 24 px) | apagar blocos «A11Y-02» |
| 13 | CON-01 | `.fc-chip .n` com fundo `#0F7766` | apagar a linha |
| 14 | UX-008 | `.quick-bar` com `gap` | apagar |
| 15 | A11Y-04 | Pesquisa só com ícone até 900 px | apagar |
| 16 | UX-009 | Ficha 1180-1399 px: cabeçalho em duas linhas, nome em 1 | apagar |
| 17 | UX-007 | Painel a ≥ 2000 px: máx. 1840 px centrado | apagar |

**Testes novos (`tests/excelencia-002.test.mjs`, 4):** afirmações sobre o fonte para h2, resumo de erros, barra fixa e regras de alvos/contraste/pesquisa/2000 px. O comportamento real foi medido no browser (doc 18). `npm run check`: tipos OK · **342 testes, 0 falhas** (338 + 4) · build OK.

**Não feito e porquê:** regras de prazos (UX-003), cargos «(antigo)» (UX-004) e outras decisões do Luiz; ícone «Editar» da Ficha (A11Y-03) e KPIs desiguais (VIS-03) por falta de medição própria; zoom real, leitor de ecrã e perfis AU/AF/AF2/CC/TC (N/V).

## v11 (RD-EXCELLENCE-002)
- **REV-01** resumo de erros também no login (`montarResumo`).
- **UX-002** cliente novo: essencial em dois grupos e «Mais dados» recolhido (abre sozinho se um opcional for inválido).
- **UX-003** «por validar» separado de «em atraso», com ligação ao Mapa filtrado (`pv=1`); a contagem de atraso não mudou.
- **UX-006** ecrã fora do menu diz «Módulo fora desta versão» em vez de «Sem permissão».
- **UX-010, VIS-03, VIS-04, UX-013, F-A, F-H, F-J** ver matriz v11.
- Testes: 342 → 354 (`tests/excelencia-003.test.mjs`); dois testes antigos ajustados por mudança de estrutura.

## RD-EXCELLENCE-002 v11 final (ronda complementar)
Corrigido nesta ronda: AU sem «Nova tarefa»; TC/AU em «Novo cliente» com mensagem de permissão; F-B (tarefa nova visível e realçada); F-E/F-F (histórico, filtro de auditoria por cliente); autor `pu_…` com nome e «(portal)»; estado vazio do portal explicado sem expor dados; F-M (Acessos sem 403 nem diálogo automático, reautenticação mantida); F-C/F-K/F-L; VIS-06; alvos do cofre; ficheiro nativo; INT-05 (ids), INT-11 (aviso), medição INT-02. Cobertura do layout 1180–1399 reposta (`tests/excelencia-004.test.mjs`). Detalhe por ID: `Shared/RD-EXCELLENCE-002/dev-final/MATRIZ-39-v11-final.md`. Testes: 365 (364 passam, 1 omitido por depender de servidor de ensaio), 0 falhas.
