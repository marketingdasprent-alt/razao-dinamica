Estado: Proposto

# Carta do projeto: Razão Dinâmica ERP

Agente: A01 Chief Product Architect. Data: 2026-12-09. Operação RD-01. Responsável do projeto: Luiz Henrique.

Esta carta resume o mandato da operação. Os pontos marcados [Decisão aprovada] vêm do briefing `RD-01_BRIEF.md`; o resto é [Proposta] até aprovação do Luiz.

## 1. Propósito

[Decisão aprovada] Discovery, benchmark e planeamento de arquitetura de um ERP interno para a gestão de um gabinete de contabilidade em Portugal, em Português de Portugal. O ERP substitui progressivamente processos manuais e ficheiros Excel e passa a ser o centro de controlo operacional: clientes ativos, enquadramento fiscal, obrigações aplicáveis e o seu estado, responsáveis, documentos em falta, honorários por receber, rentabilidade, carga da equipa e riscos de incumprimento.

## 2. Objetivos

1. [Decisão aprovada] Substituir primeiro os três processos Excel: acessos de clientes, controlo de clientes e mapa mensal de obrigações.
2. [Proposta] Métricas OBJ-01 a OBJ-08 de `02_REQUIREMENTS/PRODUCT_REQUIREMENTS_DOCUMENT.md` secção 4 (por exemplo: 0 ficheiros Excel operacionais 60 dias após o MVP; 0 segredos de clientes no ERP; 100% das instâncias "Submetida" com evidência). Alvos por aprovar (DR-33).
3. [Proposta] Crescer por fases até documentos, tarefas, honorários, horas, rentabilidade e portal do cliente (`MASTER_ROADMAP.md`).

## 3. Âmbito

- Dentro [Decisão aprovada]: módulos M01 a M22 e os 32 ecrãs S01 a S32, com os estados de sistema (loading, vazio, erro, sem permissões, confirmação, sucesso, dados indisponíveis, sessão expirada).
- Dentro do MVP [Proposta]: F1 do PRD (M02, M03 parcial, M04 por referência, M05, M06, M07, M18, M20, M01 mínimo).
- Fora [Decisão aprovada ou instrução da operação]: emissão de faturas e documentos fiscais; submissão automática própria nos portais da AT e da Segurança Social; guardar senhas de clientes na base do ERP (proposta do ADR-004, por aprovar); aplicação móvel nativa; substituir software de contabilidade ou de salários.
- Independência [Decisão aprovada]: sem dependências técnicas, comerciais ou de PI com Midas Studio, Recovex, Taxnex e MobIdle.

## 3.1 O que a RD-01 produz e não produz

Produz documentação de discovery, requisitos, arquitetura, segurança, migração e um protótipo estático com 32 ecrãs e dados sintéticos. Não produz código definitivo, não faz commits, não toca fora de `RD-ERP/`.

## 4. Partes interessadas

| Papel | Quem | Interesse |
|---|---|---|
| Responsável e decisor | Luiz Henrique | Aprova âmbito, decisões, orçamento |
| Contabilista certificado | A designar (DR-07) | Valida regras fiscais e prorrogações; responsabilidade legal |
| Sócio/Gestor (SG) | A confirmar | Visão de riscos e carga |
| Técnicos de contabilidade (TC), Administrativo/Financeiro (AF) | Equipa do gabinete (número por confirmar) | Utilizadores diários |
| Administrador (AD) | A confirmar (DR-27) | Utilizadores, papéis, configurações |
| Clientes do gabinete | Externos | Portal (F3), titulares dos dados (RGPD) |
| Jurista de proteção de dados | A contratar (DR-29) | Parecer, AIPD |

## 5. Entregáveis da RD-01

Discovery (`01_DISCOVERY`), requisitos (`02_REQUIREMENTS`), arquitetura e 12 ADR (`03_ARCHITECTURE`), sistema de design e protótipo (`04_DESIGN_SYSTEM`), segurança e conformidade (`05_SECURITY_COMPLIANCE`), testes e revisão independente (`07_TESTING`), migração (`08_DATA_MIGRATION`) e gestão (`00_PROJECT_MANAGEMENT`). Índice de estado em `CONTEXTO.md` e `MASTER_PLAN.md`.

## 6. Restrições

1. [Facto verificado] Os três Excel e os mockups preliminares não estão disponíveis; o conteúdo real dos Excel não foi visto.
2. [Decisão aprovada] Português de Portugal; sem travessão como separador; cada documento com linha `Estado:`.
3. [Decisão aprovada] Não inventar dados da empresa, prazos fiscais, preços ou funcionalidades de concorrentes; afirmações externas com fonte e data (2026-12-09) em `01_DISCOVERY/SOURCES.md`.
4. [Decisão aprovada] Não enviar código privado, dados de clientes nem credenciais a serviços externos.
5. [Facto verificado] Prazos e regras fiscais exigem validação por contabilista certificado antes de produção.

## 7. Pressupostos principais (todos [Hipótese] até confirmação)

Os do PRD secção 7: centenas de clientes (referência 300 clientes x 25 colunas), poucas dezenas de utilizadores internos, equipa por carteira com um CC por cliente, pelo menos um CC disponível, CRM atual em produção durante todas as fases, aceitação de MFA obrigatório, e representação oficial a cobrir a maioria dos acessos.

## 8. Governação

- Decisões: o Luiz responde por ID em `DECISION_REGISTER.md`; as respostas passam para a secção de decisões aprovadas.
- Mudanças estruturais: ADR em `03_ARCHITECTURE/ADR/`.
- Riscos: `RISK_REGISTER.md`, revisto no fim de cada fase.
- Portões: G0 a G4 em `MASTER_ROADMAP.md` secção 9.
- Qualidade: revisão independente em `07_TESTING/INDEPENDENT_REVIEW.md` (pendente).

## 9. Critério de sucesso da RD-01

O Luiz consegue, com este conjunto, decidir se constrói, compra ou mistura; sabe quais as decisões que bloqueiam o arranque; e um agente novo consegue retomar o trabalho com `CONTEXTO.md` sem o histórico.
