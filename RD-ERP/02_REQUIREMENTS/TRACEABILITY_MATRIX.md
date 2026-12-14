Estado: Proposto

# Matriz de rastreabilidade

Agente: A01 Chief Product Architect. Data: 2026-12-09.

Cadeia: Necessidade → FR → BR → US → AC → Módulo → Ecrã → Teste.

Notas:
- **Necessidades** de três origens: perguntas do brief (Q01 a Q09, da secção "Missão" de `00_PROJECT_MANAGEMENT/RD-01_BRIEF.md`), processos P01 a P11 (`01_DISCOVERY/PROCESS_MAPPING.md`) e campos Excel hipotéticos (`08_DATA_MIGRATION/EXCEL_FIELD_MAPPING.md`, todos [Hipótese] porque os ficheiros não foram vistos).
- **Ecrãs** S01 a S32: lista oficial do responsável em `00_PROJECT_MANAGEMENT/RD-01_BRIEF.md`, secção "Lista oficial dos 32 ecrãs". Funções sem ecrã próprio na lista oficial estão atribuídas ao ecrã que as acolhe (correspondência em `PRODUCT_REQUIREMENTS_DOCUMENT.md` secção 10): motor de obrigações em S27, importação Excel em S04, carteiras em S22, acessos temporários em S23, ação em lote e vistas em S08.
- **AC**: indica-se o prefixo do FR (por exemplo `AC-M05-004.*` significa todos os critérios desse FR).
- **Testes** [Proposta], tipos de ADR-009: `T-DB` testes de base de dados (PGlite ou pgTAP, políticas, triggers, funções); `T-UN` testes unitários (Vitest, cálculo de prazos e validações); `T-E2E` ponta a ponta (Playwright, a 1280 px e 375 px); `T-PERF` desempenho em staging; `T-A11Y` acessibilidade automática e manual. O sufixo segue o FR.

## 1. Perguntas do brief (centro de controlo operacional)

| Necessidade | FR | BR | US | AC | Módulo | Ecrã | Teste |
|---|---|---|---|---|---|---|---|
| Q01 Que clientes estão ativos? | FR-M02-004, FR-M02-007, FR-M01-004 | BR-004, BR-005, BR-007 | US-038, US-062, US-003 | AC-M02-004.\*, AC-M02-007.\*, AC-M01-004.\* | M02, M01 | S03, S04 | T-DB-M02-004, T-E2E-M02-007 |
| Q02 Qual o enquadramento fiscal de cada cliente? | FR-M03-003, FR-M03-004 | BR-028 | US-020 | AC-M03-003.\*, AC-M03-004.\* | M03, M06 | S06 | T-DB-M03-003, T-E2E-M03-004 |
| Q03 Que obrigações se aplicam e em que estado estão? | FR-M06-003, FR-M06-011, FR-M05-001, FR-M05-003, FR-M05-005, FR-M01-001 | BR-012, BR-013, BR-023, BR-042 | US-001, US-036, US-040 | AC-M06-003.\*, AC-M06-011.\*, AC-M05-001.\*, AC-M05-003.\*, AC-M05-005.\*, AC-M01-001.\* | M05, M06, M01 | S03, S08, S09 | T-DB-M06-011, T-UN-M06-003, T-PERF-M05-001, T-A11Y-M05-003 |
| Q04 Quem é responsável? | FR-M02-005, FR-M18-003, FR-M01-005 | BR-009, BR-010 | US-005, US-004 | AC-M02-005.\*, AC-M18-003.\*, AC-M01-005.\* | M02, M18, M01 | S03, S06, S22, S23 | T-DB-M18-003, T-DB-M02-005 |
| Q05 Que documentos estão em falta? | FR-M13-001, FR-M13-004, FR-M01-008 (P2), FR-M05-021 (P2) | BR-029 | US-050 | AC-M13-001.\*, AC-M13-004.\* | M13, M01, M05 | S03, S18 | T-E2E-M13-001 |
| Q06 Que honorários estão por receber? | FR-M11-003 (P2), FR-M11-004 (P2), FR-M01-006 (P2) | BR-030 | US-009 | (P2, sem AC nesta versão) | M11, M01 | S03, S16 | T-DB-M11-003 |
| Q07 Qual a rentabilidade? | FR-M16-001 (P2), FR-M01-007 (P2) | (a definir) | US-010 | (P2, sem AC nesta versão) | M16 | S19, S20 | T-UN-M16-001 |
| Q08 Qual a carga da equipa? | FR-M01-005, FR-M08-006 (P2) | BR-009 | US-004 | AC-M01-005.\* | M01, M08 | S03, S11, S12, S13 | T-E2E-M01-005 |
| Q09 Que riscos de incumprimento existem? | FR-M01-002, FR-M05-006, FR-M01-009 (P3) | BR-020, BR-027 | US-001, US-042 | AC-M01-002.\*, AC-M05-006.\* | M01, M05 | S03, S08 | T-DB-M05-006, T-UN-M05-006 |

## 2. Processos P01 a P11

| Necessidade | FR | BR | US | AC | Módulo | Ecrã | Teste |
|---|---|---|---|---|---|---|---|
| P01 Onboarding: criar cliente sem duplicados | FR-M02-001, FR-M02-002, FR-M02-012 | BR-001, BR-002, BR-003 | US-060 | AC-M02-001.\*, AC-M02-002.\*, AC-M02-012.\* | M02 | S05 | T-UN-M02-002, T-DB-M02-002 |
| P01 Onboarding: conversão de lead ganho | FR-M17-002, FR-M17-004, FR-M17-005 | BR-008 | US-110 | AC-M17-002.\*, AC-M17-004.\*, AC-M17-005.\* | M17, M02 | S21 | T-DB-M17-002, T-E2E-M17-002 |
| P01 Onboarding: checklist e ativação | FR-M17-003, FR-M08-008, FR-M02-004 | BR-004, BR-005, BR-041 | US-111, US-038 | AC-M17-003.\*, AC-M08-008.\*, AC-M02-004.\* | M17, M08, M02 | S06, S11, S12, S13 | T-DB-M02-004 |
| P01 Onboarding: enquadramento validado e obrigações propostas | FR-M03-003, FR-M03-004, FR-M06-012 | BR-028, BR-023 | US-020, US-023 | AC-M03-003.\*, AC-M03-004.\*, AC-M06-012.\* | M03, M06 | S06, S27 | T-DB-M03-004, T-E2E-M06-012 |
| P02 Recolha documental | FR-M13-001, FR-M13-004, FR-M12-001, FR-M12-004 | BR-029, BR-043 | US-050, US-120 | AC-M13-\*, AC-M12-001.\*, AC-M12-004.\* | M13, M12 | S17, S18 | T-DB-M12-001, T-E2E-M13-001 |
| P03 Lançamento e classificação (estado por cliente e período) | FR-M05-004, FR-M08-007 | BR-013, BR-014 | US-041, US-049 | AC-M05-004.\*, AC-M08-007.\* | M05, M08 | S08, S11, S12, S13 | T-DB-M05-004 |
| P04 Reconciliação bancária | FR-M09-001, FR-M09-002 (P2) | BR-029 | US-029 | AC-M09-001.\* | M09 | S14 | T-E2E-M09-001 |
| P05 IVA: ciclo preparação, submissão, aceitação, pagamento | FR-M05-005, FR-M05-012, FR-M05-006, FR-M06-004, FR-M06-007, FR-M06-008 | BR-016, BR-017, BR-020, BR-025, BR-026 | US-026, US-024, US-034 | AC-M05-005.\*, AC-M05-012.\*, AC-M05-006.\*, AC-M06-004.\*, AC-M06-007.\*, AC-M06-008.\* | M05, M06, M07 | S08, S09, S10, S27 | T-UN-M06-004, T-UN-M06-007, T-DB-M05-012, T-DB-M06-008 |
| P06 Salários e Segurança Social | FR-M06-003, FR-M05-001, FR-M08-002 | BR-012, BR-028 | US-036, US-049 | AC-M06-003.\*, AC-M08-002.\* | M05, M06, M08 | S08, S11, S12, S13 | T-UN-M06-003 |
| P07 Fecho mensal e reabertura | FR-M09-001, FR-M09-003, FR-M09-004 | BR-033 | US-029, US-007 | AC-M09-\* | M09, M20 | S14 | T-DB-M09-004, T-E2E-M09-003 |
| P08 Fecho anual (IES, Modelo 22) | FR-M05-018, FR-M06-004, FR-M06-005 | BR-024 | US-031, US-035 | AC-M05-018.\*, AC-M06-005.\* | M05, M06, M07 | S08, S10 | T-UN-M06-005 |
| P09 Contratos, avenças e cobrança | FR-M10-001, FR-M10-002, FR-M10-006, FR-M11-002 (P2) | BR-030, BR-006 | US-064, US-065, US-066 | AC-M10-\* | M10, M11 | S15, S16 | T-DB-M10-002, T-DB-M11-005 |
| P10 Gestão de acessos a portais | FR-M04-001, FR-M04-002, FR-M04-003, FR-M04-004, FR-M04-005, FR-M04-008, FR-M04-010, FR-M04-011 | BR-034, BR-035, BR-011 | US-030, US-101, US-102, US-006, US-011 | AC-M04-\* | M04, M18, M20 | S06, S07, S23 | T-DB-M04-002, T-DB-M04-004, T-E2E-M04-004 |
| P11 Comunicação com clientes | FR-M03-012 (P2), FR-M13-004, FR-M21-002 | BR-029 | US-050 | AC-M13-004.\*, AC-M21-002.\* | M03, M13, M21 | S06, S18 | T-E2E-M21-002 |

## 3. Campos Excel hipotéticos

Todos [Hipótese]. Estado: Bloqueado até auditoria dos ficheiros (`01_DISCOVERY/EXCEL_AUDIT.md`).

### 3.1 `controloClientes.xlsx`

| Necessidade (campo) | FR | BR | US | AC | Módulo | Ecrã | Teste |
|---|---|---|---|---|---|---|---|
| Nome / Cliente | FR-M02-001, FR-M02-008 | BR-038 | US-060, US-061 | AC-M02-001.\*, AC-M02-008.\* | M02 | S04, S05 | T-E2E-M02-008 |
| NIF | FR-M02-002, FR-M02-008 | BR-001, BR-002, BR-038 | US-060, US-061 | AC-M02-002.\*, AC-M02-008.\* | M02 | S04, S05 | T-UN-M02-002 |
| Tipo (singular, coletiva) | FR-M02-001 | BR-003 | US-060 | AC-M02-001.\* | M02 | S05 | T-UN-M02-001 |
| CAE | FR-M02-003 | (formato a confirmar) | US-060 | AC-M02-003.\* | M02 | S05, S06 | T-UN-M02-003 |
| Regime IVA | FR-M03-003 | BR-028 | US-020 | AC-M03-003.\* | M03, M06 | S06 | T-DB-M03-003 |
| Enquadramento | FR-M03-003, FR-M03-004 | BR-028 | US-020 | AC-M03-003.\*, AC-M03-004.\* | M03, M06 | S06 | T-DB-M03-004 |
| Responsável | FR-M02-005 | BR-009 | US-005 | AC-M02-005.\* | M02, M18 | S05, S22, S23 | T-DB-M02-005 |
| Serviços | FR-M02-006 | (catálogo M22) | US-063 | AC-M02-006.\* | M02, M22 | S05 | T-DB-M02-006 |
| Estado | FR-M02-004 | BR-004 a BR-007 | US-038 | AC-M02-004.\* | M02 | S04, S06 | T-DB-M02-004 |
| Email / Telefone | FR-M03-005 | (validação de formato) | US-063 | AC-M03-005.\* | M03 | S06 | T-UN-M03-005 |

### 3.2 `mapa_mensal_conta...xlsx`

| Necessidade (campo) | FR | BR | US | AC | Módulo | Ecrã | Teste |
|---|---|---|---|---|---|---|---|
| Linha: cliente | FR-M05-001, FR-M05-022 | BR-012, BR-039 | US-040, US-130 | AC-M05-001.\*, AC-M05-022.\* | M05 | S08 | T-DB-M05-022 |
| Cabeçalho de coluna: obrigação | FR-M06-001, FR-M05-008 | BR-023 | US-033, US-047 | AC-M06-001.\*, AC-M05-008.\* | M06, M05 | S08, S27 | T-DB-M06-001 |
| Folha: mês ou ano | FR-M05-001, FR-M05-018 | BR-012 | US-040, US-031 | AC-M05-001.\*, AC-M05-018.\* | M05 | S08 | T-E2E-M05-001 |
| Célula: texto ou cor (estado) | FR-M05-003, FR-M05-004, FR-M05-022 | BR-013, BR-039 | US-041, US-130 | AC-M05-003.\*, AC-M05-004.\*, AC-M05-022.\* | M05 | S08, S09 | T-DB-M05-004, T-A11Y-M05-003 |
| Datas de entrega | FR-M05-005, FR-M05-006 | BR-016, BR-020 | US-026, US-042 | AC-M05-005.\*, AC-M05-006.\* | M05 | S09 | T-DB-M05-005 |
| Observações / comentários | FR-M05-020, FR-M05-011 | BR-035 | US-048, US-046 | AC-M05-020.\*, AC-M05-011.\* | M05 | S09 | T-E2E-M05-020 |
| Uso em grelha partilhada (edição simultânea) | FR-M05-010, FR-M05-015, FR-M05-009 | BR-021, BR-022 | US-043, US-044 | AC-M05-009.\*, AC-M05-010.\*, AC-M05-015.\* | M05 | S08 | T-DB-M05-010, T-E2E-M05-015, T-PERF-M05-009 |
| Exportação para partilha | FR-M05-014 | BR-036 | US-047 | AC-M05-014.\* | M05, M19 | S08, S24 | T-E2E-M05-014 |

### 3.3 `Acessos Clientes.xlsx`

| Necessidade (campo) | FR | BR | US | AC | Módulo | Ecrã | Teste |
|---|---|---|---|---|---|---|---|
| Cliente / NIF | FR-M04-001 | BR-002 | US-101 | AC-M04-001.\* | M04 | S06, S07 | T-DB-M04-001 |
| Portal | FR-M04-001 | (domínio fechado) | US-101 | AC-M04-001.\* | M04 | S06, S07 | T-DB-M04-001 |
| Utilizador (login) | FR-M04-003 | BR-035 | US-101 | AC-M04-003.\* | M04 | S06, S07 | T-DB-M04-002 |
| Palavra-passe | FR-M04-002, FR-M04-003, FR-M04-011 | BR-035 | US-102 | AC-M04-002.\*, AC-M04-011.\* | M04 (gestor externo) | S06, S07 | T-DB-M04-002 |
| Observações | FR-M04-006 | BR-035 | US-102 | AC-M04-006.\* | M04 | S06, S07 | T-UN-M04-006 |
| Quem consultou o quê (inexistente no Excel) | FR-M04-004, FR-M20-004 | BR-034 | US-030, US-092 | AC-M04-004.\*, AC-M20-004.\* | M04, M20 | S06, S07, S25 | T-DB-M04-004, T-DB-M20-004 |

## 4. Requisitos transversais sem necessidade única

| Necessidade | FR | BR | US | AC | Módulo | Ecrã | Teste |
|---|---|---|---|---|---|---|---|
| Segurança de acesso da equipa | FR-M18-001, FR-M18-002, FR-M18-004, FR-M18-005, FR-M18-007 | BR-009 a BR-011 | US-080, US-081, US-082 | AC-M18-\* | M18 | S01, S02, S22, S23 | T-DB-M18-004, T-E2E-M18-005 |
| Não regressão do CRM | FR-M17-001, FR-M18-012 | (nenhuma) | US-085 | AC-M17-001.\*, AC-M18-012.\* | M17, M18 | S21 | Suite atual `crm/tests` |
| Auditoria fiável | FR-M20-001 a FR-M20-005, FR-M20-007, FR-M20-008 | BR-032 | US-090 a US-093 | AC-M20-\* | M20 | S25 | T-DB-M20-002, T-DB-M20-003 |
| Configuração do gabinete | FR-M22-001, FR-M22-002, FR-M22-004 a FR-M22-006 | BR-026 | US-083 | AC-M22-\* | M22 | S26, S27 | T-DB-M22-004 |
| Integrações e notificações | FR-M21-001, FR-M21-002, FR-M21-007 | (nenhuma) | US-084 | AC-M21-\* | M21 | S26, S27 | T-DB-M21-007 |
| Relatórios de gestão | FR-M19-001, FR-M19-002 | BR-036 | US-008 | AC-M19-\* | M19 | S24 | T-E2E-M19-002 |
| Revelação de dados pessoais | FR-M03-013, FR-M03-014 | BR-040, BR-035 | US-104, US-102 | AC-M03-013.\*, AC-M03-014.\* | M03 | S06 | T-DB-M03-013 |
| Ficha 360 (consulta) | FR-M03-001, FR-M03-002, FR-M03-006 a FR-M03-008 | (nenhuma) | US-100 | AC-M03-001.\*, AC-M03-002.\*, AC-M03-006.\* a AC-M03-008.\* | M03 | S06 | T-E2E-M03-001, T-PERF-M03-001 |
| Calendário fiscal | FR-M07-001 a FR-M07-005 | BR-025, BR-027 | US-032, US-024 | AC-M07-\* | M07 | S10 | T-E2E-M07-001 |
| Regras do motor seguras | FR-M06-002, FR-M06-009, FR-M06-010, FR-M06-013 a FR-M06-016, FR-M06-018 | BR-023, BR-024 | US-021, US-022, US-025, US-036, US-037 | AC-M06-\* | M06 | S27 | T-DB-M06-009, T-DB-M06-010, T-UN-M06-015 |

## 5. Cobertura de ecrãs

Ecrãs oficiais sem requisito P0 ou P1 nesta versão (só P2 ou P3): S16, S19, S20, S28 a S32. Todos os restantes têm pelo menos um FR P0 ou P1 rastreado acima.

## 6. Verificação de cobertura

- [Facto verificado nesta pasta] Todos os 132 FR P0 e P1 têm pelo menos um critério em `ACCEPTANCE_CRITERIA.md` e pelo menos uma história em `USER_STORIES.md` (verificação por comparação de IDs em 2026-12-09).
- FR P2 e P3 estão rastreados até à necessidade quando aplicável, sem critérios de aceitação nesta versão.

## Decisões pendentes para o Luiz

1. Aprovar a convenção de IDs de testes (`T-DB`, `T-UN`, `T-E2E`, `T-PERF`, `T-A11Y`) para a pasta `07_TESTING`.
