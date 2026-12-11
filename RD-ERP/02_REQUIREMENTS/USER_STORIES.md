Estado: Proposto

# Histórias de utilizador do Razão Dinâmica ERP

Agente: A01 Chief Product Architect. Data: 2026-12-09.

Formato: "Como <papel>, quero <capacidade>, para <benefício>." Personas e papéis em `PRODUCT_REQUIREMENTS_DOCUMENT.md` secção 3. Prioridade herdada do FR de maior prioridade ligado. As histórias são [Proposta] e devem ser validadas nas entrevistas (`01_DISCOVERY/PROCESS_MAPPING.md` secção 6). Critérios de aceitação em `ACCEPTANCE_CRITERIA.md` pelo ID do FR.

## 1. Sócio/Gestor (SG)

| ID | História | FR | Módulo | Prioridade |
|---|---|---|---|---|
| US-001 | Como SG, quero ver de manhã quantas obrigações do mês estão em cada estado e quais estão em atraso, para agir antes de haver coimas. | FR-M01-001, FR-M01-002, FR-M01-010 | M01 | P0 |
| US-002 | Como SG, quero filtrar o dashboard por carteira e escritório, para acompanhar cada equipa. | FR-M01-003 | M01 | P0 |
| US-003 | Como SG, quero saber que clientes ativos não têm CC responsável ou perfil fiscal validado, para fechar falhas de cobertura. | FR-M01-004 | M01 | P1 |
| US-004 | Como SG, quero ver a carga de cada colaborador, para redistribuir trabalho nos picos. | FR-M01-005, FR-M08-006 | M01, M08 | P1 |
| US-005 | Como SG, quero aprovar mudanças de carteira, para garantir que cada cliente tem sempre um CC responsável. | FR-M02-005, FR-M18-003 | M02, M18 | P0 |
| US-006 | Como SG, quero aprovar acessos temporários com prazo, para cobrir férias sem alargar carteiras. | FR-M18-006, FR-M04-005 | M18, M04 | P1 |
| US-007 | Como SG, quero aprovar a reabertura de um fecho com motivo, para controlar alterações a períodos fechados. | FR-M09-004 | M09 | P1 |
| US-008 | Como SG, quero um relatório de cumprimento por período e responsável, e exportações Excel padronizadas, para medir a pontualidade do gabinete. | FR-M19-002, FR-M19-001 | M19 | P1 |
| US-009 | Como SG, quero ver honorários vencidos por cliente, para decidir cobranças. | FR-M01-006, FR-M11-003, FR-M11-004 | M01, M11 | P2 |
| US-010 | Como SG, quero ver a rentabilidade por cliente, para rever avenças. | FR-M16-001, FR-M01-007 | M16 | P2 |
| US-011 | Como SG, quero executar a checklist de saída de um colaborador no próprio dia, para que não mantenha acessos. | FR-M18-007, FR-M18-010, FR-M04-010 | M18, M04 | P0 |

## 2. Contabilista certificado (CC)

| ID | História | FR | Módulo | Prioridade |
|---|---|---|---|---|
| US-020 | Como CC, quero registar e validar o perfil fiscal de um cliente com data de início, para que as obrigações certas sejam geradas a partir do período correto. | FR-M03-003, FR-M03-004 | M03, M06 | P0 |
| US-021 | Como CC, quero criar uma nova versão de uma regra de obrigação com vigência e fonte, para refletir alterações legais sem mexer no passado. | FR-M06-002, FR-M06-003, FR-M06-004, FR-M06-018 | M06 | P0 |
| US-022 | Como CC, quero validar regras criadas por outro colega e vê-las bloqueadas se os testes de datas falharem, para garantir que nada errado chega à produção. | FR-M06-009, FR-M06-010, FR-M06-015 | M06 | P0 |
| US-023 | Como CC, quero pré-visualizar o impacto de uma nova versão, para saber que clientes ganham ou perdem obrigações. | FR-M06-012 | M06 | P1 |
| US-024 | Como CC, quero registar uma prorrogação por despacho apenas para a fase afetada, para que os prazos se ajustem sem alterar a regra. | FR-M06-008, FR-M07-005 | M06, M07 | P0 |
| US-025 | Como CC, quero desativar uma obrigação para um cliente específico com motivo, para tratar exceções sem mudar a regra geral. | FR-M06-016 | M06 | P0 |
| US-026 | Como CC, quero marcar uma obrigação como Submetida só com comprovativo anexado, para ter prova do cumprimento. | FR-M05-004, FR-M05-012, FR-M05-005 | M05 | P0 |
| US-027 | Como CC, quero rever o trabalho do técnico e devolvê-lo ou marcá-lo como Pronta para submissão, para assegurar a segregação de funções. | FR-M05-004 | M05 | P0 |
| US-028 | Como CC, quero marcar uma obrigação como Não aplicável com motivo, para que o mapa reflita a realidade sem esconder decisões. | FR-M05-016 | M05 | P0 |
| US-029 | Como CC, quero aprovar o fecho mensal de um cliente a partir da checklist, para formalizar o fim do período. | FR-M09-001, FR-M09-003 | M09 | P1 |
| US-030 | Como CC, quero pedir acesso a uma credencial de portal indicando para que obrigação é, para trabalhar com rastreabilidade. | FR-M04-004, FR-M03-007 | M04, M03 | P0 |
| US-031 | Como CC, quero ver a vista anual das obrigações anuais da minha carteira, para planear o fecho anual. | FR-M05-018 | M05 | P1 |
| US-033 | Como CC, quero um catálogo de obrigações com as fases aplicáveis a cada uma, para que o mapa mostre só as fases que existem. | FR-M06-001 | M06 | P0 |
| US-034 | Como CC, quero definir prazos internos por obrigação e ver os prazos ajustados a fins de semana, feriados e agosto, para planear com margem. | FR-M06-006, FR-M06-007, FR-M22-002 | M06, M22 | P0 |
| US-035 | Como CC, quero regras com janelas, prestações e prazos relativos a eventos, para cobrir IRS, IMI e comunicações por evento. | FR-M06-005 | M06 | P1 |
| US-036 | Como CC, quero que as instâncias sejam geradas todos os meses sem duplicados e guardem a versão de regra usada, para confiar no mapa. | FR-M06-011, FR-M06-013 | M06 | P0 |
| US-037 | Como CC, quero ser alertado quando a data calculada difere da data oficial publicada pela AT, para corrigir antes do prazo. | FR-M06-014 | M06 | P1 |
| US-038 | Como CC, quero mudar o estado de um cliente (por exemplo, para Em saída) com as verificações necessárias, para que o motor deixe de gerar obrigações na data certa. | FR-M02-004 | M02 | P0 |
| US-039 | Como CC, quero ver o histórico de alterações dos dados de um cliente, para saber quem mudou o quê. | FR-M02-011 | M02 | P0 |
| US-032 | Como CC, quero ver no calendário os prazos legais e internos da minha carteira, para planear a semana. | FR-M07-001, FR-M07-002, FR-M07-003, FR-M07-004 | M07 | P0 |

## 3. Técnico de contabilidade (TC)

| ID | História | FR | Módulo | Prioridade |
|---|---|---|---|---|
| US-040 | Como TC, quero abrir o mapa do mês só com os meus clientes e filtrar por obrigação, para saber o que fazer hoje. | FR-M05-001, FR-M05-002, FR-M05-007, FR-M05-003 | M05 | P0 |
| US-041 | Como TC, quero mudar o estado de uma célula com o teclado e ver logo o resultado, para trabalhar depressa. | FR-M05-004, FR-M05-019 | M05 | P0 |
| US-042 | Como TC, quero ver o prazo legal e o interno de cada célula, para priorizar. | FR-M05-006 | M05 | P0 |
| US-043 | Como TC, quero marcar várias células de uma vez como Em execução, para atualizar o mapa em segundos. | FR-M05-009 | M05 | P0 |
| US-044 | Como TC, quero ser avisado se um colega alterou a mesma célula, para não apagar o trabalho dele. | FR-M05-010, FR-M05-015 | M05 | P0 |
| US-045 | Como TC, quero bloquear uma célula indicando o motivo (por exemplo, acesso indisponível), para que o CC saiba porque está parada. | FR-M05-017 | M05 | P0 |
| US-046 | Como TC, quero ver o histórico de uma célula, para saber quem fez o quê. | FR-M05-011 | M05 | P0 |
| US-047 | Como TC, quero escolher as colunas que vejo e guardar a vista, para não perder tempo a configurar. | FR-M05-008, FR-M05-024, FR-M05-014 | M05 | P0 |
| US-048 | Como TC, quero comentar uma célula e mencionar um colega, para resolver dúvidas sem email. | FR-M05-020 | M05 | P1 |
| US-049 | Como TC, quero tarefas recorrentes com checklist ligadas às obrigações, para não esquecer passos. | FR-M08-001, FR-M08-002, FR-M08-003, FR-M08-007 | M08 | P1 |
| US-050 | Como TC, quero pedir documentos ao cliente e guardar o histórico de insistências, para provar que pedi a tempo. | FR-M13-001, FR-M13-004 | M13 | P1 |
| US-051 | Como TC, quero ver o progresso por cliente e por coluna, para saber quanto falta no mês. | FR-M05-013 | M05 | P0 |

## 4. Administrativo/Financeiro (AF)

| ID | História | FR | Módulo | Prioridade |
|---|---|---|---|---|
| US-060 | Como AF, quero criar um cliente com NIF validado, para evitar erros e duplicados. | FR-M02-001, FR-M02-002, FR-M02-003, FR-M02-012 | M02 | P0 |
| US-061 | Como AF, quero importar a lista de clientes do Excel com pré-visualização e relatório de erros, para migrar sem retrabalho. | FR-M02-008 | M02 | P0 |
| US-062 | Como AF, quero pesquisar e filtrar clientes e exportar a lista, para responder a pedidos internos. | FR-M02-007, FR-M02-009, FR-M02-010 | M02 | P0 |
| US-063 | Como AF, quero registar contactos e serviços contratados de cada cliente, para que a ficha esteja completa. | FR-M03-005, FR-M02-006 | M03, M02 | P0 |
| US-064 | Como AF, quero registar contratos e versões da avença, para ter os valores em vigor. | FR-M10-001, FR-M10-002 | M10 | P1 |
| US-065 | Como AF, quero que o fim de um contrato desencadeie a revogação de acessos, para não ficar com credenciais de ex-clientes. | FR-M10-006, FR-M04-008 | M10, M04 | P1 |
| US-066 | Como AF, quero registar a referência à fatura emitida no software certificado, para controlar recebimentos sem emitir documentos fiscais. | FR-M11-002, FR-M11-005 | M11 | P2 |
| US-067 | Como AF, quero arquivar um cliente com motivo, para o retirar das listas sem perder dados. | FR-M02-014 | M02 | P1 |

## 5. Administrador (AD)

| ID | História | FR | Módulo | Prioridade |
|---|---|---|---|---|
| US-080 | Como AD, quero criar utilizadores com papel e obrigar a MFA antes de qualquer acesso a dados, para proteger dados de clientes. | FR-M18-001, FR-M18-005, FR-M18-008 | M18 | P0 |
| US-081 | Como AD, quero configurar permissões por papel, módulo e operação, para ajustar o acesso sem alterar código. | FR-M18-002, FR-M18-004 | M18 | P0 |
| US-082 | Como AD, quero desativar uma conta e terminar todas as sessões de imediato, para responder a saídas e incidentes. | FR-M18-007 | M18 | P0 |
| US-083 | Como AD, quero manter listas (serviços, motivos, escritórios) e feriados por ano, para que o sistema reflita o gabinete. | FR-M22-001, FR-M22-004, FR-M22-005, FR-M22-006 | M22 | P0 |
| US-084 | Como AD, quero ver o catálogo de integrações com a classificação de cada uma, para saber o que está disponível. | FR-M21-001, FR-M21-002, FR-M21-007 | M21 | P1 |
| US-085 | Como AD, quero que os papéis atuais do CRM continuem a funcionar, para não interromper o trabalho comercial. | FR-M18-012, FR-M17-001 | M18, M17 | P0 |

## 6. Auditor só leitura (AU) e transversal

| ID | História | FR | Módulo | Prioridade |
|---|---|---|---|---|
| US-090 | Como AU, quero consultar e exportar o registo de auditoria por cliente e período, para verificar o cumprimento. | FR-M20-001, FR-M20-005 | M20 | P0 |
| US-091 | Como SG, quero ter a certeza de que ninguém altera ou apaga a auditoria, para que seja prova fiável. | FR-M20-002, FR-M20-003 | M20 | P0 |
| US-092 | Como SG, quero ver quem revelou acessos e exportou dados, para detetar abusos. | FR-M20-004, FR-M20-008 | M20 | P0 |
| US-093 | Como SG, quero que a auditoria seja eliminada só no fim do prazo de retenção e de forma registada, para cumprir o RGPD. | FR-M20-007 | M20 | P1 |

## 7. Ficha 360 e acessos (vários papéis)

| ID | História | FR | Módulo | Prioridade |
|---|---|---|---|---|
| US-100 | Como CC ou TC, quero abrir a ficha de um cliente e ver num ecrã o resumo, as obrigações abertas e os alertas, para ter contexto sem abrir ficheiros. | FR-M03-001, FR-M03-002, FR-M03-006, FR-M03-008 | M03 | P0 |
| US-101 | Como CC, quero registar os acessos de cada cliente indicando o tipo (nomeação, subutilizador, segredo externo), para saber como o gabinete acede a cada portal. | FR-M04-001, FR-M04-003, FR-M04-011 | M04 | P0 |
| US-102 | Como SG, quero ter garantia técnica de que o ERP nunca guarda senhas, para reduzir o risco de fuga. | FR-M04-002, FR-M04-006, FR-M03-014 | M04 | P0 |
| US-103 | Como CC, quero ser avisado de autorizações a expirar e rotações em atraso, para não ficar sem acesso num prazo. | FR-M04-007 | M04 | P1 |
| US-104 | Como SG, quero revelar o NISS ou IBAN de um cliente só com MFA e motivo, para proteger dados pessoais. | FR-M03-013 | M03 | P1 |

## 8. Comercial (M17)

| ID | História | FR | Módulo | Prioridade |
|---|---|---|---|---|
| US-110 | Como gestor comercial, quero converter um lead ganho em cliente com os dados já preenchidos, para não reintroduzir informação. | FR-M17-002, FR-M17-004, FR-M17-005 | M17, M02 | P1 |
| US-111 | Como CC, quero que a conversão crie a checklist de onboarding, para que nenhum passo fique esquecido. | FR-M17-003, FR-M08-008 | M17, M08 | P1 |

## 9. Documentos (M12)

| ID | História | FR | Módulo | Prioridade |
|---|---|---|---|---|
| US-120 | Como TC, quero guardar documentos por cliente e período com versões, ligados às obrigações, para encontrar a prova rapidamente. | FR-M12-001, FR-M12-002, FR-M12-004, FR-M12-005 | M12 | P1 |

## 10. Migração (M05)

| ID | História | FR | Módulo | Prioridade |
|---|---|---|---|---|
| US-130 | Como SG, quero trazer os estados recentes do Excel do mapa mensal para o ERP sem os dar como concluídos por engano, para arrancar com o histórico certo. | FR-M05-022 | M05 | P1 |

## 11. Cliente (portal, fase F3)

| ID | História | FR | Módulo | Prioridade |
|---|---|---|---|---|
| US-140 | Como PA, quero enviar documentos do mês pelo portal, para não usar email ou WhatsApp. | FR-M14-003, FR-M13-006 | M14 | P2 |
| US-141 | Como PA, quero ver o estado das minhas obrigações, para saber se está tudo em dia. | FR-M14-004 | M14 | P2 |
| US-142 | Como PA, quero gerir os utilizadores da minha empresa no portal, para controlar quem envia documentos. | FR-M14-002, FR-M14-006 | M14 | P2 |
| US-143 | Como SG, quero ter testes que provem que um cliente nunca vê dados de outro, para cumprir o sigilo. | FR-M14-001 | M14 | P2 |

## Decisões pendentes para o Luiz

1. Validar as histórias nas entrevistas por papel e acrescentar histórias reais (especialmente de AF e TC).
2. Confirmar quem faz a conversão de leads (US-110): o papel `gestor` atual do CRM corresponde a SG, a um papel comercial novo, ou a ambos.
