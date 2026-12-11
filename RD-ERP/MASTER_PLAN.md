Estado: Proposto

# Plano mestre do Razão Dinâmica ERP

Agente: A01 Chief Product Architect. Data: 2026-12-09.

Ponto de entrada para quem planeia. Para retomar o trabalho, ler primeiro `CONTEXTO.md`.

## 1. Missão

[Decisão aprovada] ERP interno em PT-PT para um gabinete de contabilidade em Portugal, a substituir progressivamente Excel e processos manuais, começando pelos três processos Excel (acessos, controlo de clientes, mapa mensal). Responsável: Luiz Henrique. Independente de Midas Studio, Recovex, Taxnex e MobIdle. Briefing: `00_PROJECT_MANAGEMENT/RD-01_BRIEF.md`.

## 2. Estrutura de pastas

[Facto verificado em 2026-12-09] Pastas existentes e conteúdo:

| Pasta | Conteúdo |
|---|---|
| `00_PROJECT_MANAGEMENT` | Briefing, decisões pendentes, EXECUTIVE_SUMMARY, PROJECT_CHARTER, MASTER_ROADMAP, DECISION_REGISTER, RISK_REGISTER |
| `01_DISCOVERY` | Estado atual, Excel (bloqueado), fiscalidade, benchmark, matriz competitiva, processos, SOURCES |
| `02_REQUIREMENTS` | PRD, FR, NFR, regras de negócio, histórias, critérios de aceitação, rastreabilidade |
| `03_ARCHITECTURE` | Proposta, comparação de tecnologia, ERD, motor de obrigações, integrações, esboço SQL, ADR-001 a 012, `DATA_DICTIONARY.md` |
| `04_DESIGN_SYSTEM` | `PROTOTYPE/` (32 ecrãs, dados sintéticos), `MOCKUPS/`, `DESIGN_SYSTEM`, `INFORMATION_ARCHITECTURE`, `SCREEN_INVENTORY`, `USER_FLOWS` |
| `05_SECURITY_COMPLIANCE` | Segurança, ameaças, matriz de acessos, cofre, RGPD |
| `07_TESTING` | `QA_STRATEGY`, `TEST_MATRIX`, `INDEPENDENT_REVIEW` (GO condicional) |
| `08_DATA_MIGRATION` | Estratégia, mapeamento, qualidade de dados (bloqueados), `tools/audit_excel.py` |

As pastas 06, 09 e 10 (o briefing prevê pastas 00 a 10) não existiam à data; os seus temas ficam por definir.

## 3. Operações

| Operação | Estado | Conteúdo |
|---|---|---|
| RD-01 | Concluída em 2026-12-09, parecer GO condicional (só RD-02 e F0) | Discovery, benchmark, requisitos, arquitetura, segurança, migração, protótipo, planeamento |
| RD-02 a RD-08 | Proposto | Ver `00_PROJECT_MANAGEMENT/MASTER_ROADMAP.md` |

## 4. Ordem de trabalho recomendada

1. Luiz lê `EXECUTIVE_SUMMARY.md` e responde às 12 decisões bloqueantes de `DECISION_REGISTER.md`.
2. RD-02: dados (Excel, mockups), CC, G1, alojamento, fundações técnicas.
3. RD-03 a RD-05: MVP que retira os três Excel.
4. RD-06 a RD-08: operação, financeiro e portal, integrações.

## 5. Regras de trabalho

1. PT-PT, sem travessão como separador, sem frases de IA.
2. Linha `Estado:` no início de cada documento (Confirmado, Proposto, Por validar, Bloqueado). Marcas [Facto verificado], [Hipótese], [Proposta], [Decisão aprovada].
3. Não inventar dados da empresa, conteúdo dos Excel, prazos fiscais, preços ou funcionalidades de concorrentes; fontes em `01_DISCOVERY/SOURCES.md` com data.
4. Sem código privado, dados de clientes nem credenciais em serviços externos.
5. Nada de desenvolvimento definitivo na RD-01; protótipos só com dados sintéticos.
6. Sem commits e sem editar fora de `RD-ERP/` nesta operação.
7. Cada decisão estrutural gera um ADR; cada resposta do Luiz entra no `DECISION_REGISTER.md`.

## 6. Mapa de documentos para decisões

| Tema | Documento principal |
|---|---|
| O quê e porquê | `02_REQUIREMENTS/PRODUCT_REQUIREMENTS_DOCUMENT.md` |
| Como (arquitetura) | `03_ARCHITECTURE/ARCHITECTURE_PROPOSAL.md` e ADR |
| Regras fiscais | `01_DISCOVERY/FISCAL_OBLIGATIONS_RESEARCH.md`, `03_ARCHITECTURE/OBLIGATIONS_ENGINE_DESIGN.md` |
| Segurança | `05_SECURITY_COMPLIANCE/SECURITY_ARCHITECTURE.md`, `THREAT_MODEL.md` |
| Migração | `08_DATA_MIGRATION/MIGRATION_STRATEGY.md` |
| Pendentes | `00_PROJECT_MANAGEMENT/OPEN_DECISIONS.md` (por origem) e `DECISION_REGISTER.md` (por tema, com ID) |
