Estado: Proposto

# Requisitos funcionais do Razão Dinâmica ERP

Agente: A01 Chief Product Architect. Data: 2026-12-09.

## 1. Convenções

- ID: `FR-Mxx-nnn`, em que `Mxx` é o módulo do brief (M01 a M22).
- Prioridade: **P0** obrigatório no MVP (F1); **P1** logo após o MVP ou no MVP se houver capacidade; **P2** fases F2 e F3; **P3** futuro ou opcional.
- Estado do requisito: **Proposto** (pronto para aprovação), **Por validar** (depende de validação por CC, jurista ou decisão do Luiz), **Bloqueado** (depende dos ficheiros Excel ou de outro insumo em falta).
- Papéis: AD, SG, CC, TC, AF, AU, PA, PU (`05_SECURITY_COMPLIANCE/ACCESS_CONTROL_MATRIX.md`). Toda a leitura e escrita respeita a matriz e a carteira (BR-009 a BR-011); isto não se repete em cada requisito.
- Regras de negócio citadas em `BUSINESS_RULES.md`; critérios de aceitação em `ACCEPTANCE_CRITERIA.md` (um ou mais por cada P0 e P1).
- Os requisitos de M05 a M09 e M13 estão alinhados com `03_ARCHITECTURE/OBLIGATIONS_ENGINE_DESIGN.md` (decisões de orquestração: versão da regra fora da chave natural; "Em atraso" derivado na leitura, 9 estados persistidos).

## 2. Requisitos por módulo

### M01 Dashboard executivo

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M01-001 | Mostrar, para o período corrente, o número de instâncias de obrigação por estado do M05, dentro do âmbito do utilizador. | P0 | Proposto |
| FR-M01-002 | Listar as instâncias em atraso e as que vencem nos próximos N dias úteis (N configurável, M22), com cliente, obrigação, prazo e responsável. | P0 | Proposto |
| FR-M01-003 | Filtrar o dashboard por carteira, responsável e escritório (quando existir o atributo). | P0 | Proposto |
| FR-M01-004 | Indicar clientes ativos sem CC responsável, sem perfil fiscal validado ou sem instâncias geradas no período. | P1 | Proposto |
| FR-M01-005 | Mostrar a carga por pessoa: instâncias abertas e a vencer por responsável. | P1 | Proposto |
| FR-M01-006 | Mostrar honorários por receber e vencidos (dados de M11). | P2 | Proposto |
| FR-M01-007 | Mostrar clientes com menor rentabilidade (dados de M16). | P2 | Proposto |
| FR-M01-008 | Mostrar documentos em falta por cliente (pedidos abertos de M13). | P2 | Proposto |
| FR-M01-009 | Calcular um indicador de risco de incumprimento por cliente (combinação de atrasos, bloqueios e documentos em falta). | P3 | Por validar |
| FR-M01-010 | Cada indicador abre a lista ou o mapa já filtrado pelo critério do indicador. | P0 | Proposto |

### M02 Gestão de clientes

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M02-001 | Criar cliente pessoa singular ou coletiva com nome, NIF, tipo de entidade e estado inicial. | P0 | Proposto |
| FR-M02-002 | Validar o NIF (formato e dígito de controlo) e impedir duplicados entre clientes não arquivados (BR-001, BR-002). | P0 | Proposto |
| FR-M02-003 | Registar CAE principal e secundários, morada fiscal, município fiscal e escritório responsável. | P0 | Proposto |
| FR-M02-004 | Gerir o estado do cliente com transições controladas (BR-004 a BR-007). | P0 | Por validar |
| FR-M02-005 | Atribuir carteira: um CC responsável ativo e zero ou mais técnicos, com datas (BR-009, BR-010). | P0 | Proposto |
| FR-M02-006 | Registar serviços contratados a partir do catálogo de serviços (M22). | P0 | Proposto |
| FR-M02-007 | Lista de clientes com pesquisa por nome e NIF, filtros (estado, responsável, regime IVA, serviço, etiqueta), ordenação e paginação. | P0 | Proposto |
| FR-M02-008 | Importar clientes de Excel com mapeamento de colunas, pré-visualização, validação linha a linha, relatório de erros e reimportação idempotente por NIF (BR-038). | P0 | Bloqueado |
| FR-M02-009 | Exportar a lista filtrada para Excel, respeitando permissões e registando a exportação (BR-036). | P0 | Proposto |
| FR-M02-010 | Atribuir etiquetas livres a clientes e filtrar por etiqueta. | P1 | Proposto |
| FR-M02-011 | Guardar histórico de alterações de cada campo do cliente (autor, data, antes e depois). | P0 | Proposto |
| FR-M02-012 | Alertar possíveis duplicados por nome semelhante ou NIF já usado por cliente arquivado. | P1 | Proposto |
| FR-M02-013 | Registar dados de faturação do cliente (editáveis por AF). | P2 | Proposto |
| FR-M02-014 | Arquivar cliente (apagamento lógico) com motivo, mantendo dados durante a retenção (BR-031, BR-037). | P1 | Proposto |
| FR-M02-015 | Relacionar clientes (grupo económico, sócio de, gerente de). | P3 | Proposto |

### M03 Ficha 360 do cliente

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M03-001 | Separador Resumo: identificação, estado, CC e técnicos, serviços, obrigações abertas do período, alertas (atrasos, bloqueios, acessos a expirar). | P0 | Proposto |
| FR-M03-002 | Separador Dados gerais e fiscais com edição conforme permissão. | P0 | Proposto |
| FR-M03-003 | Perfil fiscal com histórico datado (vigente desde e até) nos campos usados pelo motor M06 (tipo de entidade, regime IVA, regime de rendimento, contabilidade organizada, trabalhadores, operações intracomunitárias, outros da secção 6.1 de `FISCAL_OBLIGATIONS_RESEARCH.md`) (BR-028). | P0 | Por validar |
| FR-M03-004 | Validação do perfil fiscal por CC, com data e autor; perfis não validados não geram obrigações. | P0 | Proposto |
| FR-M03-005 | Contactos do cliente (nome, função, email, telefone, preferências de contacto). | P0 | Proposto |
| FR-M03-006 | Separador Obrigações: instâncias do cliente por período com estado, fases e prazos, ligando ao detalhe da célula do M05. | P0 | Proposto |
| FR-M03-007 | Separador Acessos com os metadados do M04 e o botão "Pedir acesso". | P0 | Proposto |
| FR-M03-008 | Separador Histórico com os eventos de auditoria do cliente (M20). | P0 | Proposto |
| FR-M03-009 | Contas bancárias do cliente com IBAN mascarado. | P2 | Proposto |
| FR-M03-010 | Separadores Contratos, Honorários e Horas (dados de M10, M11, M15). | P2 | Proposto |
| FR-M03-011 | Separadores Tarefas e Documentos (dados de M08, M12, M13). | P2 | Proposto |
| FR-M03-012 | Registo de comunicações com o cliente (data, canal, resumo, anexos). | P2 | Proposto |
| FR-M03-013 | Revelar dados pessoais mascarados (NISS, IBAN, documento de identificação) com permissão R, MFA recente e motivo (BR-040). | P1 | Proposto |
| FR-M03-014 | Notas internas na ficha, com aviso quando o texto contém padrões típicos de senha (BR-035). | P1 | Proposto |

### M04 Cofre de acessos (por referência)

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M04-001 | Registar acesso por cliente com plataforma, tipo de acesso (nomeação CC, representação SS, autorização AT, subutilizador AT, utilizador próprio, segredo externo, sem acesso), titular no gabinete, âmbito, validade, consentimento e estado. | P0 | Proposto |
| FR-M04-002 | O ERP não tem nenhum campo para segredos; um teste automático falha se uma migration criar colunas com nomes proibidos (BR-035). | P0 | Proposto |
| FR-M04-003 | Guardar apenas a referência ao item ou coleção no gestor de palavras-passe externo. | P0 | Por validar |
| FR-M04-004 | Fluxo "Pedir acesso": verificar carteira ou acesso temporário, exigir MFA recente, pedir justificação ligada a obrigação ou tarefa, registar em M20 e só depois mostrar a ligação ao item externo (BR-034). | P0 | Proposto |
| FR-M04-005 | Se o utilizador não estiver na carteira, gerar pedido de acesso temporário para aprovação do SG. | P1 | Proposto |
| FR-M04-006 | Avisar quando notas ou comentários do acesso contêm padrões típicos de senha. | P1 | Proposto |
| FR-M04-007 | Alertar autorizações a expirar e rotações anuais em atraso. | P1 | Proposto |
| FR-M04-008 | Checklist de revogação no fim da relação com o cliente (retirar nomeações, apagar itens externos, comunicar ao cliente, marcar revogado). | P1 | Proposto |
| FR-M04-009 | Reconciliar eventos de visualização do gestor externo com as justificações do ERP (manual na F1, automático depois) e alertar o SG em caso de divergência. | P2 | Por validar |
| FR-M04-010 | Listar, por colaborador, os acessos revelados nos últimos 12 meses (apoio ao offboarding). | P1 | Proposto |
| FR-M04-011 | Estado de migração por acesso ("a migrar para delegação") para acompanhar o plano de saída do Excel. | P0 | Proposto |
| FR-M04-012 | Acesso de emergência (break-glass) com dupla aprovação, validade de 4 h e alerta aos SG. | P2 | Por validar |
| FR-M04-013 | No portal, o cliente vê a lista de acessos que o gabinete detém e pode pedir revogação. | P3 | Por validar |
| FR-M04-014 | Opção de recurso: cofre próprio com encriptação envelope e KMS externo, só se o gestor externo for recusado. | P3 | Por validar |

### M05 Mapa mensal de obrigações

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M05-001 | Grelha com uma linha por cliente e uma coluna por tipo de obrigação, para o mês selecionado. Vista principal por período de referência (trimestrais no último mês do trimestre, com rótulo) e vista alternativa "o que vence este mês" por mês do prazo legal (OBLIGATIONS_ENGINE_DESIGN 5.7, decisão pendente 5 desse documento). Células sem instância aparecem como "Não aplicável" derivado, sem histórico. | P0 | Proposto |
| FR-M05-002 | Cabeçalho e primeira coluna (cliente) fixos durante o deslocamento. | P0 | Proposto |
| FR-M05-003 | Cada célula apresenta um de 10 estados: 9 persistidos (Não aplicável, Pendente, A aguardar documentação, Em execução, Em revisão, Pronta para submissão, Submetida, Concluída, Bloqueada) e "Em atraso", derivado na leitura e mostrado como indicador (BR-020). Texto ou ícone além da cor. | P0 | Proposto |
| FR-M05-004 | Mudanças de estado só pela função única de transição no servidor, segundo a tabela de transições configurável (motivo, evidência, papel e condições por transição) (BR-013, BR-014, BR-015). | P0 | Proposto |
| FR-M05-005 | Fases preparação, submissão, aceitação e pagamento guardadas como linhas próprias da instância, com estado de fase, prazo legal efetivo, prazo interno, data de realização, autor, valor e referência de pagamento quando aplicável. Registar submissão, aceitação e pagamento pode disparar a transição principal. | P0 | Proposto |
| FR-M05-006 | A célula mostra o próximo prazo legal efetivo (com origem: calculado, oficial ou prorrogação) e o prazo interno; o atraso legal e o atraso interno são calculados na leitura e assinalados de forma distinta, sem alterar o estado persistido (BR-020, BR-027). | P0 | Proposto |
| FR-M05-007 | Filtros por responsável, carteira, estado, obrigação, regime IVA, etiqueta e escritório; pesquisa por nome ou NIF. | P0 | Proposto |
| FR-M05-008 | Mostrar e ocultar colunas e reordená-las. | P0 | Proposto |
| FR-M05-009 | Seleção múltipla de células e ação em lote (mudar estado, atribuir responsável, dispensar como não aplicável). Cada célula passa pela mesma função de transição; as válidas aplicam-se, as recusadas são listadas com motivo (BR-021). | P0 | Proposto |
| FR-M05-010 | Controlo de concorrência por versão: a gravação falha se a célula mudou entretanto e mostra o valor atual (BR-022). | P0 | Proposto |
| FR-M05-011 | Histórico por célula só de acréscimo: transições (autor, data, estado anterior e novo, motivo, ciclo), alterações de prazo (anterior e novo, causa) e eventos de entrada em atraso; exportável. | P0 | Proposto |
| FR-M05-012 | Anexar evidência (documento versionado do M12) a uma fase e com tipo de evidência. Requisitos por estado de destino configurados por tipo de obrigação; "Submetida" exige comprovativo de submissão ou fase dispensada com confirmação de terceiro (BR-016, BR-029). | P0 | Proposto |
| FR-M05-013 | Progresso por cliente (linha), por obrigação (coluna) e por carteira: concluídas sobre aplicáveis (instâncias não dispensadas como não aplicável). | P0 | Proposto |
| FR-M05-014 | Exportar a vista atual (filtros e colunas) para Excel, com registo da exportação. | P0 | Proposto |
| FR-M05-015 | Atualização em tempo real das células alteradas por outros utilizadores. | P1 | Proposto |
| FR-M05-016 | "Não aplicável" persistido só existe para instâncias geradas e depois dispensadas, pelo motor (enquadramento alterado, entidade inativa) ou por CC com motivo; a reversão é feita por CC com motivo (BR-018, BR-042). | P0 | Proposto |
| FR-M05-017 | "Bloqueada" a partir de qualquer estado não terminal, com categoria (acesso, informação do cliente, pagamento de honorários, outro) e texto; guarda o estado anterior e regressa a ele no desbloqueio; permite ligar a causa (por exemplo, acesso no M04) (BR-019). | P0 | Proposto |
| FR-M05-018 | Vista anual com as obrigações anuais por cliente. | P1 | Proposto |
| FR-M05-019 | Navegação e edição por teclado na grelha (setas, Enter, Escape, seleção com Shift). | P0 | Proposto |
| FR-M05-020 | Comentários por célula, com menção a colegas. | P1 | Proposto |
| FR-M05-021 | Passar automaticamente de Pendente a "A aguardar documentação" enquanto houver pedido de documentos ligado aberto, e regressar a Pendente quando todos ficarem satisfeitos ou cancelados; instâncias já em execução não mudam (M13). | P2 | Proposto |
| FR-M05-022 | Migrar estados históricos do Excel do mapa mensal para o período a definir, com estado de legado quando a fase não for identificável (BR-039). | P1 | Bloqueado |
| FR-M05-023 | Indicador de honorários vencidos na linha do cliente (M11). | P2 | Proposto |
| FR-M05-024 | Vistas guardadas por utilizador (filtros, colunas, ordem). | P1 | Proposto |

### M06 Motor de obrigações

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M06-001 | Catálogo de tipos de obrigação com código, nome, entidade (AT, SS, IRN, outra), fases aplicáveis e descrição. | P0 | Proposto |
| FR-M06-002 | Regras versionadas com vigência sobre o período de referência (início e fim) e ciclo rascunho, validada por CC, publicada, revogada; a instância guarda a versão usada como coluna, fora da chave natural. | P0 | Proposto |
| FR-M06-003 | Condições declarativas sobre o perfil fiscal vigente no período (tipo de entidade, regime IVA, periodicidade, atividade, serviços contratados, outros). | P0 | Proposto |
| FR-M06-004 | Tipos de prazo "relativo ao fim do período" e "data fixa no ano seguinte". | P0 | Proposto |
| FR-M06-005 | Tipos de prazo "janela", "datas múltiplas" e "relativo a evento". | P1 | Proposto |
| FR-M06-006 | Prazo interno em dias úteis antes do prazo legal efetivo, por fase, com precedência configuração do cliente, do gabinete e da regra; prazo interno manual por instância prevalece até ser limpo; nunca posterior ao legal (BR-027). | P0 | Proposto |
| FR-M06-007 | Prazo legal efetivo por fase com precedência prorrogação validada, depois data oficial publicada, depois data calculada; o cálculo aplica exceções da versão, regra transversal de agosto e ajuste ao dia útil seguinte com feriados nacionais, só para adiar (BR-026). | P0 | Por validar |
| FR-M06-008 | Prorrogações como exceção datada (despacho, âmbito, fase afetada, nova data, fonte), validada por CC, com recálculo das instâncias abertas afetadas (BR-025). | P0 | Proposto |
| FR-M06-009 | Ciclo da regra: rascunho, validada por CC, publicada, revogada; só regras publicadas geram instâncias (BR-023). | P0 | Proposto |
| FR-M06-010 | A validação tem de ser feita por um CC diferente do autor da regra. | P0 | Por validar |
| FR-M06-011 | Geração periódica e idempotente das instâncias por cliente, tipo e período com chave natural (cliente, tipo de obrigação, período), sem a versão da regra; modo de simulação que devolve diferenças sem escrever; alerta "sem regra vigente" (BR-012). | P0 | Proposto |
| FR-M06-012 | Pré-visualizar o impacto de uma versão antes de publicar (clientes que ganham ou perdem obrigações, datas alteradas). | P1 | Proposto |
| FR-M06-013 | Reavaliação quando muda o enquadramento, a versão da regra, a prorrogação ou a data oficial: instâncias Submetidas ou Concluídas nunca são alteradas; abertas são recalculadas com histórico; as que deixam de aplicar sem trabalho passam a Não aplicável automático, as que já têm trabalho geram alerta ao CC (BR-024). | P0 | Proposto |
| FR-M06-014 | Registar datas oficiais publicadas pela AT e alertar divergência com o cálculo; a data oficial prevalece. | P1 | Por validar |
| FR-M06-015 | Testes de regressão das regras contra as datas de referência do ano; qualquer divergência bloqueia a publicação. | P0 | Proposto |
| FR-M06-016 | Ativar ou desativar uma obrigação para um cliente específico, com motivo e validação por CC. | P0 | Proposto |
| FR-M06-017 | Feriados municipais por cliente. | P3 | Por validar |
| FR-M06-018 | Fonte (URL e data de consulta) obrigatória em cada versão de regra e em cada prorrogação. | P0 | Proposto |

### M07 Calendário fiscal

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M07-001 | Calendário operacional (vista mensal e semanal) com prazos legais efetivos e internos das fases por cumprir, datas limite de tarefas e de pedidos de documentos, restringido pela carteira; calendário geral por ano sem clientes, para conferência pelo CC. | P0 | Proposto |
| FR-M07-002 | Filtrar por carteira, responsável e cliente. | P0 | Proposto |
| FR-M07-003 | Distinguir visualmente prazo de submissão, prazo de pagamento e prazo interno. | P0 | Proposto |
| FR-M07-004 | Lista "próximos prazos" com ligação ao mapa filtrado. | P0 | Proposto |
| FR-M07-005 | Mostrar prorrogações aplicadas com referência ao despacho. | P1 | Proposto |
| FR-M07-006 | Exportação iCalendar por utilizador, desligada por defeito, com endereço com token revogável e eventos sem nome do cliente (só código interno). | P3 | Proposto |
| FR-M07-007 | Calendário do cliente no portal. | P3 | Proposto |

### M08 Tarefas

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M08-001 | Tarefas com título, cliente, responsável, prazo, estado e prioridade. | P1 | Proposto |
| FR-M08-002 | Tarefas recorrentes independentes com modelo próprio orientado ao período (frequência, âncora, ajuste a dia útil, fim), idempotentes por ocorrência, com cópia opcional do período anterior. | P1 | Proposto |
| FR-M08-003 | Subtarefas e checklist. | P1 | Proposto |
| FR-M08-004 | Dependências fim-início entre tarefas do mesmo cliente, sem ciclos; tarefa com dependências por concluir fica "à espera". | P2 | Proposto |
| FR-M08-005 | Vista kanban com alternativa sem arrastar (NFR-ACC). | P2 | Proposto |
| FR-M08-006 | Carga por pessoa (tarefas e instâncias abertas por semana). | P2 | Proposto |
| FR-M08-007 | Tarefas criadas automaticamente a partir de modelos ligados ao tipo de obrigação quando a instância é gerada (idempotente por instância e modelo), ou manualmente a partir da instância; tarefas obrigatórias da preparação bloqueiam a passagem a Em revisão. | P1 | Proposto |
| FR-M08-008 | Checklist de onboarding de cliente a partir de modelo. | P1 | Proposto |

### M09 Fecho mensal

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M09-001 | Checklist de fecho por modelo (tipo de entidade ou enquadramento) com itens manuais e automáticos (por exemplo, preparação concluída, pedidos fechados, reconciliação por conta bancária), criada pelo job no início do mês seguinte (idempotente por cliente e período). | P1 | Proposto |
| FR-M09-002 | Itens de reconciliação por conta bancária, com estado e evidência. | P2 | Proposto |
| FR-M09-003 | Aprovação do fecho só por CC, com todos os itens obrigatórios feitos ou dispensados com motivo; os itens automáticos ficam congelados no momento da aprovação. Estados: Aberto, Em fecho, Pendente de aprovação, Fechado, Reaberto. | P1 | Proposto |
| FR-M09-004 | Reabertura controlada com categoria e motivo, por CC ou gestor (decisão pendente 8 de OBLIGATIONS_ENGINE_DESIGN), invalidando a aprovação anterior (mantida no histórico) e exigindo nova aprovação (BR-033). | P1 | Por validar |
| FR-M09-005 | Progresso de fecho por carteira. | P2 | Proposto |
| FR-M09-006 | Checklist de fecho anual. | P2 | Proposto |

### M10 Contratos e avenças

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M10-001 | Contrato por cliente com serviços, data de início, data de fim e estado. | P1 | Proposto |
| FR-M10-002 | Avenças com versões e valores datados. | P1 | Proposto |
| FR-M10-003 | Registo de serviços extra a faturar. | P2 | Proposto |
| FR-M10-004 | Alertas de revisão periódica da avença. | P2 | Proposto |
| FR-M10-005 | Ligar o documento do contrato assinado (M12). | P2 | Proposto |
| FR-M10-006 | O fim de contrato cria a checklist de revogação de acessos (FR-M04-008) e propõe o estado "Em saída" do cliente. | P1 | Proposto |

### M11 Honorários e cobranças

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M11-001 | Gerar honorários devidos por período a partir da avença em vigor. | P2 | Proposto |
| FR-M11-002 | Registar a referência ao documento emitido no software certificado (tipo, série, número, data, valor), sem emitir documentos (BR-030). | P2 | Proposto |
| FR-M11-003 | Registar recebimentos e mostrar a conta corrente por cliente. | P2 | Proposto |
| FR-M11-004 | Alertar dívida vencida na ficha e no mapa. | P2 | Proposto |
| FR-M11-005 | Impedir a criação de qualquer documento com aparência de fatura ou recibo no ERP. | P2 | Proposto |
| FR-M11-006 | Notas de crédito e abates com aprovação do SG acima de limite a definir. | P3 | Por validar |
| FR-M11-007 | Importar documentos emitidos a partir de exportação do software de faturação. | P3 | Por validar |

### M12 Gestão documental

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M12-001 | Armazenamento privado por cliente e período, com acesso controlado pela carteira. | P1 | Proposto |
| FR-M12-002 | Versões imutáveis: substituir cria nova versão. | P1 | Proposto |
| FR-M12-003 | Etiqueta de retenção por documento e lista mensal de documentos a expirar com aprovação do SG antes da eliminação (BR-031). | P2 | Por validar |
| FR-M12-004 | Ligar documentos a instâncias de obrigação e tarefas. | P1 | Proposto |
| FR-M12-005 | Validar tipo de ficheiro e tamanho máximo no carregamento. | P1 | Proposto |
| FR-M12-006 | Cópia independente dos ficheiros noutro fornecedor na UE (ADR-006). | P2 | Proposto |
| FR-M12-007 | Pesquisa por metadados (cliente, período, tipo, etiqueta). | P2 | Proposto |

### M13 Pedidos de documentos

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M13-001 | Pedido de documentos por cliente e período com lista de itens (estado por item: em falta, recebido, não aplicável neste período), data de envio e data limite ligada ao prazo interno da preparação das obrigações ligadas. | P1 | Proposto |
| FR-M13-002 | Pedidos recorrentes a partir de modelos por cliente ou tipo de entidade, gerados de forma idempotente por modelo e período; modo rascunho para revisão manual antes do envio. | P2 | Proposto |
| FR-M13-003 | Lembretes automáticos ao cliente com limites (proposta: máximo 5, intervalo mínimo de 2 dias úteis, só em dias úteis entre 09h00 e 19h00 de Lisboa), que param à primeira resposta, e escalada interna após o último (BR-043). | P2 | Por validar |
| FR-M13-004 | Histórico de envios e insistências como evidência. | P1 | Proposto |
| FR-M13-005 | Ligar pedidos às instâncias do M05 afetadas (base de FR-M05-021). | P2 | Proposto |
| FR-M13-006 | Resposta do cliente pelo portal com carregamento de ficheiros. | P2 | Proposto |

### M14 Portal do cliente

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M14-001 | Aplicação separada do backoffice com isolamento total entre clientes, verificado por testes cruzados automáticos. | P2 | Proposto |
| FR-M14-002 | Convite do PA pelo CC; o PA gere os PU do seu cliente. | P2 | Proposto |
| FR-M14-003 | Envio de documentos para a pasta do período. | P2 | Proposto |
| FR-M14-004 | Estado resumido das obrigações do cliente. | P2 | Proposto |
| FR-M14-005 | Conta corrente de honorários. | P3 | Proposto |
| FR-M14-006 | MFA obrigatório para PA e recomendado para PU. | P2 | Proposto |
| FR-M14-007 | O PA vê os acessos e revelações feitos pelo gabinete ao seu cliente. | P3 | Por validar |

### M15 Registo de horas

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M15-001 | Registar horas por cliente, com ligação opcional a tarefa ou obrigação. | P2 | Proposto |
| FR-M15-002 | Temporizador para registo em tempo real. | P3 | Proposto |
| FR-M15-003 | Aprovação de horas por CC ou SG. | P2 | Proposto |
| FR-M15-004 | Exportar horas por período e pessoa. | P2 | Proposto |

### M16 Rentabilidade

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M16-001 | Rentabilidade por cliente e período: honorários (avença e extras) menos custo das horas. | P2 | Proposto |
| FR-M16-002 | Custo por hora por colaborador, visível só a SG e AF. | P2 | Proposto |
| FR-M16-003 | Rentabilidade por carteira e por serviço. | P3 | Proposto |
| FR-M16-004 | Alertas de clientes abaixo de margem configurável. | P3 | Proposto |

### M17 Leads e oportunidades

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M17-001 | Manter todas as funcionalidades atuais do CRM (leads, kanban, ficha, chats, atividade, utilizadores) sem regressão. | P0 | Proposto |
| FR-M17-002 | Converter lead "Ganho" em cliente com pré-preenchimento e verificação de NIF (BR-008). | P1 | Proposto |
| FR-M17-003 | Criar a checklist de onboarding após a conversão (FR-M08-008). | P1 | Proposto |
| FR-M17-004 | Manter a ligação entre lead e cliente, visível nos dois lados. | P1 | Proposto |
| FR-M17-005 | Mapear o serviço do lead para serviços contratados do cliente. | P1 | Proposto |

### M18 Equipa e permissões

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M18-001 | Papéis AD, SG, CC, TC, AF, AU (equipa) e PA, PU (portal) em tabela protegida. | P0 | Por validar |
| FR-M18-002 | Permissões em dados por papel, módulo, operação (V, C, E, A, D, X, R) e âmbito. | P0 | Proposto |
| FR-M18-003 | Carteiras por cliente com funções responsável CC, técnico e apoio, com datas. | P0 | Proposto |
| FR-M18-004 | Uma função de autorização única usada por todas as políticas de acesso da base de dados. | P0 | Proposto |
| FR-M18-005 | MFA TOTP obrigatório para todos os papéis de equipa antes de qualquer acesso a dados. | P0 | Proposto |
| FR-M18-006 | Acessos temporários por cliente, módulo e operação, com motivo, aprovação, máximo de 30 dias e expiração verificada na própria política de acesso (BR-011). | P1 | Por validar |
| FR-M18-007 | Desativar conta e terminar todas as sessões de imediato. | P0 | Proposto |
| FR-M18-008 | Convite por ligação com validade curta em vez de envio de senha temporária por email. | P1 | Por validar |
| FR-M18-009 | Registar acumulação de papéis e gerar revisão trimestral de acessos. | P2 | Proposto |
| FR-M18-010 | Checklist de saída de colaborador (sessões, gestor externo, acessos revelados, representações). | P1 | Proposto |
| FR-M18-011 | Grupos ou equipas de colaboradores para atribuir carteiras em bloco. | P2 | Proposto |
| FR-M18-012 | Os papéis atuais `admin` e `gestor` e a flag `pode_editar_leads` mantêm o mesmo efeito no M17. | P0 | Proposto |

### M19 Relatórios

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M19-001 | Exportações Excel padronizadas (clientes, mapa, auditoria) com registo. | P1 | Proposto |
| FR-M19-002 | Relatório de cumprimento por período, obrigação, estado e responsável (submetidas no prazo, em atraso). | P1 | Proposto |
| FR-M19-003 | Exportação em PDF dos relatórios. | P2 | Proposto |
| FR-M19-004 | Relatórios agendados por email. | P3 | Proposto |
| FR-M19-005 | Dossier de evidências por cliente e período para auditoria. | P2 | Proposto |

### M20 Auditoria

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M20-001 | Registo de auditoria só de acréscimo com entidade, ação, valores antes e depois, autor, data e IP. | P0 | Proposto |
| FR-M20-002 | O evento de auditoria é gravado na mesma transação da alteração. | P0 | Proposto |
| FR-M20-003 | Ninguém, incluindo AD, edita ou apaga registos de auditoria. | P0 | Proposto |
| FR-M20-004 | Registar revelações (M03, M04), exportações e importações. | P0 | Proposto |
| FR-M20-005 | Ecrã de consulta com filtros (entidade, cliente, utilizador, ação, intervalo de datas) e exportação. | P0 | Proposto |
| FR-M20-006 | Cópia periódica da auditoria para armazenamento imutável separado. | P2 | Proposto |
| FR-M20-007 | Retenção da auditoria por categoria com eliminação automática registada (BR-032). | P1 | Por validar |
| FR-M20-008 | Registar cada abertura de ficha de cliente por AD. | P1 | Proposto |

### M21 Integrações

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M21-001 | Catálogo de integrações com classificação (Confirmada, Tecnicamente possível por validar, Dependente de autorização, Dependente de fornecedor, Indisponível, Fora do âmbito inicial). | P1 | Proposto |
| FR-M21-002 | Email transacional para convites e notificações, sem dados sensíveis no corpo. | P1 | Proposto |
| FR-M21-003 | Importar eventos do gestor de palavras-passe externo. | P2 | Por validar |
| FR-M21-004 | Integração com software de contabilidade ou faturação. | P3 | Por validar |
| FR-M21-005 | Automação de recolha e submissão AT e SS (por compra, nunca robôs próprios). | P3 | Por validar |
| FR-M21-006 | Integração bancária. | P3 | Por validar |
| FR-M21-007 | Efeitos externos enviados por fila ou outbox na mesma transação da mudança de estado, com repetição. | P1 | Proposto |

### M22 Configurações

| ID | Requisito | Prioridade | Estado |
|---|---|---|---|
| FR-M22-001 | Listas configuráveis: serviços, etiquetas, motivos de bloqueio, motivos de não aplicável, escritórios. | P0 | Proposto |
| FR-M22-002 | Parâmetros de prazo interno por defeito por tipo de obrigação. | P1 | Por validar |
| FR-M22-003 | Modelos de mensagem para pedidos e comunicações. | P2 | Proposto |
| FR-M22-004 | Feriados nacionais por ano, com fonte. | P0 | Proposto |
| FR-M22-005 | Parâmetros de segurança (janela de MFA recente, duração máxima de acesso temporário). | P1 | Proposto |
| FR-M22-006 | Parâmetros de dashboard (N dias úteis para "a vencer"). | P1 | Proposto |

## 3. Contagens

| Prioridade | Número de FR |
|---|---|
| P0 | 77 |
| P1 | 55 |
| P2 | 50 |
| P3 | 18 |
| Total | 200 |

## Decisões pendentes para o Luiz

1. Aprovar as prioridades P0 do MVP, em particular FR-M05-019 (teclado) e FR-M05-012 (evidências) como P0.
2. Confirmar os papéis de FR-M18-001 (ver também `ACCESS_CONTROL_MATRIX.md`, decisão 1).
3. Aprovar a substituição do envio de senha temporária por convite (FR-M18-008).
4. Confirmar se FR-M02-003 deve incluir o escritório (Leiria, Linda-a-Velha, Viseu) como atributo do cliente e critério de permissão.
