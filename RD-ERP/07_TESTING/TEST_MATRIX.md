Estado: Proposto

# Matriz de testes do Razão Dinâmica ERP

Agente: A11 QA & Risk Engineer. Data: 2026-12-09. Complementa `QA_STRATEGY.md`. Base: `02_REQUIREMENTS/FUNCTIONAL_REQUIREMENTS.md`, `ACCEPTANCE_CRITERIA.md`, `TRACEABILITY_MATRIX.md`, `NON_FUNCTIONAL_REQUIREMENTS.md`, `05_SECURITY_COMPLIANCE/THREAT_MODEL.md`.

## 1. Convenções

- [Proposta] ID de teste `T-<tipo>-<sufixo>`: tipos `DB` (base de dados: RLS, triggers, funções, restrições; PGlite e pgTAP), `UN` (unitário, Vitest), `E2E` (Playwright a 1280 px e 375 px), `PERF` (desempenho em staging), `A11Y` (acessibilidade automática e manual). É a convenção proposta em `TRACEABILITY_MATRIX.md`; o sufixo é o ID do requisito sem o prefixo `FR-` (por exemplo `T-DB-M05-004`) ou, nos não funcionais, o ID completo (por exemplo `T-PERF-NFR-PERF-001`).
- [Proposta] Extensão de dois tipos, para casos que a convenção não cobre: `MIG` (reconciliação de migração de dados) e `SEC` (verificações de segurança e de operação sem lógica de produto: cabeçalhos, segredos, região, ASVS, restauro documental). Se o Luiz preferir manter só os cinco tipos, `MIG` passa a `DB` e `SEC` a `E2E`.
- Um ID por tipo e por requisito; um teste pode ter vários casos (ver os AC). Os IDs desta matriz são planeados: nenhum teste existe ainda [Facto verificado: ainda não há código do ERP].
- Âmbito: todos os 77 requisitos funcionais P0 de `FUNCTIONAL_REQUIREMENTS.md` (secção 2) e todos os 49 não funcionais P0 (secção 3). Os P1 a P3 não entram; ficam para a revisão de cada fase.
- Fases RD-02 a RD-08 [Proposta]: ver `QA_STRATEGY.md` secção 11. Esta matriz usa só RD-02 (fundações), RD-03 (núcleo), RD-04 (motor e mapa), RD-05 (acessos e migração) e RD-08 (operação em produção).
- Coluna «Estado»: Definido (o caso pode ser escrito já a partir do AC); [Por validar] (depende de Excel indisponíveis ou de casos validados por contabilista certificado, CC); [Bloqueado] (sem os ficheiros não é possível definir o caso).
- Riscos: IDs `R-nn` de `THREAT_MODEL.md` secção 5.

## 2. Requisitos funcionais P0 (77)

| FR | Critérios | Testes | Foco | Riscos | Fase | Estado |
|---|---|---|---|---|---|---|
| FR-M01-001 | AC-M01-001.\* | T-DB-M01-001, T-E2E-M01-001 | Contagens por estado só da carteira do utilizador | - | RD-04 | Definido |
| FR-M01-002 | AC-M01-002.\* | T-DB-M01-002, T-UN-M01-002, T-E2E-M01-002 | Atraso derivado na leitura; estado persistido inalterado | R-14 | RD-04 | Definido |
| FR-M01-003 | AC-M01-003.\* | T-DB-M01-003, T-E2E-M01-003 | Filtros por carteira e responsável alteram todos os indicadores | - | RD-04 | Definido |
| FR-M01-010 | AC-M01-010.\* | T-E2E-M01-010 | Clique no indicador abre o mapa com o filtro e o mesmo total | - | RD-04 | Definido |
| FR-M02-001 | AC-M02-001.\* | T-UN-M02-001, T-DB-M02-001, T-E2E-M02-001 | Criação com estado inicial e evento de auditoria | - | RD-03 | Definido |
| FR-M02-002 | AC-M02-002.\* | T-UN-M02-002, T-DB-M02-002 | Conjunto de NIF válidos e inválidos; duplicado entre não arquivados | R-24 | RD-03 | [Por validar] casos por validar por CC |
| FR-M02-003 | AC-M02-003.\* | T-UN-M02-003, T-E2E-M02-003 | CAE principal e secundários, morada e município; formato da CAE por confirmar | - | RD-03 | [Por validar] depende dos Excel |
| FR-M02-004 | AC-M02-004.\* | T-DB-M02-004, T-E2E-M02-004 | Todas as transições de BR-004 a BR-007, permitidas e recusadas | - | RD-03 | [Por validar] depende dos Excel |
| FR-M02-005 | AC-M02-005.\* | T-DB-M02-005, T-E2E-M02-005 | Um só CC ativo (EXCLUDE), mudança aprovada por SG | R-05 | RD-03 | Definido |
| FR-M02-006 | AC-M02-006.\* | T-DB-M02-006 | Serviços do catálogo associados e visíveis ao motor | - | RD-03 | Definido |
| FR-M02-007 | AC-M02-007.\* | T-E2E-M02-007, T-PERF-M02-007 | Pesquisa por NIF e nome, filtros e ordenação em 300 clientes | - | RD-03 | Definido |
| FR-M02-008 | AC-M02-008.\* | T-UN-M02-008, T-E2E-M02-008, T-MIG-M02-008 | Importação com pré-visualização, rejeições, idempotência por NIF | R-23,R-24 | RD-05 | [Bloqueado] depende dos Excel |
| FR-M02-009 | AC-M02-009.\* | T-DB-M02-009, T-E2E-M02-009 | Exportar só com permissão X, registo da exportação, escape de fórmulas | R-11,R-23 | RD-03 | Definido |
| FR-M02-011 | AC-M02-011.\* | T-DB-M02-011 | Histórico de campo com antes e depois e autor | R-15 | RD-03 | Definido |
| FR-M03-001 | AC-M03-001.\* | T-E2E-M03-001, T-PERF-M03-001 | Resumo da ficha só com dados da carteira; abertura em menos de 1,5 s | - | RD-03 | Definido |
| FR-M03-002 | AC-M03-002.\* | T-DB-M03-002, T-E2E-M03-002 | Edição conforme permissão e carteira | R-05 | RD-03 | Definido |
| FR-M03-003 | AC-M03-003.\* | T-DB-M03-003, T-UN-M03-003 | Perfil fiscal sem sobreposição de vigências validadas | - | RD-03 | [Por validar] casos por validar por CC |
| FR-M03-004 | AC-M03-004.\* | T-DB-M03-004 | Perfil não validado não gera obrigações; validação com data e autor | R-14 | RD-03 | [Por validar] casos por validar por CC |
| FR-M03-005 | AC-M03-005.\* | T-UN-M03-005, T-E2E-M03-005 | Validação de formato de email e telefone | - | RD-03 | Definido |
| FR-M03-006 | AC-M03-006.\* | T-DB-M03-006, T-E2E-M03-006 | Separador de obrigações do cliente por período | - | RD-03 | Definido |
| FR-M03-007 | AC-M03-007.\* | T-DB-M03-007, T-E2E-M03-007 | Metadados de acessos visíveis, sem segredos | R-05 | RD-03 | Definido |
| FR-M03-008 | AC-M03-008.\* | T-DB-M03-008, T-E2E-M03-008 | Histórico mostra só eventos do cliente em âmbito | - | RD-03 | Definido |
| FR-M04-001 | AC-M04-001.\* | T-DB-M04-001, T-E2E-M04-001 | Registo de acesso com domínios fechados; lista de plataformas por confirmar | R-01 | RD-05 | [Por validar] depende dos Excel |
| FR-M04-002 | AC-M04-002.\* | T-DB-M04-002 | Teste de CI falha com coluna de nome proibido (senha, password, secret, pin) | R-01,R-06 | RD-05 | Definido |
| FR-M04-003 | AC-M04-003.\* | T-DB-M04-003, T-UN-M04-003 | Só referência externa válida (regex), nunca o segredo | R-06 | RD-05 | [Por validar] casos por validar por CC |
| FR-M04-004 | AC-M04-004.\* | T-DB-M04-004, T-E2E-M04-004 | Pedido recusado sem carteira, sem MFA recente ou sem justificação; sucesso gera evento | R-05,R-08 | RD-05 | Definido |
| FR-M04-011 | AC-M04-011.\* | T-DB-M04-011, T-E2E-M04-011 | Estado a_migrar_para_delegacao acompanhado e filtrável | R-01 | RD-05 | Definido |
| FR-M05-001 | AC-M05-001.\* | T-E2E-M05-001, T-PERF-M05-001 | Linhas por cliente e colunas por obrigação; 300 x 25 interativo em menos de 2 s p95 | - | RD-04 | [Por validar] depende dos Excel |
| FR-M05-002 | AC-M05-002.\* | T-E2E-M05-002, T-A11Y-M05-002 | Cabeçalho e 1.ª coluna fixos a 1280 px e 375 px | - | RD-04 | Definido |
| FR-M05-003 | AC-M05-003.\* | T-E2E-M05-003, T-A11Y-M05-003, T-UN-M05-003 | 10 estados com texto ou ícone, contraste, sem depender só da cor; estados reais do Excel por confirmar | - | RD-04 | [Por validar] depende dos Excel |
| FR-M05-004 | AC-M05-004.\* | T-DB-M05-004, T-UN-M05-004 | Matriz completa de transições (permitidas e recusadas) e papéis | R-14 | RD-04 | Definido |
| FR-M05-005 | AC-M05-005.\* | T-DB-M05-005 | Quatro fases como linhas; estado de fase admissível por fase | R-14 | RD-04 | Definido |
| FR-M05-006 | AC-M05-006.\* | T-UN-M05-006, T-DB-M05-006 | Prazo efetivo = prorrogado, oficial, calculado; atraso legal vs interno | R-14 | RD-04 | Definido |
| FR-M05-007 | AC-M05-007.\* | T-E2E-M05-007, T-PERF-M05-007 | Filtros combinados e pesquisa em menos de 300 ms p95 | - | RD-04 | Definido |
| FR-M05-008 | AC-M05-008.\* | T-E2E-M05-008 | Mostrar, ocultar e reordenar colunas; persistência da vista | - | RD-04 | [Por validar] depende dos Excel |
| FR-M05-009 | AC-M05-009.\* | T-DB-M05-009, T-E2E-M05-009, T-PERF-M05-009 | Lote: válidas aplicadas, recusadas listadas; 100 células em menos de 3 s | R-14 | RD-04 | Definido |
| FR-M05-010 | AC-M05-010.\* | T-DB-M05-010, T-E2E-M05-010 | Duas sessões na mesma célula: segunda recusada com valor atual | R-14 | RD-04 | Definido |
| FR-M05-011 | AC-M05-011.\* | T-DB-M05-011 | Histórico append-only; UPDATE e DELETE recusados a todos os papéis | R-14,R-15 | RD-04 | Definido |
| FR-M05-012 | AC-M05-012.\* | T-DB-M05-012, T-E2E-M05-012 | Submetida exige comprovativo; evidência versionada | R-14 | RD-04 | Definido |
| FR-M05-013 | AC-M05-013.\* | T-DB-M05-013, T-E2E-M05-013 | Progresso exclui as não aplicáveis | - | RD-04 | Definido |
| FR-M05-014 | AC-M05-014.\* | T-E2E-M05-014, T-UN-M05-014 | Export com filtros e colunas; valores com = + - @ escapados; registo da exportação | R-11,R-23 | RD-04 | Definido |
| FR-M05-016 | AC-M05-016.\* | T-DB-M05-016 | Não aplicável só por motor ou CC com motivo; reversão com motivo | R-14 | RD-04 | Definido |
| FR-M05-017 | AC-M05-017.\* | T-DB-M05-017, T-E2E-M05-017 | Bloqueio com categoria, guarda e repõe estado anterior | R-14 | RD-04 | Definido |
| FR-M05-019 | AC-M05-019.\* | T-E2E-M05-019, T-A11Y-M05-019 | Setas, Enter, Escape e Shift na grelha, foco visível | - | RD-04 | Definido |
| FR-M06-001 | AC-M06-001.\* | T-DB-M06-001 | Catálogo de tipos de obrigação; lista real por validar com Excel e CC | - | RD-04 | [Por validar] depende dos Excel |
| FR-M06-002 | AC-M06-002.\* | T-DB-M06-002 | Versão publicada imutável; só encurta vigência ou revoga | R-14 | RD-04 | Definido |
| FR-M06-003 | AC-M06-003.\* | T-UN-M06-003 | Golden: condições sobre o perfil fiscal vigente no período | - | RD-04 | [Por validar] casos por validar por CC |
| FR-M06-004 | AC-M06-004.\* | T-UN-M06-004 | Golden: prazo relativo ao fim do período e data fixa no ano seguinte | - | RD-04 | [Por validar] casos por validar por CC |
| FR-M06-006 | AC-M06-006.\* | T-UN-M06-006 | Prazo interno em dias úteis; precedência cliente, gabinete, regra | - | RD-04 | Definido |
| FR-M06-007 | AC-M06-007.\* | T-UN-M06-007, T-DB-M06-007 | Golden: precedência prorrogação, oficial, calculado; agosto e dia útil seguinte | R-14 | RD-04 | [Por validar] casos por validar por CC |
| FR-M06-008 | AC-M06-008.\* | T-DB-M06-008, T-UN-M06-008 | Prorrogação como exceção; recálculo só das abertas afetadas | R-14 | RD-04 | [Por validar] casos por validar por CC |
| FR-M06-009 | AC-M06-009.\* | T-DB-M06-009 | Só regra publicada gera instâncias | R-14 | RD-04 | Definido |
| FR-M06-010 | AC-M06-010.\* | T-DB-M06-010 | Validador diferente do autor recusado | R-13 | RD-04 | [Por validar] casos por validar por CC |
| FR-M06-011 | AC-M06-011.\* | T-DB-M06-011, T-PERF-M06-011 | Geração idempotente por chave natural; simulação; 300 clientes em menos de 60 s | - | RD-04 | Definido |
| FR-M06-013 | AC-M06-013.\* | T-DB-M06-013, T-UN-M06-013 | Submetidas e Concluídas nunca recalculadas; abertas recalculadas com histórico | R-14 | RD-04 | Definido |
| FR-M06-015 | AC-M06-015.\* | T-UN-M06-015 | Regressão: divergência dos golden bloqueia a publicação | R-14 | RD-04 | [Por validar] casos por validar por CC |
| FR-M06-016 | AC-M06-016.\* | T-DB-M06-016, T-E2E-M06-016 | Ativar ou desativar por cliente com motivo e validação por CC | - | RD-04 | Definido |
| FR-M06-018 | AC-M06-018.\* | T-DB-M06-018 | Fonte (URL e data) obrigatória em versão e em prorrogação | - | RD-04 | Definido |
| FR-M07-001 | AC-M07-001.\* | T-E2E-M07-001, T-UN-M07-001 | Vista mensal e semanal com prazos legais e internos | - | RD-04 | Definido |
| FR-M07-002 | AC-M07-002.\* | T-E2E-M07-002 | Filtros por carteira, responsável e cliente | - | RD-04 | Definido |
| FR-M07-003 | AC-M07-003.\* | T-E2E-M07-003, T-A11Y-M07-003 | Distinção submissão, pagamento, interno sem depender da cor | - | RD-04 | Definido |
| FR-M07-004 | AC-M07-004.\* | T-E2E-M07-004 | Lista de próximos prazos abre o mapa filtrado | - | RD-04 | Definido |
| FR-M17-001 | AC-M17-001.\* | T-DB-M17-001 | Suite atual crm/tests executada em cada fase, sem alterações | - | RD-03 | Definido |
| FR-M18-001 | AC-M18-001.\* | T-DB-M18-001 | Papéis só em tabela protegida; sem escalada por metadata | R-13 | RD-03 | Definido |
| FR-M18-002 | AC-M18-002.\* | T-DB-M18-002 | Uma recusa por cada célula sem acesso da matriz; positivos por papel | R-05,R-13 | RD-03 | Definido |
| FR-M18-003 | AC-M18-003.\* | T-DB-M18-003 | Carteira com datas; fora da carteira não vê | R-05 | RD-03 | Definido |
| FR-M18-004 | AC-M18-004.\* | T-DB-M18-004 | Todas as políticas chamam a função única; teste de CI por política | R-01b,R-13 | RD-03 | Definido |
| FR-M18-005 | AC-M18-005.\* | T-DB-M18-005, T-E2E-M18-005 | Sessão aal1 recusada em todas as tabelas do ERP; enrolamento TOTP | R-03 | RD-03 | Definido |
| FR-M18-007 | AC-M18-007.\* | T-DB-M18-007, T-E2E-M18-007 | Desativação termina sessões de imediato | R-08 | RD-03 | Definido |
| FR-M18-012 | AC-M18-012.\* | T-DB-M18-012 | admin, gestor e pode_editar_leads com o mesmo efeito no M17 | - | RD-03 | Definido |
| FR-M20-001 | AC-M20-001.\* | T-DB-M20-001 | Evento com entidade, ação, antes e depois, autor, data e IP | R-15 | RD-03 | Definido |
| FR-M20-002 | AC-M20-002.\* | T-DB-M20-002 | Rollback da alteração desfaz o evento (mesma transação) | R-15 | RD-03 | Definido |
| FR-M20-003 | AC-M20-003.\* | T-DB-M20-003 | UPDATE e DELETE recusados a anon, authenticated, service_role e AD | R-15 | RD-03 | Definido |
| FR-M20-004 | AC-M20-004.\* | T-DB-M20-004, T-E2E-M20-004 | Revelações, exportações e importações geram evento | R-11 | RD-03 | Definido |
| FR-M20-005 | AC-M20-005.\* | T-E2E-M20-005, T-DB-M20-005 | Filtros e exportação do ecrã de consulta, só para quem tem permissão | - | RD-03 | Definido |
| FR-M22-001 | AC-M22-001.\* | T-DB-M22-001, T-E2E-M22-001 | CRUD de listas configuráveis com permissão e auditoria | - | RD-03 | Definido |
| FR-M22-004 | AC-M22-004.\* | T-DB-M22-004, T-UN-M22-004 | Feriados com fonte alimentam o cálculo de dias úteis | - | RD-04 | [Por validar] casos por validar por CC |

## 3. Requisitos não funcionais P0 (49)

| NFR | Testes | Foco | Fase | Estado |
|---|---|---|---|---|
| NFR-PERF-001 | T-PERF-NFR-PERF-001 | Mapa 300 x 25 interativo em menos de 2,0 s p95 (cache) e 3,5 s (frio) | RD-04 | Definido |
| NFR-PERF-002 | T-PERF-NFR-PERF-002, T-E2E-NFR-PERF-002 | Deslocamento a 60 fps com linhas e colunas virtualizadas | RD-04 | Definido |
| NFR-PERF-003 | T-PERF-NFR-PERF-003 | Filtro e pesquisa no mapa em menos de 300 ms p95 | RD-04 | Definido |
| NFR-PERF-004 | T-PERF-NFR-PERF-004, T-E2E-NFR-PERF-004 | Mudança de estado confirmada em menos de 500 ms p95; reversão otimista em erro | RD-04 | Definido |
| NFR-PERF-005 | T-PERF-NFR-PERF-005 | Lote de 100 células em menos de 3 s p95 com progresso | RD-04 | Definido |
| NFR-PERF-007 | T-PERF-NFR-PERF-007 | Lista de 300 clientes, pesquisa em menos de 300 ms p95 | RD-03 | Definido |
| NFR-PERF-008 | T-PERF-NFR-PERF-008 | Ficha 360, separador Resumo, em menos de 1,5 s p95 | RD-03 | Definido |
| NFR-PERF-009 | T-PERF-NFR-PERF-009, T-DB-NFR-PERF-009 | Geração mensal para 300 clientes em menos de 60 s, idempotente, sem bloquear leituras | RD-04 | Definido |
| NFR-AVL-001 | T-SEC-NFR-AVL-001 | Sondas de disponibilidade em staging; medição real em produção (NFR-OBS-005) | RD-08 | [Por validar] alvo 99,5% é [Proposta] |
| NFR-AVL-002 | T-SEC-NFR-AVL-002 | Verificação documental: calendário sem manutenção nos 3 dias úteis antes de prazos principais | RD-05 | [Por validar] datas dos prazos principais |
| NFR-AVL-003 | T-DB-NFR-AVL-003 | Restauro de backup para projeto separado e medição da perda de dados (RPO) | RD-05 | [Por validar] decisão ADR-011 (PITR) |
| NFR-AVL-004 | T-DB-NFR-AVL-004 | Cronometrar o restauro completo (RTO 8 h) | RD-05 | [Por validar] alvo de 8 h por aprovar |
| NFR-SEC-001 | T-SEC-NFR-SEC-001 | Checklist OWASP ASVS L2 (toda a aplicação) e L3 (M04, M18, M20, funções privilegiadas) | RD-05 | Definido |
| NFR-SEC-002 | T-DB-NFR-SEC-002 | Teste de CI: nenhuma tabela sem RLS e sem política na migration que a cria | RD-02 | Definido |
| NFR-SEC-003 | T-DB-NFR-SEC-003, T-E2E-NFR-SEC-003 | Recusa por cada célula sem acesso da matriz; cruzado entre dois clientes sintéticos no portal | RD-03 | Definido |
| NFR-SEC-004 | T-DB-NFR-SEC-004, T-E2E-NFR-SEC-004 | Política aal2 nas tabelas; reautenticação para revelações e exportações | RD-03 | Definido |
| NFR-SEC-005 | T-SEC-NFR-SEC-005 | Scanner de segredos no repositório e no bundle; nenhuma variável com prefixo público | RD-02 | Definido |
| NFR-SEC-006 | T-DB-NFR-SEC-006 | Teste de CI de colunas com nomes proibidos (BR-035) | RD-02 | Definido |
| NFR-SEC-007 | T-E2E-NFR-SEC-007 | Expiração aos 30 min de inatividade e 12 h máximas; terminação global | RD-03 | Definido |
| NFR-SEC-008 | T-E2E-NFR-SEC-008, T-SEC-NFR-SEC-008 | Cabeçalhos CSP, HSTS, nosniff, Referrer-Policy e frame-ancestors em todas as rotas | RD-02 | Definido |
| NFR-SEC-010 | T-SEC-NFR-SEC-010 | Região UE de base, ficheiros e cópias confirmada na configuração; TLS 1.2 ou superior | RD-02 | Definido |
| NFR-SEC-011 | T-UN-NFR-SEC-011, T-E2E-NFR-SEC-011 | Tipo e tamanho de ficheiro; escape de =, +, -, @ em exportações | RD-04 | Definido |
| NFR-ACC-001 | T-A11Y-NFR-ACC-001 | WCAG 2.2 AA: axe em CI mais revisão manual por fase em todos os ecrãs | RD-03 | Definido |
| NFR-ACC-002 | T-A11Y-NFR-ACC-002, T-E2E-NFR-ACC-002 | Nenhum estado do mapa só por cor | RD-04 | Definido |
| NFR-ACC-003 | T-A11Y-NFR-ACC-003 | Contraste 4,5:1 e 3:1 incluindo as cores de estado sobre o fundo da célula | RD-04 | Definido |
| NFR-ACC-004 | T-A11Y-NFR-ACC-004, T-E2E-NFR-ACC-004 | Operação só por teclado; padrão de grelha acessível no mapa | RD-04 | Definido |
| NFR-ACC-005 | T-A11Y-NFR-ACC-005 | Foco visível e não tapado por cabeçalhos fixos nem painéis | RD-04 | Definido |
| NFR-ACC-006 | T-A11Y-NFR-ACC-006, T-E2E-NFR-ACC-006 | Alternativa sem arrastar para kanban e reordenação de colunas | RD-04 | Definido |
| NFR-ACC-007 | T-A11Y-NFR-ACC-007 | Alvos com pelo menos 24 x 24 px CSS | RD-03 | Definido |
| NFR-ACC-008 | T-A11Y-NFR-ACC-008, T-E2E-NFR-ACC-008 | Login e MFA sem teste cognitivo; colar e gestores de senhas permitidos | RD-03 | Definido |
| NFR-I18N-001 | T-E2E-NFR-I18N-001 | Verificação de texto: PT-PT, sem travessão, em interface, erros, emails e exportações | RD-03 | Definido |
| NFR-I18N-002 | T-UN-NFR-I18N-002 | Datas dd/mm/aaaa, 24 h, fuso Europe/Lisbon (incl. mudança de hora), UTC no armazenamento | RD-03 | Definido |
| NFR-I18N-003 | T-UN-NFR-I18N-003 | Formato 1 234,56 € | RD-03 | Definido |
| NFR-I18N-006 | T-E2E-NFR-I18N-006 | Glossário único em interface, exportações e documentação | RD-04 | Definido |
| NFR-CMP-001 | T-E2E-NFR-CMP-001 | Matriz de browsers: duas últimas versões de Chrome, Edge, Firefox, Safari | RD-04 | Definido |
| NFR-CMP-002 | T-E2E-NFR-CMP-002 | Experiência completa a 1280 px | RD-03 | Definido |
| NFR-CMP-005 | T-E2E-NFR-CMP-005 | Captura e verificação a 375 px e 1280 px em cada alteração visual | RD-03 | Definido |
| NFR-OBS-001 | T-UN-NFR-OBS-001, T-E2E-NFR-OBS-001 | Captura de erros com lista branca de campos; sem dados pessoais nos eventos | RD-02 | Definido |
| NFR-OBS-002 | T-DB-NFR-OBS-002 | Execuções de tarefas agendadas registam início, fim, resultado, contagem; falha gera alerta | RD-04 | Definido |
| NFR-AUD-001 | T-DB-NFR-AUD-001 | Cada tipo de ação listado gera evento de auditoria | RD-03 | Definido |
| NFR-AUD-002 | T-DB-NFR-AUD-002 | Append-only para todos os papéis; cópia imutável fora do fornecedor (P2) | RD-03 | Definido |
| NFR-AUD-003 | T-DB-NFR-AUD-003 | Reconstituir o estado de uma instância numa data a partir do histórico | RD-04 | Definido |
| NFR-AUD-004 | T-DB-NFR-AUD-004 | Hora do servidor da base como única fonte (não confiar na hora do cliente) | RD-03 | Definido |
| NFR-PORT-002 | T-DB-NFR-PORT-002 | Dump lógico e ficheiros restauráveis fora do fornecedor atual | RD-05 | Definido |
| NFR-PORT-003 | T-UN-NFR-PORT-003 | Modelos Excel de importação documentados e validados contra o importador | RD-05 | [Por validar] depende dos Excel |
| NFR-MNT-001 | T-UN-NFR-MNT-001 | TypeScript estrito e tipos gerados do schema sem diferenças em CI | RD-02 | Definido |
| NFR-MNT-002 | T-DB-NFR-MNT-002, T-UN-NFR-MNT-002, T-E2E-NFR-MNT-002 | Cada migration com teste de base de dados; cálculo de prazos unitário; fluxos P0 ponta a ponta | RD-02 | Definido |
| NFR-MNT-003 | T-DB-NFR-MNT-003 | Migrations só pelo CI; deteção de divergência entre repositório e staging | RD-02 | Definido |
| NFR-MNT-004 | T-DB-NFR-MNT-004 | crm/tests verde em cada fase | RD-02 | Definido |

## 4. Riscos P0 do modelo de ameaças

| Risco | Testes que o cobrem | Estado |
|---|---|---|
| R-01 Excel de acessos atual | T-DB-M04-002, T-DB-M04-011, T-MIG-M04-R01 (nenhuma senha migra; cópias do Excel inventariadas e eliminadas; checklist assinada) | [Por validar] depende do Excel e do inventário de cópias |
| R-01b Tabela sem RLS | T-DB-NFR-SEC-002, T-DB-M18-004 | Definido |
| R-02 Isolamento do portal | T-DB-NFR-SEC-003, T-E2E-NFR-SEC-003 (dois clientes sintéticos: leitura, escrita e URL direto) | Definido; o portal (M14) é P2, mas as tabelas `portal_membros` e as políticas de `cliente_id` já justificam o teste de RLS na fase RD-03 |
| R-03 Conta sem MFA | T-DB-M18-005, T-E2E-M18-005, T-DB-NFR-SEC-004 | Definido |
| R-04 Chave service role | T-SEC-NFR-SEC-005 (scanner de segredos e inspeção do bundle) | Definido |
| R-05 Acesso fora da carteira | T-DB-M18-002, T-DB-M18-003, T-DB-M04-004, T-DB-M02-005 | Definido |
| R-06 Armazenamento de segredos | T-DB-M04-002, T-DB-M04-003, T-DB-NFR-SEC-006 | Definido |
| R-08 Offboarding | T-DB-M18-007, T-E2E-M18-007, T-DB-M04-004 | Definido; rotação de senhas fora do ERP: procedimento, sem teste automático |

## 5. Cobertura

- Requisitos funcionais P0 com pelo menos um teste planeado: 77 de 77; todos têm critérios em `ACCEPTANCE_CRITERIA.md` [Facto verificado, por comparação de IDs em 2026-12-09].
- Requisitos não funcionais P0 com pelo menos um teste ou verificação: 49 de 49.
- Riscos P0 do modelo de ameaças com teste: 8 de 8 (R-01 só parcialmente automatizável).
- Estado dos 77 FR: 58 Definido, 11 [Por validar] por casos de CC, 7 [Por validar] por dependência dos Excel, 1 [Bloqueado] (FR-M02-008, importação de clientes).
- Dependência dos Excel (indisponíveis): FR-M02-003 (formato da CAE), FR-M02-004 (estados do cliente), FR-M02-008 (bloqueado), FR-M04-001 (plataformas), FR-M05-001, FR-M05-003 e FR-M05-008 (colunas e estados reais do mapa), FR-M06-001 (catálogo de obrigações), NFR-PORT-003; e os testes de reconciliação de migração (`QA_STRATEGY.md` secção 5), que só se definem com os ficheiros.
- Dependência de contabilista certificado (CC): casos golden de FR-M06-003, -004, -007, -008, -015, e ainda FR-M02-002 (NIF), FR-M03-003, FR-M03-004, FR-M04-003, FR-M06-010 e FR-M22-004. Sem CC disponível, esses testes usam dados sintéticos assinalados e as regras não são publicadas (BR-023).
- Limite: a matriz garante que cada requisito P0 tem teste planeado, não que os casos sejam suficientes; a suficiência revê-se por fase com os critérios de saída.

## Decisões pendentes para o Luiz

1. Aprovar a convenção de IDs (`T-DB`, `T-UN`, `T-E2E`, `T-PERF`, `T-A11Y`) e a extensão `T-MIG` e `T-SEC`.
2. Aprovar a distribuição por fases RD-02 a RD-08 desta matriz (as fases não estão definidas noutros documentos; `QA_STRATEGY.md` secção 11).
3. Indicar o contabilista certificado que valida os casos golden e quando está disponível (condiciona 11 requisitos P0).
4. Disponibilizar (ou confirmar que não existem) os três Excel para desbloquear FR-M02-008 e os testes de reconciliação.
