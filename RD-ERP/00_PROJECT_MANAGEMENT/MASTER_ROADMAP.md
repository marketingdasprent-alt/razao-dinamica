Estado: Proposto

# Roadmap mestre RD-02 a RD-08

Agente: A01 Chief Product Architect. Data: 2026-12-09. Operação RD-01.

Base: fases F0 a F4 de `02_REQUIREMENTS/PRODUCT_REQUIREMENTS_DOCUMENT.md` secção 5 (que antecipa o M04 por referência para a F1) e `03_ARCHITECTURE/ARCHITECTURE_PROPOSAL.md` secção 7. Prioridade absoluta: substituir os três processos Excel (acessos, controlo de clientes, mapa mensal), segundo o briefing [Decisão aprovada].

Todo o conteúdo deste roadmap é [Proposta]. As estimativas são [Hipótese]: unidade semana-pessoa de trabalho de programação, assumindo 1 programador sénior full-stack com Supabase e React, mais 0,3 de desenho e testes, mais 0,1 a 0,2 de um CC para validação. Não incluem jurista, teste de intrusão, licenças nem tempo de espera por decisões. Pressupostos completos em `EXECUTIVE_SUMMARY.md` secção 13.

## 1. Visão geral

| Operação | Fase de produto | Âmbito | Estimativa [Hipótese] (semanas-pessoa) | Depende de |
|---|---|---|---|---|
| RD-02 | Validação e fundações (F0) | Desbloquear dados e decisões; G1; repositório, CI, staging, baseline do schema | 3 a 4 | DR-01, DR-07, DR-17 a DR-19, DR-31, DR-32 |
| RD-03 | F1 parte 1: núcleo | M02, M03 parcial, M18, M20, M01 mínimo, MFA, importação de clientes | 6 a 8 | RD-02 |
| RD-04 | F1 parte 2: obrigações | M06, M05, M07, S27 (catálogo e regras) | 8 a 12 | RD-03, DR-07, DR-08 |
| RD-05 | F1 parte 3: acessos e cutover | M04 por referência, migração, corrida paralela, retirada dos três Excel | 4 a 6 | RD-04, DR-25, DR-29 |
| RD-06 | F2: operação | M08, M09, M12, M13, M17 conversão, M10, M19 base, M21 email | 10 a 14 | RD-05 |
| RD-07 | F3: financeiro e portal | M11, M15, M16, M14 | 12 a 16 | RD-06, AIPD (DR-29), teste de intrusão |
| RD-08 | F4: integrações e otimização | M21 por fornecedor ou autorização, relatórios agendados, P3 | 6 a 10 | RD-07 |
| Total | | | 49 a 70 | |

MVP (RD-02 a RD-05): 21 a 30 semanas-pessoa [Hipótese].

## 2. RD-02 Validação e fundações

- Objetivo: tirar do caminho os bloqueios reais e preparar a base técnica sem alterar o CRM.
- Tarefas:
  1. [P0] Obter os três Excel e os mockups (DR-01); correr `audit_excel.py`; preencher `EXCEL_AUDIT.md`, `EXCEL_FIELD_MAPPING.md`, `DATA_QUALITY_REPORT.md`.
  2. [P0] Designar o CC e o SLA de validação (DR-07).
  3. [P0] Realizar o portão G1: demos de 2 ou 3 soluções com dados sintéticos contra os P0 de M04 a M07 (DR-32).
  4. [P0] Decidir alojamento, plano e região Supabase, repositório e stack (DR-17 a DR-19).
  5. [P0] F0 do ARCHITECTURE_PROPOSAL: repositório, `supabase init`, baseline com `supabase db pull`, projeto de staging, CI (typecheck, testes PGlite, `db push` para staging), AGENTS.md.
  6. [P1] Entrevistas por papel (guião em `PROCESS_MAPPING.md` secção 6) e validação de personas e estados (DR-06, DR-14).
  7. [P1] Rever o PRD, o EXECUTIVE_SUMMARY e as estimativas com o que aprender.
- Entregáveis: Excel auditados; decisões bloqueantes respondidas; relatório G1; staging e CI a verde; ADR atualizados para Confirmado ou rejeitados.
- Critério de entrada: este conjunto de documentos RD-01 e a revisão independente lidos pelo Luiz.
- Critério de saída: DR-01, DR-07, DR-17, DR-18, DR-19, DR-31, DR-32 respondidas; testes atuais de `crm/tests` passam em CI sem alterações; decisão construir ou comprar registada.
- Testes obrigatórios: suite do CRM atual em CI; verificação de que a baseline do schema é idêntica à produção.
- Riscos: RK-01, RK-02, RK-12, RK-14, RK-16.

## 3. RD-03 F1 parte 1: núcleo

- Objetivo: clientes, equipa, permissões e auditoria em produção, com o CRM intacto.
- Tarefas:
  1. [P0] Modelo de dados do núcleo e RLS (DR-20), `organizacao_id` desde a primeira migration, incluindo teste de CI de tabelas sem RLS.
  2. [P0] M02 e S04, S05 (NIF validado, duplicados, estados, carteira, serviços); importação Excel idempotente por NIF (depende de DR-01).
  3. [P0] M18, S22, S23: papéis, carteiras, acessos temporários, MFA obrigatório (DR-26), S01, S02 com convite em vez de senha temporária (DR-24).
  4. [P0] M20 e S25: auditoria append-only.
  5. [P0] S06 ficha parcial; S03 dashboard mínimo.
  6. [P1] Estados de sistema (loading, vazio, erro, sem permissões, sessão expirada) nos ecrãs entregues.
- Entregáveis: S01 a S06, S22, S23, S25 funcionais; importação ensaiada em staging com dados sintéticos; matriz de acessos implementada.
- Critério de entrada: RD-02 concluída; DR-27 respondida.
- Critério de saída: critérios de aceitação P0 de M02, M18, M20 verdes; papéis `admin` e `gestor` com o mesmo efeito de hoje; navegação por teclado e foco visível; verificação a 375 px e 1280 px.
- Testes obrigatórios: pgTAP e PGlite para RLS e permissões (testes negativos por papel); Playwright dos fluxos de login, MFA e criação de cliente; acessibilidade (WCAG, ver `NON_FUNCTIONAL_REQUIREMENTS.md`).
- Riscos: R-01b, R-03, R-05, R-13, R-18, R-23, RK-17.

## 4. RD-04 F1 parte 2: motor e mapa mensal

- Objetivo: o mapa mensal (o segundo processo Excel e o mais importante) a funcionar com regras validadas.
- Tarefas:
  1. [P0] Catálogo de obrigações e regras versionadas com vigência (M06), a começar por IVA, salários e SS; simulação antes de publicar; publicação só após validação do CC.
  2. [P0] Geração mensal idempotente (cron, funções SQL, fuso `Europe/Lisbon`).
  3. [P0] M05 e S08, S09: grelha com cabeçalhos fixos, filtros, pesquisa, seleção múltipla, lote, estados, histórico, evidências (FR-M05-012), teclado (FR-M05-019), export Excel.
  4. [P0] M07 e S10 calendário; S27 configurações com prorrogações e feriados.
  5. [P1] Vistas guardadas, vista anual, indicadores do dashboard ligados ao mapa.
- Entregáveis: motor com regras validadas pelo CC; S08, S09, S10, S27; casos de teste de datas do CC.
- Critério de entrada: RD-03 concluída; DR-07 e DR-08 respondidas; ficheiro do mapa mensal auditado (ou decisão explícita de avançar sem ele, registada no DECISION_REGISTER).
- Critério de saída: 0 divergências entre datas calculadas e datas oficiais AT do ano de referência (OBJ-08); desempenho do mapa nos alvos NFR-PERF no volume de referência (300 clientes x 25 colunas) em staging; todas as instâncias "Submetida" com evidência (BR-016).
- Testes obrigatórios: testes de datas do motor (incluindo fuso e feriados); testes de transição de estados no servidor; teste de carga do mapa; Playwright do fluxo preparar, rever, submeter, concluir; teste de segregação de funções (DR-28).
- Riscos: RK-03, RK-04, RK-05, RK-06, RK-10, R-14.

## 5. RD-05 F1 parte 3: acessos, migração e cutover

- Objetivo: retirar os três Excel de uso operacional (OBJ-01) e eliminar o Excel de acessos.
- Tarefas:
  1. [P0] M04 por referência: metadados de acessos, fluxo de revelação com justificação e registo, nenhum segredo na base (teste automático FR-M04-002); S07.
  2. [P0] Decisão e configuração do gestor de palavras-passe externo, se aprovado (DR-25); plano de saída do Excel de acessos com data limite.
  3. [P0] Migração em fases: extração, staging, transformação, carga, validação por amostragem (`MIGRATION_STRATEGY.md`).
  4. [P0] Corrida paralela com comparação semanal e janela de rollback (DR-04); cutover.
  5. [P1] AIPD do M04; teste de intrusão externo antes de abrir o cofre (DR-26, DR-29).
  6. [P1] Formação da equipa.
- Entregáveis: S07 funcional; relatório de qualidade de dados real; relatório da corrida paralela; Excel de acessos eliminado e registado; rotação das senhas dos clientes.
- Critério de entrada: RD-04 concluída; DR-25 e DR-29 respondidas; DR-02 e DR-03 respondidas.
- Critério de saída: OBJ-01 e OBJ-02 cumpridos (0 ficheiros Excel operacionais; 0 segredos no ERP); critérios de aceitação da migração da secção 8 de `MIGRATION_STRATEGY.md`.
- Testes obrigatórios: teste automático de ausência de segredos no schema; validação de migração por amostragem com dupla verificação; teste de reposição de backup; teste de offboarding de utilizador (revogação e rotação).
- Riscos: R-01, R-05, R-06, R-08, R-24, RK-07, RK-08, RK-09, RK-11, RK-19.

## 6. RD-06 F2: operação

- Objetivo: ciclo mensal completo dentro do ERP.
- Tarefas: [P1] M08 tarefas (S11 a S13); [P1] M09 fecho mensal (S14); [P1] M12 documentos (S17) e M13 pedidos (S18); [P1] M17 conversão de lead (S21, DR-23); [P1] M10 contratos (S15); [P2] M19 relatórios base (S24); [P2] M21 email e outbox (S26, DR-22).
- Entregáveis: S11 a S15, S17, S18, S21 (conversão), S24, S26.
- Critério de entrada: RD-05 concluída e MVP em uso estável durante o período acordado.
- Critério de saída: critérios de aceitação P1 destes módulos verdes; fecho mensal com reabertura controlada (DR-28); lembretes dentro dos limites (DR-11).
- Testes obrigatórios: reconciliação do fecho; testes de upload (tipos, tamanho, URLs curtas; R-09, R-17); idempotência da conversão de lead; limites de email.
- Riscos: R-09, R-17, R-19, RK-06, RK-20.

## 7. RD-07 F3: financeiro e portal

- Objetivo: honorários, horas, rentabilidade e colaboração com o cliente, sem emissão fiscal.
- Tarefas: [P2] M11 (S16) apenas com referências ao software certificado; [P2] M15 (S19); [P2] M16 (S20), sujeito à decisão sobre indicadores individuais (DR-30); [P2] M14 portal (S28 a S32) com isolamento total entre clientes.
- Entregáveis: S16, S19, S20, S28 a S32; AIPD concluída; relatório de teste de intrusão.
- Critério de entrada: RD-06 concluída; AIPD aprovada para M12 a M16; DR-30 respondida.
- Critério de saída: testes negativos de isolamento por tenant em CI a verde; nenhuma funcionalidade emite fatura; teste de intrusão sem achados críticos em aberto.
- Testes obrigatórios: isolamento do portal (R-02, R-16); testes de exportação e permissões `exportar` (R-11); verificação de que o ERP não emite documentos fiscais.
- Riscos: R-02, R-11, R-16, RK-19.

## 8. RD-08 F4: integrações e otimização

- Objetivo: reduzir trabalho manual, apenas onde a integração for viável.
- Tarefas: [P3] M21 integrações classificadas (Confirmada, Tecnicamente possível por validar, Dependente de autorização, Dependente de fornecedor, Indisponível, Fora do âmbito inicial); automação de submissão AT e SS só por compra; [P2] relatórios agendados; [P3] indicador de risco de incumprimento (FR-M01-009).
- Entregáveis: integrações aprovadas; relatórios agendados.
- Critério de entrada: RD-07 concluída; classificação das integrações revalidada com fontes atuais.
- Critério de saída: cada integração ativa com assinatura, âmbito mínimo e registo (R-19).
- Testes obrigatórios: testes de contrato com fornecedor; autenticação de webhooks; simulação de falha do fornecedor.
- Riscos: R-19, RK-23.

## 9. Pontos de decisão (portões)

| Portão | Quando | Pergunta | Quem decide |
|---|---|---|---|
| G0 | Fim de RD-01 | Aprovar este conjunto e responder às decisões bloqueantes | Luiz |
| G1 | Em RD-02 | Comprar, ou construir M05 e M06? | Luiz, com parecer do CC |
| G2 | Fim de RD-04 | O mapa e as regras estão validados pelo CC para produção? | CC e Luiz |
| G3 | Fim de RD-05 | Cutover e eliminação dos Excel | Luiz |
| G4 | Antes de RD-07 | AIPD e teste de intrusão do portal aprovados | Luiz e jurista |
