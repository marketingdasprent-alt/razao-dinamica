Estado: Proposto

# Documento de requisitos de produto (PRD) do Razão Dinâmica ERP

Agente: A01 Chief Product Architect. Data: 2026-12-09. Operação RD-01.

Insumos: `00_PROJECT_MANAGEMENT/RD-01_BRIEF.md`, `01_DISCOVERY/CURRENT_STATE_ANALYSIS.md`, `01_DISCOVERY/PROCESS_MAPPING.md`, `01_DISCOVERY/FISCAL_OBLIGATIONS_RESEARCH.md`, `01_DISCOVERY/PORTUGAL_ERP_BENCHMARK.md`, `03_ARCHITECTURE/ARCHITECTURE_PROPOSAL.md`, `05_SECURITY_COMPLIANCE/ACCESS_CONTROL_MATRIX.md`, `05_SECURITY_COMPLIANCE/CREDENTIAL_VAULT_DESIGN.md`, `08_DATA_MIGRATION/EXCEL_FIELD_MAPPING.md`. Os requisitos de M05 a M09 e M13 estão alinhados com `03_ARCHITECTURE/OBLIGATIONS_ENGINE_DESIGN.md` (agente A10), revisto em 2026-12-09.

Este documento não acrescenta fontes externas novas além da referência WCAG indicada em `NON_FUNCTIONAL_REQUIREMENTS.md`.

Documentos irmãos nesta pasta: `FUNCTIONAL_REQUIREMENTS.md` (FR), `NON_FUNCTIONAL_REQUIREMENTS.md` (NFR), `BUSINESS_RULES.md` (BR), `USER_STORIES.md` (US), `ACCEPTANCE_CRITERIA.md` (AC), `TRACEABILITY_MATRIX.md`.

## 1. Visão

[Proposta] Um único sistema interno onde a equipa da Razão Dinâmica sabe, para cada cliente e cada período, que obrigações se aplicam, em que fase está cada uma, quem é responsável, o que falta para a cumprir e com que evidência foi cumprida. O ERP começa por substituir os três ficheiros Excel operacionais e cresce, por fases, para documentos, tarefas, honorários, horas, rentabilidade e portal do cliente.

O ERP não substitui o software de contabilidade nem o software de faturação certificado. Regista estado, prazos, responsabilidades, evidências e referências a documentos emitidos nesses sistemas.

## 2. Problemas a resolver

Todos os problemas abaixo são [Hipótese] até haver entrevistas e acesso aos ficheiros Excel (`CURRENT_STATE_ANALYSIS.md`, secção 9).

| ID | Problema | Origem | Consequência provável |
|---|---|---|---|
| PB-01 | O estado mensal das obrigações vive numa grelha Excel sem histórico, sem distinção entre submissão, aceitação e pagamento | `PROCESS_MAPPING.md` P05, P06, P07 | "Submetida" confundida com "paga"; atrasos detetados tarde |
| PB-02 | As obrigações aplicáveis a cada cliente são deduzidas de memória a partir do enquadramento | P01 | Obrigação esquecida quando o enquadramento muda |
| PB-03 | Credenciais de portais de clientes guardadas num Excel | P10, `CREDENTIAL_VAULT_DESIGN.md` secção 6 | Fuga de dados de terceiros, offboarding impossível, ausência de registo de consultas |
| PB-04 | Dados de clientes num Excel sem validação (NIF, regime, responsável) | P01 | Duplicados, responsável indefinido, dados desatualizados |
| PB-05 | Prazos legais e prorrogações acompanhados manualmente | `FISCAL_OBLIGATIONS_RESEARCH.md` secção 1 | Prazos errados quando há despachos de prorrogação parciais |
| PB-06 | Sem evidência centralizada de submissões e pedidos ao cliente | P02, P05, P11 | Dificuldade em demonstrar cumprimento ou falta de colaboração do cliente |
| PB-07 | Sem visão de carga da equipa nem de rentabilidade | P09 | Avenças desatualizadas, picos de trabalho mal distribuídos |
| PB-08 | O CRM atual só cobre leads; não há passagem estruturada de lead ganho para cliente | `CURRENT_STATE_ANALYSIS.md` secção 8 | Dados reintroduzidos à mão no onboarding |

## 3. Personas (por papel)

Papéis de `ACCESS_CONTROL_MATRIX.md`, secção 2. Responsabilidades de `PROCESS_MAPPING.md`, secção 1. Uma pessoa pode acumular papéis de equipa.

| Código | Persona | Objetivo principal no ERP | Ecrãs mais usados | Dores atuais [Hipótese] |
|---|---|---|---|---|
| SG | Sócio/Gestor | Ver riscos de incumprimento, carga da equipa, carteiras e (mais tarde) rentabilidade | S03, S08, S20, S22 | Não tem visão consolidada sem abrir vários Excel |
| CC | Contabilista certificado | Garantir que todas as obrigações da carteira são cumpridas; validar enquadramentos e regras do motor; aprovar | S06, S08, S09, S27 | Responsabilidade legal sem rastreio fiável de quem fez o quê |
| TC | Técnico de contabilidade | Saber o que fazer hoje, atualizar estados, anexar evidências | S08, S09, S11, S12, S13 | Atualiza células no Excel sem histórico; conflitos de edição |
| AF | Administrativo/Financeiro | Manter dados de clientes, contratos, honorários e pedidos de documentos | S04, S05, S15, S16, S18 | Dados dispersos, cobranças sem alerta |
| AD | Administrador | Gerir utilizadores, papéis, configurações e integrações sem ver conteúdo fiscal | S22, S23, S26, S27 | Gestão manual de contas e permissões |
| AU | Auditor só leitura | Consultar e exportar evidências por prazo limitado | S24, S25 | Recolha manual de provas |
| PA/PU | Cliente (portal, fase posterior) | Enviar documentos, responder a pedidos, ver estado | S28 a S32 | Pedidos por email e WhatsApp dispersos |

## 4. Objetivos e métricas de sucesso

Linhas de base desconhecidas: nenhuma métrica atual do gabinete foi medida. Os alvos são [Proposta] e precisam de aprovação (Decisão pendente 6).

| ID | Objetivo | Métrica | Alvo proposto | Como medir |
|---|---|---|---|---|
| OBJ-01 | Retirar os três Excel de uso operacional | Número de ficheiros Excel em uso para controlo de clientes, acessos e mapa mensal | 0, até 60 dias após a entrada em produção do MVP | Declaração do SG + eliminação registada do Excel de acessos (`CREDENTIAL_VAULT_DESIGN.md` secção 7) |
| OBJ-02 | Nenhum segredo de cliente no ERP | Colunas ou notas com segredos detetadas | 0 | Teste automático de schema (FR-M04-002) e aviso de padrões (FR-M04-006) |
| OBJ-03 | Cobertura do mapa | Percentagem de clientes ativos com perfil fiscal validado e instâncias geradas no mês corrente | 100% | Indicador FR-M01-004 |
| OBJ-04 | Cumprimento atempado | Percentagem de instâncias submetidas até ao prazo legal efetivo | Linha de base a medir nos 3 primeiros meses; alvo definido depois | Relatório FR-M19-002 |
| OBJ-05 | Rastreabilidade | Percentagem de instâncias "Submetida" com evidência anexada | 100% (imposto por BR-016) | Consulta à base |
| OBJ-06 | Revelações justificadas | Percentagem de revelações de acessos com justificação ligada a obrigação ou tarefa | 100% | Registo M20 e reconciliação FR-M04-009 |
| OBJ-07 | Adoção | Percentagem de utilizadores internos ativos semanalmente | Pelo menos 90% após 4 semanas | Último acesso (já registado no CRM) |
| OBJ-08 | Fiabilidade do motor | Divergências entre datas calculadas e datas oficiais AT do ano de referência | 0 antes de publicar cada versão de regra | Testes FR-M06-015 |

## 5. Âmbito por fase

Prioridades usadas em `FUNCTIONAL_REQUIREMENTS.md`: P0 obrigatório no MVP; P1 necessário logo após o MVP ou no MVP se houver capacidade; P2 fases seguintes; P3 futuro ou opcional.

Fases alinhadas com `ARCHITECTURE_PROPOSAL.md` secção 7, com uma alteração [Proposta]: os metadados de acessos (M04 por referência) entram no MVP porque o Excel de acessos é um dos três processos a substituir primeiro (brief, "Prioridade"). A arquitetura colocava M04 na F3.

| Fase | Conteúdo | Saída esperada |
|---|---|---|
| F0 Fundações | Repositório, Supabase CLI, staging, CI, baseline do schema atual, testes do CRM a verde | Sem alterações funcionais (ver ARCHITECTURE_PROPOSAL F0) |
| **F1 MVP: substituir os 3 Excel** | M02 clientes; M03 ficha parcial (resumo, dados gerais e fiscais, contactos, obrigações, acessos, histórico); M04 cofre por referência (metadados, fluxo de revelação com registo, sem segredos no ERP); M05 mapa mensal; M06 motor de obrigações (regras validadas por CC); M07 calendário fiscal; M18 papéis, carteiras e MFA; M20 auditoria; M01 dashboard mínimo; importação Excel (M02) e exportação Excel (M05) | Excel de clientes, acessos e mapa mensal retirados de uso |
| F2 Operação | M08 tarefas, M09 fecho mensal, M12 documentos, M13 pedidos de documentos, M17 conversão de lead e onboarding, M10 contratos, M19 relatórios base, M21 email e outbox | Ciclo mensal completo dentro do ERP |
| F3 Financeiro e portal | M11 honorários (sem emissão fiscal), M15 horas, M16 rentabilidade, M14 portal do cliente | Rentabilidade e colaboração com o cliente |
| F4 Integrações e otimização | M21 integrações dependentes de fornecedor ou autorização; M19 relatórios agendados; funcionalidades P3 | Menos trabalho manual |

O MVP tem 77 requisitos P0 e 55 P1, num total de 200 FR (ver contagens em `FUNCTIONAL_REQUIREMENTS.md`, secção 3).

## 6. Fora de âmbito

1. Emissão de faturas, recibos ou qualquer documento fiscal (M11 guarda só referências ao software certificado, BR-030).
2. Substituir o software de contabilidade ou de processamento salarial.
3. Submissão automática de declarações na AT ou na Segurança Social por robôs próprios (M21: "Fora do âmbito inicial"; avaliar compra, `PORTUGAL_ERP_BENCHMARK.md` "Construir vs comprar").
4. Guardar senhas de clientes na base do ERP (ADR-004, `CREDENTIAL_VAULT_DESIGN.md`).
5. Regiões Autónomas e feriados municipais no motor, até decisão (`FISCAL_OBLIGATIONS_RESEARCH.md` secção 8).
6. Aplicação móvel nativa. O backoffice é web, desktop primeiro, utilizável em tablet e com funções essenciais a 375 px (NFR).
7. Contabilidade analítica e gestão de recursos humanos do próprio gabinete.
8. Migração histórica completa do mapa mensal além do período a definir (Decisão pendente 4).

## 7. Pressupostos

Todos [Hipótese] até confirmação.

1. Número de clientes ativos da ordem das centenas; dimensionamento de referência 300 clientes e 25 colunas de obrigações por mês (usado só para metas de desempenho; o volume real é desconhecido).
2. Número de utilizadores internos da ordem de poucas dezenas (ARCHITECTURE_PROPOSAL secção 9 usa 10 para custos).
3. A equipa trabalha por carteira de clientes com um CC responsável por cliente (`ACCESS_CONTROL_MATRIX.md` secção 5; Decisão pendente 2 desse documento).
4. Existe pelo menos um contabilista certificado disponível para validar as regras do motor antes de produção.
5. O CRM atual continua em produção durante todas as fases, sem regressões (ARCHITECTURE_PROPOSAL princípio 2).
6. A equipa aceita trabalhar com MFA obrigatório.
7. Os mecanismos oficiais de representação (nomeação de CC, subutilizadores AT, representação SS) cobrem a maioria dos acessos (`CREDENTIAL_VAULT_DESIGN.md` secção 2; a confirmar por CC).

## 8. Dependências

| ID | Dependência | Bloqueia | Estado |
|---|---|---|---|
| DEP-01 | Entrega dos três ficheiros Excel (anonimizados) | Importação (FR-M02-008), migração histórica (FR-M05-022), validação dos estados e colunas reais | Bloqueado |
| DEP-02 | CC designado para validar regras do motor e prorrogações | Publicação de regras (FR-M06-009, FR-M06-010) e, por isso, produção do M05 | Por validar |
| DEP-03 | Decisões pendentes de `03_ARCHITECTURE/OBLIGATIONS_ENGINE_DESIGN.md` secção 15 (prazo de referência do atraso, conclusão sem pagamento confirmado, organização do mapa por período ou por prazo) | Detalhe final de M05, M09, M13 | Por validar |
| DEP-04 | Escolha do gestor de palavras-passe externo (Bitwarden ou 1Password, região UE) | FR-M04-003, FR-M04-004 | Por validar |
| DEP-05 | Alojamento (Vercel ou Cloudflare) e região UE do projeto Supabase | F0 | Por validar |
| DEP-06 | Decisão construir vs comprar (secção 9) | Início da construção de M05 e M06 | Por validar |
| DEP-07 | Mockups do responsável (a lista oficial de ecrãs já existe, secção 10) | Desenho dos ecrãs S01 a S32 | Bloqueado (mockups não encontrados) |
| DEP-08 | Entrevistas à equipa (guião em `PROCESS_MAPPING.md` secção 6) | Validação de personas, estados de cliente e transições | Por validar |

## 9. Posição sobre construir vs comprar

Base: `PORTUGAL_ERP_BENCHMARK.md`, secções "Resumo executivo", "Oportunidades de diferenciação" e "Construir vs comprar".

1. [Facto verificado no benchmark] Pelo menos sete soluções portuguesas anunciam um mapa ou central de obrigações por cliente, a preços públicos baixos face ao custo de desenvolvimento.
2. [Hipótese do benchmark] Nenhuma fonte pública mostra o conjunto pedido: 10 estados por célula, fases separadas, motor versionado validado por CC, cofre por referência com revelação justificada, continuidade com o CRM.
3. [Proposta A01] Posição: **avaliar antes de construir o M05 e o M06, e construir o núcleo de dados de clientes desde já**.
   - O núcleo M02, M03, M18 e M20 é necessário em qualquer cenário (integração com o CRM, carteiras, auditoria própria) e pode avançar na F1.
   - Antes de construir M05 e M06, fazer uma avaliação curta (portão G1) de 2 ou 3 soluções (Konta, ACCGES, Quantelis, conforme o benchmark) com dados sintéticos, usando os requisitos P0 de M04, M05, M06 e M07 deste documento como lista de verificação.
   - Critério proposto para comprar: a solução cumpre todos os P0 de segurança (NFR-SEC) e de rastreabilidade (BR-016, BR-020, FR-M05-011), cobre pelo menos 80% dos restantes P0 de M05 a M07, tem contrato de subcontratação RGPD e exportação completa de dados. Caso contrário, construir.
   - A automação de submissão nos portais AT e SS fica sempre fora da construção própria; se for desejada, comprar (classificação M21 "Dependente de fornecedor").
4. Estes requisitos servem os dois caminhos: guião de avaliação se comprar, especificação se construir.

## 10. Ecrãs (lista oficial S01 a S32)

[Decisão aprovada] Lista definida pelo responsável em `00_PROJECT_MANAGEMENT/RD-01_BRIEF.md`, secção "Lista oficial dos 32 ecrãs". A coluna "Acolhe também" indica funções sem ecrã próprio na lista oficial [Proposta de atribuição].

| ID | Ecrã | Módulos | Acolhe também | Fase |
|---|---|---|---|---|
| S01 | Login | M18 | Registo e verificação MFA | F1 |
| S02 | Recuperação de acesso | M18 | Convite e definição de palavra-passe | F1 |
| S03 | Dashboard | M01 | | F1 (mínimo) |
| S04 | Lista de clientes | M02 | Importação e exportação Excel | F1 |
| S05 | Novo cliente | M02 | Edição de cliente | F1 |
| S06 | Ficha individual | M03, M02 | Separadores resumo, dados gerais e fiscais, contactos, obrigações, acessos (metadados), histórico | F1 |
| S07 | Cofre de acessos | M04 | Pedido de acesso, plano de saída do Excel, revogações | F1 |
| S08 | Mapa mensal de obrigações | M05 | Ação em lote, vistas guardadas, configuração de colunas, vista anual | F1 |
| S09 | Detalhe de obrigação | M05, M12 | Fases, prazos, evidências, histórico, comentários | F1 |
| S10 | Calendário fiscal | M07 | | F1 |
| S11 | Tarefas em lista | M08 | | F2 |
| S12 | Tarefas em Kanban | M08 | | F2 |
| S13 | Detalhe de tarefa | M08 | Checklist, subtarefas, dependências | F2 |
| S14 | Fecho mensal | M09 | | F2 |
| S15 | Contratos e avenças | M10 | | F2 |
| S16 | Honorários e cobranças | M11 | | F3 |
| S17 | Gestão documental | M12 | | F2 |
| S18 | Pedidos de documentos | M13 | | F2 |
| S19 | Registo de horas | M15 | | F3 |
| S20 | Rentabilidade | M16 | | F3 |
| S21 | Leads | M17 | Conversão em cliente | Existente; conversão F2 |
| S22 | Equipa | M18 | Carteiras de clientes, checklist de saída | F1 |
| S23 | Permissões | M18 | Papéis, matriz de permissões, acessos temporários | F1 |
| S24 | Relatórios | M19 | | F2 |
| S25 | Auditoria | M20 | | F1 |
| S26 | Integrações | M21 | | F2 |
| S27 | Configurações | M22, M06 | Catálogo de obrigações, regras versionadas e validação CC, prorrogações, feriados, prazos internos, listas | F1 |
| S28 | Portal do cliente: dashboard | M14 | | F3 |
| S29 | Portal do cliente: documentos | M14, M13 | | F3 |
| S30 | Portal do cliente: obrigações | M14 | | F3 |
| S31 | Portal do cliente: honorários | M14, M11 | | F3 |
| S32 | Portal do cliente: comunicações | M14 | | F3 |

Estados de sistema a desenhar para todos os ecrãs (brief): Loading, Empty state, Erro, Sem permissões, Confirmação, Sucesso, Dados indisponíveis, Sessão expirada.

[Proposta] O motor de obrigações (M06) tem uso frequente pelo CC e fluxo próprio de validação; colocá-lo dentro de S27 é suficiente para o MVP, mas pode justificar um ecrã próprio mais tarde.

## Decisões pendentes para o Luiz

1. Aprovar o âmbito do MVP (secção 5), incluindo a antecipação do M04 por referência para a F1.
2. Aprovar a posição construir vs comprar (secção 9) e o portão G1 com demos antes de construir M05 e M06.
3. Definir quantos meses de histórico do mapa mensal migrar (EXCEL_FIELD_MAPPING, decisão 2).
4. Designar o contabilista certificado que valida regras e prorrogações (DEP-02).
5. Aprovar os alvos das métricas OBJ-01 a OBJ-08.
6. Confirmar se o MVP pode entrar em produção sem M17 conversão (fica em F2) e sem portal.
7. Aprovar a atribuição das funções sem ecrã próprio (coluna "Acolhe também" da secção 10), em particular o motor de obrigações dentro de S27.
