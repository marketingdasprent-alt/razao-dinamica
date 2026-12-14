Estado: Proposto

# Registo de alterações

## 2026-12-09: operação RD-01

Produzido (todos em `RD-ERP/`; nada fora desta pasta; sem commits):

- `00_PROJECT_MANAGEMENT`: briefing `RD-01_BRIEF.md`, `OPEN_DECISIONS.md` (consolidado), `EXECUTIVE_SUMMARY.md`, `PROJECT_CHARTER.md`, `MASTER_ROADMAP.md` (RD-02 a RD-08), `DECISION_REGISTER.md` (DA-01 a DA-11, DR-01 a DR-35), `RISK_REGISTER.md` (26 riscos R-xx e 24 RK-xx).
- `01_DISCOVERY`: `CURRENT_STATE_ANALYSIS`, `EXCEL_AUDIT` (Bloqueado), `FISCAL_OBLIGATIONS_RESEARCH`, `PORTUGAL_ERP_BENCHMARK`, `COMPETITIVE_MATRIX`, `PROCESS_MAPPING`, `SOURCES`.
- `02_REQUIREMENTS`: PRD, requisitos funcionais e não funcionais, regras de negócio, histórias, critérios de aceitação, matriz de rastreabilidade.
- `03_ARCHITECTURE`: proposta, comparação de tecnologia, ERD, motor de obrigações, estratégia de integrações, `schema-preliminar.sql`, ADR-001 a ADR-012.
- `04_DESIGN_SYSTEM/PROTOTYPE`: protótipo estático com 32 ecrãs e dados sintéticos.
- `05_SECURITY_COMPLIANCE`: arquitetura de segurança, modelo de ameaças, matriz de acessos, desenho do cofre, avaliação RGPD.
- `08_DATA_MIGRATION`: estratégia, mapeamento de campos e relatório de qualidade (Bloqueados), `tools/audit_excel.py`.
- Raiz: `MASTER_PLAN.md`, `CONTEXTO.md`, `DECISOES.md`, `CHANGELOG.md`.

Entregues depois: `04_DESIGN_SYSTEM/{DESIGN_SYSTEM,INFORMATION_ARCHITECTURE,SCREEN_INVENTORY,USER_FLOWS}.md`, `07_TESTING/{QA_STRATEGY,TEST_MATRIX,INDEPENDENT_REVIEW}.md`, `03_ARCHITECTURE/DATA_DICTIONARY.md`. Protótipo: rotas S11, S12, S13, S22, S23 e S31 criadas e roteador corrigido (S03 com barra lateral, S28 no portal).

Pendente: `07_TESTING/INDEPENDENT_REVIEW.md` (revisão independente).

Bloqueios: três Excel e mockups preliminares indisponíveis.

## 2026-12-09 (integrações)

Requisito do responsável: o ERP deve integrar com Primavera e TOConline. Estudo em `03_ARCHITECTURE/INTEGRATION_STRATEGY.md` 3.4, decisões DR-36 a DR-38 e ecrã S26 do protótipo atualizado. Estado: por validar (versão do Primavera e âmbito por definir).
