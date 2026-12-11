Estado: Proposto

# Contexto atual do Razão Dinâmica ERP

Data: 2026-12-09. Escrito por A01 Chief Product Architect. Um agente novo deve conseguir retomar só com este ficheiro e os que ele cita.

## 1. Objetivo

ERP interno em PT-PT para um gabinete de contabilidade em Portugal (responsável: Luiz Henrique), centro de controlo de clientes, obrigações fiscais, estados, responsáveis, documentos, honorários, rentabilidade e carga da equipa. Substitui progressivamente Excel e processos manuais. Prioridade: substituir os três processos Excel (acessos, controlo de clientes, mapa mensal). O ERP não emite faturas. Briefing e regras: `00_PROJECT_MANAGEMENT/RD-01_BRIEF.md`.

## 2. Estado atual

- A operação RD-01 (discovery, benchmark, planeamento) produziu a documentação em `RD-ERP/`. Revisão independente pendente: `07_TESTING/INDEPENDENT_REVIEW.md`. Não há código de produção do ERP; só o CRM de leads atual em `crm/` (fora de `RD-ERP/`, não alterado).
- Parecer provisório: documentação suficiente para arrancar RD-02; não para construir mapa mensal nem cofre (`00_PROJECT_MANAGEMENT/EXECUTIVE_SUMMARY.md` secção 17).
- Entregues em 2026-12-09: `04_DESIGN_SYSTEM/{DESIGN_SYSTEM,INFORMATION_ARCHITECTURE,SCREEN_INVENTORY,USER_FLOWS}.md`, `07_TESTING/{QA_STRATEGY,TEST_MATRIX,INDEPENDENT_REVIEW}.md`, `03_ARCHITECTURE/DATA_DICTIONARY.md`. Parecer da revisão independente: GO CONDICIONAL só para RD-02 e F0; NO-GO para código de produção de M04, M05 e M06 até corrigir os achados A-01 e A-02 (schema SQL) e obter as decisões DR-01, 02, 07, 17, 18, 25, 27 e 29. Pastas 06, 09 e 10 só têm README.

## 3. Trabalho realizado (2026-12-09)

- Discovery: estado atual do repositório, benchmark de soluções portuguesas, 43 obrigações fiscais pesquisadas, processos P01 a P11, auditoria dos Excel (bloqueada).
- Requisitos: PRD, 200 FR, 74 NFR, 43 BR, 74 US, 168 AC, matriz de rastreabilidade.
- Arquitetura: proposta, comparação de tecnologia, ERD, motor de obrigações, estratégia de integrações, esboço SQL (26 tabelas, não é migration), 12 ADR.
- Segurança: modelo de ameaças (26 riscos), arquitetura de segurança, matriz de acessos, cofre, avaliação RGPD.
- Migração: estratégia, mapeamento e qualidade de dados (bloqueados), ferramenta `08_DATA_MIGRATION/tools/audit_excel.py`.
- Protótipo: `04_DESIGN_SYSTEM/PROTOTYPE/` (abrir `index.html`), 32 ecrãs S01 a S32, dados sintéticos.
- Gestão: resumo executivo, carta, roadmap RD-02 a RD-08, registo de decisões (DR-01 a DR-35), registo de riscos (R-xx e RK-xx).

## 4. Decisões aprovadas

[Decisão aprovada] DA-01 a DA-11 em `00_PROJECT_MANAGEMENT/DECISION_REGISTER.md`: PT-PT; independência de outras empresas; prioridade aos três Excel; módulos M01 a M22; 32 ecrãs; sem emissão de faturas; regras fiscais validadas por CC; critérios do cofre; sem desenvolvimento definitivo na RD-01; estados do mapa mensal. Nenhum ADR está aprovado.

## 5. Decisões pendentes

35 (DR-01 a DR-35) em `DECISION_REGISTER.md`; origem por documento em `00_PROJECT_MANAGEMENT/OPEN_DECISIONS.md`. 12 bloqueantes: DR-01 (Excel e mockups), DR-02 (senhas em claro), DR-07 (CC), DR-08 (atraso e mapa), DR-17 (alojamento), DR-18 (planos e região), DR-19 (crm ou app nova, stack), DR-25 (cofre), DR-27 (papéis), DR-29 (jurista, AIPD), DR-31 (âmbito do MVP), DR-32 (comprar vs construir, G1).

## 6. Bloqueios

1. [Facto verificado] Os ficheiros `Acessos Clientes.xlsx`, `controloClientes.xlsx` e `mapa_mensal_conta...xlsx` não estão na máquina. `EXCEL_AUDIT.md`, `DATA_QUALITY_REPORT.md` e `EXCEL_FIELD_MAPPING.md` dependem deles.
2. [Facto verificado] Os mockups preliminares do responsável não foram encontrados.
3. [Facto verificado] Sem CC designado, nenhuma regra fiscal pode ir para produção.
4. Alojamento, planos e região por confirmar.

## 7. Riscos principais

R-01 (Excel de acessos, 20), R-03 (sem MFA, 20), RK-01 (Excel indisponíveis, 20), RK-07 (Excel em paralelo, 16), RK-17 (âmbito grande, 16), R-05 (carteira, 16). Lista completa: `00_PROJECT_MANAGEMENT/RISK_REGISTER.md`.

## 8. Ficheiros relevantes

| Para | Ficheiro |
|---|---|
| Visão geral e parecer | `00_PROJECT_MANAGEMENT/EXECUTIVE_SUMMARY.md` |
| Roadmap e portões | `00_PROJECT_MANAGEMENT/MASTER_ROADMAP.md` |
| Decisões e riscos | `00_PROJECT_MANAGEMENT/DECISION_REGISTER.md`, `RISK_REGISTER.md` |
| Requisitos | `02_REQUIREMENTS/PRODUCT_REQUIREMENTS_DOCUMENT.md`, `FUNCTIONAL_REQUIREMENTS.md` |
| Arquitetura | `03_ARCHITECTURE/ARCHITECTURE_PROPOSAL.md`, `ADR/`, `DATABASE_ERD.md`, `OBLIGATIONS_ENGINE_DESIGN.md` |
| Segurança | `05_SECURITY_COMPLIANCE/SECURITY_ARCHITECTURE.md`, `THREAT_MODEL.md`, `CREDENTIAL_VAULT_DESIGN.md` |
| Migração | `08_DATA_MIGRATION/MIGRATION_STRATEGY.md` |
| Fontes externas | `01_DISCOVERY/SOURCES.md` (por secção de agente) |
| Protótipo | `04_DESIGN_SYSTEM/PROTOTYPE/index.html` |

## 9. Próximos passos

1. Luiz responde às 12 decisões bloqueantes.
2. Receber os Excel e mockups; correr `audit_excel.py`; preencher os documentos bloqueados.
3. Receber `07_TESTING/INDEPENDENT_REVIEW.md` e rever o parecer do `EXECUTIVE_SUMMARY.md`.
4. Executar RD-02 (G1, fundações, CC) conforme `MASTER_ROADMAP.md`.
5. Copiar para `01_DISCOVERY/SOURCES.md` as fontes de `ARCHITECTURE_PROPOSAL.md` (DR-35).

## 10. Regras para quem retomar

Não tratar nada como decidido além de DA-01 a DA-11. Não inventar o conteúdo dos Excel. Não commitar nem editar fora de `RD-ERP/` na RD-01. Nenhuma regra fiscal sem validação de CC. Texto em PT-PT sem travessão.
