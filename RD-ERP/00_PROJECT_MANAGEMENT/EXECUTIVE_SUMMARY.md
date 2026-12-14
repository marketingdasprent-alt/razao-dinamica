Estado: Por validar

# Resumo executivo e relatório final da operação RD-01

Agente: A01 Chief Product Architect. Data: 2026-12-09. Responsável: Luiz Henrique.

Parecer provisório: ver secção 17. A revisão independente ainda não chegou (secção 16), por isso este resumo não está Confirmado.

Marcas: [Facto verificado] confirmado em ficheiro do repositório ou fonte com data; [Hipótese] por validar; [Proposta] recomendação dos agentes; [Decisão aprovada] instrução do responsável no briefing. Detalhe e fontes nos documentos citados; este resumo não acrescenta fontes novas.

## 1. Resumo

1. [Facto verificado] A operação RD-01 produziu documentação de discovery, requisitos (200 requisitos funcionais, 74 não funcionais, 43 regras de negócio, 74 histórias de utilizador, 168 critérios de aceitação), arquitetura com 12 ADR, desenho de segurança e RGPD, estratégia de migração e um protótipo estático de 32 ecrãs com dados sintéticos.
2. [Facto verificado] Dois bloqueios reais: os três Excel (`Acessos Clientes.xlsx`, `controloClientes.xlsx`, `mapa_mensal_conta...xlsx`) e os mockups preliminares não estão disponíveis. Por isso `EXCEL_AUDIT.md` e `DATA_QUALITY_REPORT.md` estão Bloqueados e nenhuma coluna, estado ou hábito do gabinete foi deduzido deles.
3. [Proposta] Construir o núcleo de dados (clientes, equipa, permissões, auditoria) e avaliar 2 ou 3 soluções do mercado antes de construir o motor de obrigações e o mapa mensal (portão G1).
4. [Proposta] Stack: Supabase (Postgres, Auth com MFA, Storage) na UE, monólito modular, duas apps React (backoffice e portal), alojamento Vercel ou Cloudflare conforme plano atual (por decidir).
5. [Proposta] Roadmap em 7 operações (RD-02 a RD-08). MVP que retira os três Excel: 21 a 30 semanas-pessoa [Hipótese]. Total: 49 a 70 semanas-pessoa [Hipótese].
6. 35 decisões pendentes, 12 bloqueantes (`DECISION_REGISTER.md`). Nenhum ADR está aprovado.

## 2. Diagnóstico do estado atual

Base: `01_DISCOVERY/CURRENT_STATE_ANALYSIS.md`.

- [Facto verificado] O repositório `marketingdasprent-alt/razao-dinamica` tem o site institucional e um CRM comercial de leads em `crm/` (React 18, TypeScript, Vite 5, Tailwind 3, Supabase, dnd-kit, Vercel). Não existe gestão de clientes ativos, obrigações, documentos, honorários nem horas.
- [Facto verificado] O CRM tem boa base de segurança para a sua dimensão: RLS em todas as tabelas, funções `security definer` com `search_path` vazio, triggers de proteção, bloqueio otimista, auditoria transacional, testes com PGlite.
- [Facto verificado] Dívida técnica: migrations SQL soltas em `crm/*.sql` aplicadas à mão, Tailwind 3 e React 18 (preferência do responsável é Tailwind 4 e React 19), sem CI nem E2E, tipos escritos à mão, queries nas páginas, senha temporária enviada por email, sem AGENTS.md.
- [Proposta] Reaproveitar os padrões do CRM (auth, perfis, RLS, auditoria, testes) e não o código tal como está. O CRM torna-se o módulo comercial (M17) sem perder funcionalidade.

## 3. Benchmark

Base: `01_DISCOVERY/PORTUGAL_ERP_BENCHMARK.md` e `COMPETITIVE_MATRIX.md`. Fontes em `SOURCES.md`, consultadas em 2026-12-09.

- [Facto verificado, segundo páginas dos fornecedores] Pelo menos sete soluções portuguesas anunciam mapa ou central de obrigações por cliente: ACCGES, Quantelis, Konta, CentralGest, ARTSOFT, CRMContab e Cegid Fiscal Automation. A vista "linha por cliente, coluna por passo" existe no ACCGES ("Fecho do mês").
- [Facto verificado, preços públicos, por validar com fornecedores] Konta 12,50 a 62 EUR/mês + IVA; Cegid Fiscal Automation desde 150 EUR/ano para 15 empresas; ContaCRM 0 a 99 EUR/mês; ACCGES 500 a 4 800 EUR; TOConline (OCC) GC+ 9 EUR/mês por empresa, só para contabilistas certificados.
- [Hipótese] Nenhuma fonte pública mostra o conjunto pedido (10 estados por célula, fases separadas, motor versionado validado por CC, cofre com revelação justificada, integração com o CRM atual). Só demos o confirmam.
- [Facto verificado] A "qualidade visual" das soluções não foi avaliada: não se abriram demos.
- [Proposta] Testar 2 ou 3 soluções contra os três Excel antes de construir (G1). Automação de submissão nos portais da AT e SS: comprar, nunca construir.

## 4. Necessidades do negócio

Base: `PROCESS_MAPPING.md` (11 processos P01 a P11), PRD secções 2 a 4, `USER_STORIES.md`.

- [Hipótese] Problemas PB-01 a PB-08: estado mensal sem histórico nem distinção entre submissão, aceitação e pagamento; obrigações deduzidas de memória; credenciais de clientes em Excel; dados sem validação (NIF, regime, responsável); prorrogações acompanhadas à mão; sem evidência centralizada; sem visão de carga nem rentabilidade; lead ganho sem passagem estruturada para cliente. Todos por validar com entrevistas e com os Excel.
- [Decisão aprovada] Prioridade: substituir primeiro os três Excel; módulos M01 a M22 em P0 a P3.
- [Proposta] Personas: Sócio/Gestor, Contabilista certificado, Técnico, Administrativo/Financeiro, Administrador, Auditor só leitura e Cliente do portal.
- [Facto verificado] Regras fiscais: 43 obrigações (OB-01 a OB-43) pesquisadas em `FISCAL_OBLIGATIONS_RESEARCH.md`, com fonte; 8 marcadas Por validar. Qualquer regra exige validação por CC antes de produção.

## 5. Arquitetura

Base: `03_ARCHITECTURE/ARCHITECTURE_PROPOSAL.md`, ADR-001 a ADR-012.

- [Proposta] Monólito modular em Supabase (Postgres como fonte de verdade e última linha de defesa, RLS em todas as tabelas, funções SQL, Auth, Storage, Cron, Queues) numa região UE; camada HTTP fina com API Web standard para operações privilegiadas e integrações.
- [Proposta] Duas apps React separadas (backoffice e portal do cliente) sobre o mesmo projeto Supabase; isolamento do portal por RLS com testes obrigatórios.
- [Proposta] Regras fiscais como dados versionados com vigência, nunca como prazos fixos no código; auditoria de negócio append-only; mudanças aditivas ao CRM (expandir, migrar, contrair).
- [Proposta] Evolução em F0 a F5 (ARCHITECTURE_PROPOSAL secção 7) condensada em RD-02 a RD-08 no `MASTER_ROADMAP.md`.
- Estado dos ADR: ADR-001, 002, 004, 005, 006, 007, 008, 009: Proposto. ADR-003 (alojamento), ADR-010 (permissões), ADR-011 (backups), ADR-012 (repositório): Por validar.

## 6. Stack recomendada

Base: `TECHNOLOGY_COMPARISON.md`. Pontuações dos cenários de alojamento: 4,00 (Vercel) e 3,95 (Cloudflare), praticamente empatadas.

| Camada | Recomendação [Proposta] | Nota |
|---|---|---|
| Front-end | React 19, TypeScript strict, Vite, Tailwind v4 | Preferência do responsável (DA-10, a avaliar); obriga a reescrever componentes do CRM (DR-19) |
| Dados e auth | Supabase UE, Postgres, MFA TOTP | Plano e região atuais por confirmar (DR-18) |
| Lógica | SQL (RLS, funções, triggers) + camada HTTP fina | Alternativas NestJS (3,00) e Retool (2,55) pontuaram menos |
| Alojamento | Condicional: Vercel Pro se já for Pro; senão Cloudflare Workers | DR-17 |
| Segredos de clientes | Fora da base: delegação oficial ou gestor de palavras-passe empresarial | DR-25 |
| Documentos | Supabase Storage + cópia em R2 jurisdição UE | ADR-006 |
| Testes | PGlite, pgTAP, Vitest, Playwright, casos validados por CC | ADR-009 |
| Repositório | Monorepo num repositório próprio do ERP | ADR-012, DR-19 |

## 7. Modelo de dados

Base: `03_ARCHITECTURE/DATABASE_ERD.md`, `schema-preliminar.sql` (26 tabelas, esboço do MVP, não é migration) e `DATA_DICTIONARY.md` .

- [Proposta] Multi-organização desde a primeira migration (`organizacao_id`), valores monetários em `numeric(12,2)` euros, datas `timestamptz` mostradas em `Europe/Lisbon`, schema privado `erp_private`, catálogos do motor por organização.
- [Proposta] Instância de obrigação por cliente, obrigação e período de referência, com fases separadas (preparação, submissão, aceitação, pagamento), "Em atraso" derivado e não gravado, histórico e auditoria append-only.
- [Facto verificado] O esboço SQL é indicativo: nenhuma migration foi escrita ou aplicada.
- Pendente: DR-20 (decisões do modelo), DR-13 (algoritmo do NIF), DR-29 (retenção com jurista).

## 8. Inventário de páginas

[Decisão aprovada] 32 ecrãs S01 a S32 (lista oficial do responsável). [Proposta] Fases do PRD secção 10:

- F1: S01 a S10, S22, S23, S25, S27 (14 ecrãs, com S03 em versão mínima; S21 Leads já existe no CRM).
- F2: S11 a S15, S17, S18, S24, S26 e conversão em S21.
- F3: S16, S19, S20, S28 a S32.
- Funções sem ecrã próprio (motor de obrigações, importação Excel, vista anual) são acolhidas por ecrãs existentes, por exemplo o motor em S27 (DR-31).
- Os documentos `04_DESIGN_SYSTEM/INFORMATION_ARCHITECTURE.md`, `SCREEN_INVENTORY.md` e `USER_FLOWS.md`  detalham este inventário.

## 9. Mockups e protótipo

- [Facto verificado] Os mockups preliminares do responsável não foram encontrados (`04_DESIGN_SYSTEM/MOCKUPS/` existe mas sem os ficheiros do responsável). Bloqueio DEP-07.
- [Facto verificado] Protótipo estático em `04_DESIGN_SYSTEM/PROTOTYPE/` (`index.html`, `app.js`, `data.js`, `styles.css`, logos): 32 ecrãs S01 a S32 com dados sintéticos, marca navy, gold, teal, sand e IBM Plex Sans conforme o briefing.
- [Proposta] O protótipo serve para validar fluxos com a equipa; não é código de produção (RK-21). O design system está em `04_DESIGN_SYSTEM/DESIGN_SYSTEM.md` .

## 10. Segurança

Base: `05_SECURITY_COMPLIANCE/` (modelo de ameaças com 26 riscos, arquitetura de segurança, matriz de acessos, desenho do cofre, avaliação RGPD).

- [Proposta] Alvo OWASP ASVS nível 2, com nível 3 para cofre, papéis, auditoria e funções privilegiadas. MFA obrigatório para toda a equipa. RLS com negação por defeito.
- [Proposta] Cofre M04: delegação oficial primeiro; senhas só por exceção com autorização escrita do cliente; o ERP guarda referências e metadados, o segredo fica em gestor externo (Bitwarden ou 1Password, UE) ou recusa-se a opção B e aprova-se o cofre na aplicação (DR-25).
- [Facto verificado] O Excel de acessos atual é o maior risco identificado (R-01, pontuação 20), sem ter sido visto: depende de DR-02.
- [Proposta] 8 papéis (SG, CC, TC, AF, AD, AU e papéis do portal), segregação de funções (quatro olhos com exceção registada), acessos temporários até 30 dias, revelações com justificação e MFA recente.
- RGPD: [Hipótese] o gabinete é subcontratante dos dados dos clientes; AIPD recomendada para M04, M12 a M14, M15 e M16; parecer de jurista necessário (DR-29).
- Riscos pré-condição do arranque: R-01, R-01b, R-02, R-03, R-04, R-05, R-06, R-08 (`RISK_REGISTER.md`).

## 11. Migração

Base: `08_DATA_MIGRATION/`.

- [Facto verificado] Sem os Excel, as medições de qualidade e o mapeamento real de campos estão Bloqueados; só existem o modelo do relatório, o protocolo de auditoria e a ferramenta `tools/audit_excel.py`.
- [Proposta] Fases: auditoria, extração só leitura com hash, staging com RLS, transformação, carga, validação por amostragem, corrida paralela com comparação semanal, cutover com janela de rollback, eliminação do Excel de acessos.
- [Proposta] Credenciais em claro, se existirem, seguem fluxo à parte e nunca entram nos ficheiros intermédios gerais; rotação após migração.
- [Proposta] Estados só por cor são mapeados por tabela cor para estado aprovada pelo responsável; NIF validado por algoritmo a confirmar com fonte oficial.
- Pendente: DR-01 a DR-05.

## 12. Roadmap

Base: `MASTER_ROADMAP.md`. [Proposta] em 7 operações.

| Operação | Conteúdo | Semanas-pessoa [Hipótese] |
|---|---|---|
| RD-02 | Validação e fundações, G1 | 3 a 4 |
| RD-03 | Núcleo: clientes, equipa, permissões, auditoria, MFA | 6 a 8 |
| RD-04 | Motor de obrigações, mapa mensal, calendário | 8 a 12 |
| RD-05 | Cofre por referência, migração, cutover | 4 a 6 |
| RD-06 | Tarefas, fecho, documentos, pedidos, contratos | 10 a 14 |
| RD-07 | Honorários, horas, rentabilidade, portal | 12 a 16 |
| RD-08 | Integrações e otimização | 6 a 10 |

## 13. Estimativa de esforço e custos [Hipótese]

Todos os números desta secção são [Hipótese] sem base histórica (RK-18) e devem ser revistos após DR-01, DR-07 e G1.

Pressupostos explícitos:
1. Equipa de referência: 1 programador sénior full-stack (React, TypeScript, Supabase/Postgres) a tempo inteiro, 0,3 de desenho e testes, 0,1 a 0,2 de CC para validação. Duas pessoas a programar reduzem o prazo em cerca de 1,5 vezes, não 2.
2. A unidade é a semana-pessoa de trabalho de programação, incluindo testes e documentação técnica. Não inclui tempo de espera por decisões ou por dados.
3. O âmbito é o do PRD (200 FR; 77 P0 e 55 P1) mais os 32 ecrãs, com o protótipo como referência visual.
4. Não inclui: jurista, AIPD, teste de intrusão, formação, licenças de software contabilístico, integrações de terceiros pagas.
5. Reserva de contingência sugerida: 25%.

Esforço: MVP (RD-02 a RD-05) 21 a 30 semanas-pessoa; total 49 a 70 semanas-pessoa; com 25% de contingência, 61 a 88.

Custo de desenvolvimento ilustrativo: o custo por semana-pessoa não é um dado do projeto. Como exemplo de cálculo, com um valor de substituição de 1 200 EUR por semana-pessoa (placeholder, a substituir pelo valor real): MVP 25 200 a 36 000 EUR; total 58 800 a 84 000 EUR, antes da contingência.

Custo recorrente de infraestrutura (preços públicos consultados em 2026-12-09, sem IVA, `ARCHITECTURE_PROPOSAL.md` secção 9, 10 utilizadores internos por hipótese):

| Item | Cloudflare | Vercel |
|---|---|---|
| Base (Supabase Pro 25 USD, staging 10 USD, alojamento) | 40 USD/mês | 55 USD/mês |
| Base com gestor de palavras-passe (Bitwarden Teams, 10 utilizadores, 40 USD) | 80 USD/mês | 95 USD/mês |
| PITR 7 dias, só se RPO de minutos (DR-21) | +100 USD/mês | +100 USD/mês |

Alternativa comprar [Facto verificado, preços públicos, por validar]: Konta 35 EUR/mês até 100 clientes e 62 EUR/mês até 200; ContaCRM 49 a 99 EUR/mês; ACCGES 1 200 a 4 800 EUR/ano. A comparação com construir só faz sentido depois do G1, porque as soluções podem não cobrir os requisitos P0.

## 14. Riscos e bloqueios

Base: `RISK_REGISTER.md` (26 riscos de segurança e 24 de projeto).

Bloqueios reais [Facto verificado]:
1. Excel indisponíveis (DR-01): bloqueia validação de estados, colunas, importação (FR-M02-008), migração histórica e a decisão do mapa por período ou por prazo.
2. Mockups preliminares indisponíveis (DEP-07).
3. CC não designado (DR-07): bloqueia a publicação das regras e, por isso, a produção do M05.
4. Alojamento, plano e região Supabase por confirmar (DR-17, DR-18).

Riscos de maior pontuação: R-01 (20), R-03 (20), RK-01 (20), RK-07, RK-17, R-05 (16), e os de pontuação 15: R-01b, R-02, R-08, RK-02, RK-03, RK-19.

## 15. Decisões para o Luiz

Registo completo em `DECISION_REGISTER.md` (DR-01 a DR-35). As 12 bloqueantes:

1. DR-01: entregar os três Excel e os mockups.
2. DR-02: confirmar senhas em claro no Excel de acessos e autorizar o tratamento.
3. DR-07: designar o CC que valida as regras e as prorrogações.
4. DR-08: "Em atraso" pelo prazo legal ou interno; mapa por período ou por prazo.
5. DR-17: alojamento Vercel ou Cloudflare.
6. DR-18: planos e região Supabase e Vercel.
7. DR-19: evolução do `crm/` ou aplicação nova; repositório; stack.
8. DR-25: modelo do cofre M04.
9. DR-27: papéis, carteiras e quem administra.
10. DR-29: jurista de proteção de dados e AIPD.
11. DR-31: âmbito do MVP.
12. DR-32: construir vs comprar e portão G1.

Decisões já aprovadas: DA-01 a DA-11 (briefing).

## 16. Resultado da revisão independente

GO CONDICIONAL, só para RD-02 e a fase F0 (fundações); NO-GO para código de produção de M04, M05 e M06 até cumprir as condições. Detalhe, 20 achados (0 P0, 2 P1) e notas em `07_TESTING/INDEPENDENT_REVIEW.md`.

## 17. Parecer provisório

[Proposta] Estado provisório: a documentação é suficiente para decidir o arranque de RD-02, não para iniciar a construção do mapa mensal nem do cofre.

- O que está sólido: diagnóstico do CRM, âmbito e requisitos rastreáveis, arquitetura coerente, modelo de ameaças, estratégia de migração e protótipo para validar fluxos.
- O que não está validado: tudo o que depende dos três Excel, dos mockups, das entrevistas e do CC. As regras fiscais são pesquisa com fonte, não são regras aprovadas.
- Recomendação: avançar com RD-02 (dados, decisões, G1, fundações) e não escrever código de produção do M05, M06 e M04 antes de DR-01, DR-07, DR-25 e G1.
- Este parecer será revisto quando `07_TESTING/INDEPENDENT_REVIEW.md` existir e quando as decisões bloqueantes forem respondidas.
