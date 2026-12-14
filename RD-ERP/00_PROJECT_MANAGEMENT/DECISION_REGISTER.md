Estado: Por validar

# Registo de decisões do Razão Dinâmica ERP

Agente: A01 Chief Product Architect. Data: 2026-12-09. Operação RD-01.

Este registo separa o que está decidido do que espera resposta do Luiz. As decisões pendentes vêm de `00_PROJECT_MANAGEMENT/OPEN_DECISIONS.md` (consolidado) e foram agrupadas por tema. A referência de origem usa o formato `documento nº`, onde o número é o da secção "Decisões pendentes" do documento de origem. Os ADR em `03_ARCHITECTURE/ADR/` estão todos em estado Proposto ou Por validar: nenhum é decisão aprovada.

Regra de leitura: só é [Decisão aprovada] o que o briefing `RD-01_BRIEF.md` declara como instrução do responsável. Tudo o resto é [Proposta] até resposta do Luiz.

## 1. Decisões aprovadas

| ID | Decisão | Origem | Marca |
|---|---|---|---|
| DA-01 | O produto está em Português de Portugal. | `RD-01_BRIEF.md`, Missão | [Decisão aprovada] |
| DA-02 | O projeto é independente de Midas Studio, Recovex, Taxnex e MobIdle: sem dependências técnicas, comerciais ou de PI. | `RD-01_BRIEF.md`, Missão | [Decisão aprovada] |
| DA-03 | O ERP substitui progressivamente processos manuais e Excel; a prioridade é substituir primeiro os três processos Excel (acessos, controlo de clientes, mapa mensal). | `RD-01_BRIEF.md`, Missão e "Módulos do âmbito" | [Decisão aprovada] |
| DA-04 | O âmbito funcional é o dos módulos M01 a M22, com funcionalidades em P0 a P3. | `RD-01_BRIEF.md` | [Decisão aprovada] |
| DA-05 | A lista oficial de 32 ecrãs S01 a S32 e os 8 estados de sistema a desenhar. | `RD-01_BRIEF.md`, "Lista oficial dos 32 ecrãs (definida pelo responsável)" | [Decisão aprovada] |
| DA-06 | O ERP não emite faturas nem documentos fiscais; o M11 guarda só referências ao software certificado. | `RD-01_BRIEF.md` (M11) e instrução da operação | [Decisão aprovada] |
| DA-07 | As regras fiscais exigem validação por contabilista certificado antes de produção (M06). | `RD-01_BRIEF.md` (M06) | [Decisão aprovada] |
| DA-08 | O M04 deve preferir representação delegada oficial; se guardar segredos, aplica encriptação, gestão de chaves, MFA, revelação controlada, registo, rotação e revogação, e avalia soluções existentes antes de implementar. | `RD-01_BRIEF.md` (M04) | [Decisão aprovada] como critério; o modelo concreto está pendente (DR-25) |
| DA-09 | Nada de desenvolvimento definitivo na RD-01; protótipos só com dados sintéticos e marcados. Sem commits; nada fora de `RD-ERP/`. | `RD-01_BRIEF.md`, regras 5 e 7 | [Decisão aprovada] |
| DA-10 | As preferências técnicas (React + TS strict + Vite + Tailwind v4, Supabase com RLS desde a primeira migration, Cloudflare Workers) são para avaliar, não impor. | `RD-01_BRIEF.md`, "Preferências técnicas" | [Decisão aprovada] como orientação; não fixa a stack |
| DA-11 | Estados do mapa mensal: Não aplicável, Pendente, A aguardar documentação, Em execução, Em revisão, Pronta para submissão, Submetida, Concluída, Em atraso, Bloqueada; distinguir preparação, submissão, aceitação e pagamento. | `RD-01_BRIEF.md` (M05) | [Decisão aprovada] |

Nenhum ADR (ADR-001 a ADR-012) foi aprovado pelo Luiz.

## 2. Decisões pendentes, por tema

Legenda da coluna Bloq.: Sim = bloqueia o início ou a conclusão de uma fase de implementação (ver `MASTER_ROADMAP.md`); Não = pode esperar até à fase indicada. Prazo = fase do roadmap antes da qual é preciso decidir.

### Tema A: Dados e ficheiros Excel

| ID | Decisão | Bloq. | Prazo | Origem |
|---|---|---|---|---|
| DR-01 | Entregar os três Excel (em cópia, fora do repositório, de preferência anonimizados) e indicar o nome completo do `mapa_mensal_conta...xlsx` e eventuais versões anteriores. Entregar também os mockups preliminares. | Sim | RD-02 | `EXCEL_AUDIT.md` 1, 2; `DATA_QUALITY_REPORT.md` 1; `EXCEL_FIELD_MAPPING.md` 1; `PROCESS_MAPPING.md` 3; `RD-01_BRIEF.md` (mockups) |
| DR-02 | Confirmar se `Acessos Clientes.xlsx` tem palavras-passe em claro, autorizar o tratamento da `MIGRATION_STRATEGY.md` secção 6, e se o agente as vê só mascaradas (proposta: sim). Indicar onde existem cópias do ficheiro. | Sim | RD-02 | `EXCEL_AUDIT.md` 3, 4; `MIGRATION_STRATEGY.md` 1; `THREAT_MODEL.md` 1 |
| DR-03 | Período histórico do mapa mensal a migrar (só o corrente ou N meses) e estado histórico "feito" (Concluída ou legado a rever). | Não | RD-05 | `PRODUCT_REQUIREMENTS_DOCUMENT.md` 3; `EXCEL_FIELD_MAPPING.md` 2, 3; `MIGRATION_STRATEGY.md` 2 |
| DR-04 | Duração da corrida paralela, janela de rollback e quem aprova a tabela cor para estado. | Não | RD-05 | `MIGRATION_STRATEGY.md` 3, 4 |
| DR-05 | Aprovar os limiares de qualidade de dados e indicar quem corrige à mão NIF inválidos ou duplicados antes da carga. | Não | RD-05 | `DATA_QUALITY_REPORT.md` 2, 3 |
| DR-06 | Aprovar a lista de processos P01 a P11 (acrescentar consultoria e auditoria interna?), a priorização P0, se há entrevistas a clientes ou só à equipa, e quem autoriza o pedido dos Excel anonimizados. | Não | RD-02 | `PROCESS_MAPPING.md` 1, 3, 4, 5; `USER_STORIES.md` 1 |

### Tema B: Regras fiscais e motor de obrigações (M06)

| ID | Decisão | Bloq. | Prazo | Origem |
|---|---|---|---|---|
| DR-07 | Designar o contabilista certificado (CC) que valida cada regra OB-01 a OB-43, os prazos marcados [Prazo legal a confirmar], o catálogo migrado, os casos de teste de datas e as prorrogações (despachos SEAF), com SLA. | Sim | RD-02 | `FISCAL_OBLIGATIONS_RESEARCH.md` 1, 7, 8; `PROCESS_MAPPING.md` 2; `PRODUCT_REQUIREMENTS_DOCUMENT.md` 4; `ARCHITECTURE_PROPOSAL.md` 9; `MIGRATION_STRATEGY.md` 5; `ACCEPTANCE_CRITERIA.md` 2 |
| DR-08 | "Em atraso" conta a partir do prazo legal (proposta) ou do interno; mapa organizado por período de referência (proposta) ou por mês de prazo. A segunda parte depende de ver o Excel mensal. | Sim | RD-04 | `OBLIGATIONS_ENGINE_DESIGN.md` 1, 5; `BUSINESS_RULES.md` 2 |
| DR-09 | Obrigação com pagamento a cargo do cliente pode ficar Concluída só com prova de envio da guia (proposta: sim, com risco visível). | Não | RD-04 | `OBLIGATIONS_ENGINE_DESIGN.md` 2; `BUSINESS_RULES.md` 3 |
| DR-10 | Entidade a meio do mês, entidade desativada com obrigações por cumprir, e declaração de substituição (reabrir ou nova instância). | Não | RD-04 | `OBLIGATIONS_ENGINE_DESIGN.md` 3, 4, 6 |
| DR-11 | Prazos internos padrão por obrigação, lembretes internos (proposta D-3, D-1, D-2, D0) e limites de lembretes ao cliente e de email interno. | Não | RD-04 | `FISCAL_OBLIGATIONS_RESEARCH.md` 4; `OBLIGATIONS_ENGINE_DESIGN.md` 9, 10; `BUSINESS_RULES.md` 7 |
| DR-12 | Âmbito do calendário: feriados municipais por cliente; Regiões Autónomas e períodos de tributação não civis; obrigações raras entram inativas no catálogo; importação anual do calendário AT prevalece sobre o cálculo. | Não | RD-04 | `FISCAL_OBLIGATIONS_RESEARCH.md` 2, 3, 5, 6 |
| DR-13 | Confirmar com fonte oficial o algoritmo e prefixos do NIF e as alterações ao ciclo contributivo da Segurança Social. | Não | RD-03 | `BUSINESS_RULES.md` 6; `DATABASE_ERD.md` 7; `INTEGRATION_STRATEGY.md` 4 |
| DR-14 | Validar estados do cliente e transições (BR-004) e o texto da regra BR-017. | Não | RD-03 | `BUSINESS_RULES.md` 1, 3 |
| DR-15 | Remover a versão da regra da chave natural da instância e "Em atraso" derivado (confirmação com o autor do ERD). | Não | RD-04 | `OBLIGATIONS_ENGINE_DESIGN.md` 12 |
| DR-16 | Emails de notificação com nome do cliente ou só código interno. | Não | RD-04 | `OBLIGATIONS_ENGINE_DESIGN.md` 11 |

### Tema C: Plataforma, alojamento e arquitetura

| ID | Decisão | Bloq. | Prazo | Origem |
|---|---|---|---|---|
| DR-17 | Alojamento: manter Vercel ou Cloudflare Workers (pontuações 4,00 vs 3,95). Proposta condicional do ADR-003: Vercel Pro se já for Pro; Cloudflare se for Hobby. | Sim | RD-02 | `CURRENT_STATE_ANALYSIS.md` 1; `ARCHITECTURE_PROPOSAL.md` 2; `TECHNOLOGY_COMPARISON.md` 1; `THREAT_MODEL.md` 4; `GDPR_ASSESSMENT.md` 6 |
| DR-18 | Plano atual da Vercel e da Supabase e região do projeto Supabase; migrar para região UE se necessário antes da F1. Se Hobby, os termos não permitem uso comercial (S18). | Sim | RD-02 | `ARCHITECTURE_PROPOSAL.md` 1, 7; `TECHNOLOGY_COMPARISON.md` 1; `SECURITY_ARCHITECTURE.md` 3; `GDPR_ASSESSMENT.md` 6 |
| DR-19 | ERP como evolução do `crm/` (mesmo código e Supabase) ou aplicação nova; repositório privado próprio numa organização da Razão Dinâmica ou dentro do atual; stack de front-end (React 19, Tailwind v4 com `tw:`); Supabase CLI e staging; AGENTS.md. | Sim | RD-02 | `CURRENT_STATE_ANALYSIS.md` 2, 3, 4, 7; `ARCHITECTURE_PROPOSAL.md` 4 |
| DR-20 | Modelo de dados: `organizacao_id` desde a primeira migration, `numeric(12,2)` em euros, schema privado único `erp_private`, tabelas expostas em `public` com nomes por contexto, clientes sem NIF português, aprovar pesos dos critérios de tecnologia. | Não | RD-03 | `DATABASE_ERD.md` 1, 2, 4, 9; `ARCHITECTURE_PROPOSAL.md` 6; `TECHNOLOGY_COMPARISON.md` 2 |
| DR-21 | RPO e RTO: 24 h sem custo adicional ou minutos com PITR (100 USD/mês). | Não | RD-03 | `NON_FUNCTIONAL_REQUIREMENTS.md` 3; `ARCHITECTURE_PROPOSAL.md` 5; `TECHNOLOGY_COMPARISON.md` 5; `SECURITY_ARCHITECTURE.md` 5 |
| DR-22 | Gabinete usa Microsoft 365 ou Google Workspace; que software contabilístico e de faturação certificado usa; integrações bancárias fora do âmbito inicial; como entram hoje os leads do site; volume de emails em dias de prazo. | Não | RD-06 | `ARCHITECTURE_PROPOSAL.md` 8; `INTEGRATION_STRATEGY.md` 1, 2, 5, 6; `TECHNOLOGY_COMPARISON.md` 3, 6 |
| DR-23 | Conversão de lead em cliente (manual por RPC a partir de Ganho, ou automática); papel `gestor` atual do CRM corresponde a SG, a papel comercial novo ou a ambos; `admin` passa a AD, SG ou ambos. | Não | RD-06 | `DATABASE_ERD.md` 3, 10; `USER_STORIES.md` 2 |
| DR-24 | Rotação do segredo antigo do Apps Script e remoção do valor em `crm/supabase-migration-notificacao-lead.sql`; fornecedor de email transacional; substituir senha temporária por convite ou link de uso único. | Não | RD-03 | `CURRENT_STATE_ANALYSIS.md` 5, 6; `FUNCTIONAL_REQUIREMENTS.md` 3; `SECURITY_ARCHITECTURE.md` 6 |

### Tema D: Segurança, acessos e cofre (M04)

| ID | Decisão | Bloq. | Prazo | Origem |
|---|---|---|---|---|
| DR-25 | Modelo do cofre M04: "delegação oficial primeiro, senhas só por exceção com autorização escrita"; gestor externo (Bitwarden ou 1Password, UE) com o ERP a guardar só referências, ou cofre na aplicação; plano de saída e data limite do Excel; reconciliação automática ou manual; confirmar com CC o que a nomeação e a representação cobrem. | Sim | RD-05 | `CREDENTIAL_VAULT_DESIGN.md` 1, 2, 3, 5, 6; `ARCHITECTURE_PROPOSAL.md` 3; `TECHNOLOGY_COMPARISON.md` 4; `MIGRATION_STRATEGY.md` 1; `INTEGRATION_STRATEGY.md` 3 |
| DR-26 | MFA obrigatório desde o primeiro dia (TOTP na fase 1, passkeys na 2), `aal2` nas tabelas do ERP desde a F1; sessão com 30 min de inatividade e 12 h máximo; ASVS L2 geral e L3 para cofre, papéis, auditoria; orçamento de teste de intrusão antes do portal e do cofre. | Não | RD-03 | `SECURITY_ARCHITECTURE.md` 1, 2, 4; `DATABASE_ERD.md` 5; `NON_FUNCTIONAL_REQUIREMENTS.md` 4 |
| DR-27 | Papéis e carteiras: validar os 8 papéis, se a equipa trabalha por carteira, se o Administrador é externo ou sócio, se o CC vê rentabilidade, se o admin do cliente vê o registo de acessos, limite de valor para notas de crédito, escritório como atributo (Leiria, Linda-a-Velha, Viseu), número de colaboradores. | Sim | RD-03 | `ACCESS_CONTROL_MATRIX.md` 1 a 6; `FUNCTIONAL_REQUIREMENTS.md` 2, 4; `THREAT_MODEL.md` 2 |
| DR-28 | Segregação de funções: quatro olhos com exceção registada para gabinete com um só CC; quem reabre fechos; divergência BR-014 vs matriz (TC só até Pronta para submissão); acessos temporários até 30 dias; janela MFA de revelação de 5 min. | Não | RD-04 | `OBLIGATIONS_ENGINE_DESIGN.md` 7, 8; `BUSINESS_RULES.md` 4, 5, 7; `ACCESS_CONTROL_MATRIX.md` 7 |

### Tema E: RGPD e conformidade

| ID | Decisão | Bloq. | Prazo | Origem |
|---|---|---|---|---|
| DR-29 | Contratar ou consultar jurista de proteção de dados (papéis, bases legais, prazos, encarregado); aprovar AIPD para M04, M12 a M14, M15 e M16 antes de os desenvolver; validar com jurista retenção por entidade e termos dos portais oficiais. | Sim | RD-05 | `GDPR_ASSESSMENT.md` 1, 3; `DATABASE_ERD.md` 8; `CREDENTIAL_VAULT_DESIGN.md` 4 |
| DR-30 | Modelo de contrato de subcontratação (art. 28.º), política de cópias de trabalho após fim de contrato, se há processamento salarial, indicadores individuais de produtividade em M15 e M16, IBAN completo com revelação controlada ou mascarado. | Não | RD-07 | `GDPR_ASSESSMENT.md` 2, 4, 5, 7; `DATABASE_ERD.md` 6 |

### Tema F: Produto, requisitos e método

| ID | Decisão | Bloq. | Prazo | Origem |
|---|---|---|---|---|
| DR-31 | Aprovar o âmbito do MVP (F1) incluindo M04 por referência, as prioridades P0 (em especial FR-M05-019 teclado e FR-M05-012 evidências), produção sem conversão de lead nem portal, e a atribuição das funções sem ecrã próprio (motor dentro de S27). | Sim | RD-02 | `PRODUCT_REQUIREMENTS_DOCUMENT.md` 1, 6, 7; `FUNCTIONAL_REQUIREMENTS.md` 1 |
| DR-32 | Construir vs comprar: aprovar a posição do PRD e o portão G1 (demos de 2 ou 3 soluções com dados sintéticos); autorizar as demos (Konta, ACCGES, Quantelis); aceitar guardar dados de clientes em fornecedor externo; confirmar os nomes dos produtos. | Sim | RD-02 | `PRODUCT_REQUIREMENTS_DOCUMENT.md` 2; `PORTUGAL_ERP_BENCHMARK.md` 1, 2, 4 |
| DR-33 | Alvos de métricas OBJ-01 a OBJ-08, alvos de desempenho NFR-PERF-001 a 005 e ambiente de referência (300 clientes x 25 colunas em staging), disponibilidade 99,5% em horário de expediente, telemóvel só com funções essenciais. | Não | RD-03 | `PRODUCT_REQUIREMENTS_DOCUMENT.md` 5; `ACCEPTANCE_CRITERIA.md` 1; `NON_FUNCTIONAL_REQUIREMENTS.md` 1, 2, 5 |
| DR-34 | Convenção de IDs de testes (`T-DB`, `T-UN`, `T-E2E`, `T-PERF`, `T-A11Y`) para `07_TESTING`; escala de prioridade P0 a P3 do modelo de ameaças. | Não | RD-02 | `TRACEABILITY_MATRIX.md` 1; `THREAT_MODEL.md` 3 |
| DR-35 | Copiar as fontes dos documentos A03, A04 e A06 para `01_DISCOVERY/SOURCES.md`. [Facto verificado] `SOURCES.md` já tem secções para FISCAL_OBLIGATIONS_RESEARCH, PORTUGAL_ERP_BENCHMARK, INTEGRATION_STRATEGY e TECHNOLOGY_COMPARISON, e não tem secção para `ARCHITECTURE_PROPOSAL.md` (verificado em 2026-12-09). | Não | RD-02 | `FISCAL_OBLIGATIONS_RESEARCH.md` 9; `PORTUGAL_ERP_BENCHMARK.md` 3; `ARCHITECTURE_PROPOSAL.md` 10 |
| DR-36 | Primavera: produto e versão do gabinete (ERP V10 no servidor próprio, linha cloud Cegid ou ERP Evolution for Accountants) e quem administra o servidor. Define se existe API utilizável. | Não | RD-03 | `INTEGRATION_STRATEGY.md` 3.4 e 5 (7) |
| DR-37 | TOConline: acesso de titular para obter as credenciais da API de cada empresa-cliente; número de empresas em cada sistema. | Não | RD-03 | `INTEGRATION_STRATEGY.md` 3.4 e 5 (8) |
| DR-38 | Âmbito e sentido das integrações com Primavera e TOConline: só leitura de clientes (fase 1) ou também documentos, honorários e escrita (fase 2). | Não | RD-03 | `INTEGRATION_STRATEGY.md` 3.4 e 5 (9) |

Total: 38 decisões pendentes (DR-01 a DR-38), das quais 12 bloqueantes: DR-01, DR-02, DR-07, DR-08, DR-17, DR-18, DR-19, DR-25, DR-27, DR-29, DR-31, DR-32.

## 3. Como responder

Responder pelo ID (por exemplo "DR-17: Cloudflare"). Cada resposta aprovada passa para a secção 1 deste registo, com data e fonte, e os documentos de origem são atualizados pelos seus agentes. Decisões estruturais novas geram um ADR em `03_ARCHITECTURE/ADR/`.
