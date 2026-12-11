Estado: Proposto

# Guia página a página, parte 2: ecrãs S17 a S32 e página «Estados»

Para o Luiz, leitura rápida. Fontes: `04_DESIGN_SYSTEM/PROTOTYPE/app.js` e `data.js` (campos reais), `SCREEN_INVENTORY.md`, `ACCESS_CONTROL_MATRIX.md`, `FUNCTIONAL_REQUIREMENTS.md`, `BUSINESS_RULES.md`, `DATA_DICTIONARY.md`, `schema-preliminar.sql`, `INTEGRATION_STRATEGY.md`. Dados do protótipo são sintéticos. Todo o protótipo é simulação: nenhum botão grava, envia ou chama serviços externos.

## Resumo (5 linhas)

1. Cobre 16 ecrãs (S17 a S32) e a página «Estados»: 11 de equipa (documentos, pedidos, horas, rentabilidade, leads, equipa, permissões, relatórios, auditoria, integrações, configurações) e 5 do portal do cliente.
2. [Facto verificado] Os campos vêm do código do protótipo. Onde o requisito exige mais do que o protótipo mostra, está marcado [Proposta] ou [Hipótese].
3. Os ecrãs críticos para o MVP (P0) são S22, S23, S25 e S27. Os restantes são P1 a P2 (S17, S18, S21, S24, S26 em P1; S19, S20 e o portal em P2).
4. Há 8 divergências entre protótipo e requisitos (lembretes, retenção, custo por hora, acesso temporário, carga da equipa, classificações de integrações, prazo interno, portal PU), listadas nas dúvidas no fim.
5. Nenhuma integração com Primavera ou TOConline está validada: S26 mostra-as como «a validar» e depende de DR-36 a DR-38.

## Índice

| Ecrã | Rota | Secção |
|---|---|---|
| S17 Gestão documental | `s17-documentos` | [S17](#s17-gestão-documental-s17-documentos) |
| S18 Pedidos de documentos | `s18-pedidos-documentos` | [S18](#s18-pedidos-de-documentos-s18-pedidos-documentos) |
| S19 Registo de horas | `s19-registo-horas` | [S19](#s19-registo-de-horas-s19-registo-horas) |
| S20 Rentabilidade | `s20-rentabilidade` | [S20](#s20-rentabilidade-s20-rentabilidade) |
| S21 Leads | `s21-leads` | [S21](#s21-leads-s21-leads) |
| S22 Equipa (carga da equipa) | `s22-equipa` | [S22](#s22-equipa-s22-equipa) |
| S23 Permissões | `s23-permissoes` | [S23](#s23-permissões-s23-permissoes) |
| S24 Relatórios | `s24-relatorios` | [S24](#s24-relatórios-s24-relatorios) |
| S25 Auditoria | `s25-auditoria` | [S25](#s25-auditoria-s25-auditoria) |
| S26 Integrações | `s26-integracoes` | [S26](#s26-integrações-s26-integracoes) |
| S27 Configurações | `s27-configuracoes` | [S27](#s27-configurações-s27-configuracoes) |
| S28 a S32 Portal do cliente | `s28-portal-dashboard` a `s32-portal-comunicacoes` | [S28](#s28-portal-dashboard-s28-portal-dashboard) a [S32](#s32-portal-comunicações-s32-portal-comunicacoes) |
| Página Estados | `estados` | [Estados](#página-estados-estados) |

Legenda: perfis SG sócio/gestor, CC contabilista certificado, TC técnico, AF administrativo/financeiro, AD administrador, AU auditor; portal PA (admin do cliente) e PU (utilizador). «Todos» = SG, CC, TC, AF, AD, AU. Estados de sistema: 1 a carregar, 2 vazio, 3 erro, 4 sem permissões, 5 confirmação, 6 sucesso, 7 dados indisponíveis, 8 sessão expirada (DESIGN_SYSTEM.md secção 5). A coluna «Estados» é a proposta do inventário; o protótipo só demonstra o 4 de forma sistemática. «Tabela» refere o modelo de dados: quando a tabela não tem DDL no esboço SQL, diz-se «sem DDL».

---

### S17 Gestão documental (`s17-documentos`)
**Em 1 linha:** arquivo de documentos por cliente e período, com versões e prazo de retenção.
**Quem usa:** protótipo: todos. Matriz (M12): SG, CC, TC e AD (só metadados); AF só documentos do gabinete; AU leitura. [Hipótese] o menu deixa AF ver todos os clientes; a matriz limita-o.
**O que se vê (blocos):**
- Cabeçalho com botão «Carregar».
- Painel esquerdo «Pastas»: Todos os clientes, cliente, ano, mês, Documentos do gabinete.
- Tabela «Documentos» com cabeçalho fixo e botão «Versões» por linha.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Documento (nome do ficheiro) | texto | Sim | Nome no formato `tipo_cliente_vN.pdf` no protótipo; tipo e tamanho validados no carregamento (FR-M12-005, proposta: PDF, JPG, PNG, XLSX, XML até 20 MB) | Ficheiro carregado; tabela `documentos` e `documentos_versoes` (sem DDL; ERD: número, caminho, sha256, tamanho) |
| Cliente | ligação | Sim | Acesso só à carteira (FR-M12-001, BR-009) | `clientes` |
| Tipo | lista | Sim | Protótipo: Extrato bancário, Faturas de compra, Comprovativo de submissão, Mapa de férias, Contrato de prestação de serviços, Certidão permanente. Lista final [Proposta] | Lista configurável (FR-M22-001) |
| Período | texto | Sim | Mês e ano (ex.: Novembro 2026) | Escolha no carregamento |
| Origem | texto | Auto | Portal do cliente ou nome do utilizador | Sessão ou portal |
| Tamanho | número (KB) | Auto | Máximo por ficheiro [Proposta] | `documentos_versoes.tamanho_bytes` |
| Retenção | texto | Auto | Protótipo: 5 ou 10 anos, ambos «Por validar». BR-031: 10 anos para documentos contabilísticos e fiscais; eliminação só com aprovação do SG (FR-M12-003) | `politicas_retencao` (sem DDL) |
| Estado | lista | Auto | Validado ou Por validar | Validação por equipa [Proposta] |
| Versões (gaveta) | lista | n/a | Versões imutáveis: substituir cria nova versão e a anterior mantém-se (FR-M12-002, BR-029) | `documentos_versoes` |
| Pesquisa e filtros | texto | n/a | Por cliente, período, tipo, etiqueta (FR-M12-007). [Proposta] não existem no protótipo | n/a |
| Ligação a obrigação ou tarefa | ligação | Não | FR-M12-004. [Proposta] não existe no protótipo | `obrigacoes_evidencias` |

**Ações:** «Carregar» (simulado, só mostra aviso); «Versões» abre gaveta com linha do tempo fictícia; clicar numa pasta não filtra (simulação).
**Estados:** 1, 2, 3, 4, 5 (confirmação ao eliminar no fim da retenção) [Proposta].
**Módulo e prioridade:** M12, P1 (retenção e cópia noutro fornecedor P2).

### S18 Pedidos de documentos (`s18-pedidos-documentos`)
**Em 1 linha:** pedir documentos ao cliente, acompanhar entregas e lembretes.
**Quem usa:** protótipo: todos. Matriz (M13): SG, CC, TC, AF, AD (V C E conforme âmbito); AU leitura.
**O que se vê (blocos):**
- Cabeçalho com «Novo pedido» (abre gaveta).
- Tabela de pedidos com cabeçalho fixo.

**Campos (tabela e gaveta «Novo pedido»):**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Pedido (título e id) | texto | Sim | Ex.: Extratos bancários de novembro; id tipo P300. [Proposta] vir de modelos (FR-M13-002, P2) | `pedidos_documentos` (sem DDL; ERD: cliente, período, estado, data_limite, lembretes_enviados) |
| Cliente | lista | Sim | Um cliente por pedido; só carteira | `clientes` |
| Assunto | texto | Sim | Valor por defeito «Documentos de novembro de 2026» | Preenchido pelo utilizador |
| Itens pedidos | caixas | Sim (≥1) | Extratos bancários, Faturas de compra, Mapa de horas e faltas, Outro (descrever). Estado por item: em falta, recebido, não aplicável neste período (FR-M13-001). Campo de descrição do «Outro» não existe no protótipo [Proposta] | `pedidos_documentos_itens` (sem DDL) |
| Enviado | data | Auto | Data de envio | `pedidos_documentos_envios` |
| Prazo | data | Sim | Valor por defeito 15/12/2026; deve ligar ao prazo interno das obrigações afetadas (FR-M13-001) | Utilizador |
| Lembretes | lista | Sim | «Automáticos: 3 e 6 dias após envio» ou «Sem lembretes». Ver divergência com BR-043 (dúvida 1) | Config. (BR-043) |
| Itens entregues | número x/y | Auto | Ex.: 2/3 | `pedidos_documentos_itens` |
| Estado | lista | Auto | Enviado, Lembrete 1 enviado, Lembrete 2 enviado, Respondido, Escalado ao responsável | Motor de lembretes |

**Regras de lembrete (BR-043, por validar):** máximo 5 por pedido, intervalo mínimo 2 dias úteis, só dias úteis 09h00 a 19h00 de Lisboa; param à primeira resposta; depois do último há escalada ao responsável e ao gestor. Enquanto houver pedido aberto, a célula do mapa fica «A aguardar documentação» (FR-M13-005). O email não leva dados fiscais.
**Ações:** «Novo pedido» e «Enviar pedido» (simulado, mostra aviso); não há ação de reenviar lembrete manual [Proposta].
**Estados:** 1, 2, 3, 6.
**Módulo e prioridade:** M13, P1 (lembretes, modelos e resposta pelo portal P2).

### S19 Registo de horas (`s19-registo-horas`)
**Em 1 linha:** folha semanal de horas por cliente e atividade, que alimenta a rentabilidade.
**Quem usa:** protótipo: todos. Matriz (M15): TC C E p; CC V A c e C E p; SG V A X*; AF V X*; AD e AU V*.
**O que se vê (blocos):**
- Cabeçalho com «Iniciar cronómetro» e «Submeter semana».
- Folha semanal: linhas cliente e atividade, colunas Seg a Sex e Total.
- Painel «Registos recentes da equipa».

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Cliente e atividade | lista | Sim | Cliente ou «Interno» (ERD: cliente opcional). Atividades do protótipo: Lançamentos, Reconciliação, Salários, IVA, Atendimento, Fecho, Formação | `registos_horas` (sem DDL; ERD: utilizador, cliente, tarefa, obrigação, data, minutos, faturável, estado) |
| Horas por dia (Seg a Sex) | decimal (vírgula) | Não | Aceita 0,25 a 3 no protótipo. [Proposta] máximo de horas por dia, sem valores negativos. Guardadas em minutos (ERD) | Utilizador |
| Total | número | Auto | Soma da linha, em h | Calculado |
| Ligação a tarefa ou obrigação | ligação | Não | FR-M15-001. [Proposta] não existe no protótipo | `tarefas`, `obrigacoes_instancias` |
| Faturável | sim/não | Sim | Aparece só nos registos recentes (Sim ou Não). [Proposta] editável também na folha | `registos_horas.faturavel` |
| Estado do registo | lista | Auto | rascunho, submetido, aprovado (ERD). Aprovação por CC ou SG (FR-M15-003). Não visível no protótipo [Proposta] | `registos_horas.estado` |
| Registos recentes: Data, Pessoa, Cliente, Atividade, Horas | vários | Auto | Só leitura | `registos_horas` |

**Ações:** «Iniciar cronómetro» (simulado; FR-M15-002 é P3); «Submeter semana» (simulado, envia ao CC); editar células da folha (não grava). Exportar horas (FR-M15-004) não existe no protótipo [Proposta].
**Estados:** 1, 2, 3.
**Módulo e prioridade:** M15, P2.

### S20 Rentabilidade (`s20-rentabilidade`)
**Em 1 linha:** margem por cliente: avença menos o custo das horas registadas.
**Quem usa:** protótipo: SG, CC, AF, AD, AU. Matriz (M16): SG V X*; AF V X*; CC V c (decisão pendente); AD e AU V*; TC sem acesso.
**O que se vê (blocos):**
- Cabeçalho com «Exportar».
- Frase com o custo hora fictício (32 €).
- Tabela por cliente, da pior para a melhor margem.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Cliente | ligação | Sim | Só carteira para CC | `clientes` |
| Avença | euros | Auto | Honorários do período (FR-M16-001: avença e extras) | `contratos` e `honorarios_lancamentos` (sem DDL) |
| Horas | número | Auto | Soma das horas do período. No protótipo, valores sintéticos | `registos_horas` |
| Custo do tempo | euros | Auto | Horas x custo hora. Protótipo: taxa única fictícia. FR-M16-002: custo por colaborador, visível só a SG e AF | `custos_hora_colaborador` (sem DDL) |
| Margem | euros | Auto | Avença menos custo; vermelho com ícone se negativa | Calculado |
| Margem % | percentagem | Auto | Margem a dividir pela avença | Calculado |
| Sugestão | etiqueta | Auto | «Rever avença» se margem negativa. Limiar configurável (FR-M16-004, P3) [Proposta] | Calculado |
| Período | lista | Sim | O protótipo fixa novembro. [Proposta] seletor de período e filtro por carteira e serviço (FR-M16-003, P3) | Utilizador |

**Ações:** «Exportar» (simulado; exportação é permissão X, registada na auditoria, BR-036). Sem outras ações.
**Estados:** 1, 2, 3, 4, 7 (indisponível quando faltam horas ou honorários).
**Módulo e prioridade:** M16, P2. Depende de S19 e S16.

### S21 Leads (`s21-leads`)
**Em 1 linha:** lista de oportunidades vindas do CRM atual e conversão em cliente.
**Quem usa:** protótipo: SG, CC, AF, AD, AU (TC sem acesso, igual à matriz M17). Edição: SG e AD; CC só os seus (C E p).
**O que se vê (blocos):**
- Cabeçalho com «Novo cliente direto» (liga a S05).
- Tabela de leads (sem Kanban, ficha, notas, chats nem atividade do CRM: ver FR-M17-001, [Proposta] manter no ERP).

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Lead | texto | Sim | Nome da empresa ou pessoa | `leads` (CRM, inalterada) |
| Serviço | lista | Sim | Brief: Contabilidade, Fiscalidade, Consultoria de gestão, Planeamento financeiro, Auditoria interna. Mapeia para serviços do cliente (FR-M17-005) | `leads`; `servicos` |
| Estado | lista | Sim | Novo, Contactado, Qualificado, Proposta enviada, Ganho, Perdido | `leads.estado` |
| Responsável | ligação | Sim | Só o dono e administradores veem leads atribuídos (regra do CRM, ACCESS_CONTROL_MATRIX) | `leads.atribuido_a` |
| Avença proposta | euros | Não | [Hipótese] campo novo; não consta do ERD do CRM | Utilizador |
| NIF (na conversão) | texto | Sim, ao converter | BR-008: só leads «Ganho»; NIF obrigatório e válido; se já existir cliente com o NIF, liga a esse em vez de criar outro. O protótipo não pede o NIF [Proposta] | Utilizador |

**Ações:** «Converter em cliente» (só em leads Ganho): abre confirmação e depois o assistente S05 com dados pré-preenchidos (navegação real, gravação simulada; BR-008, FR-M17-002 e 003); «Novo cliente direto». O lead não é apagado nem muda de estado e fica ligado ao cliente (FR-M17-004).
**Estados:** 1, 2, 3, 4, 5, 6.
**Módulo e prioridade:** M17, P1 (manter o CRM atual sem regressão é P0, FR-M17-001).

### S22 Equipa (`s22-equipa`)
**Em 1 linha:** carga semanal de cada pessoa contra a sua capacidade, e carteiras de clientes.
**Quem usa:** protótipo: todos. Matriz (M18): TC e AF só V p; CC V p e a sua equipa; SG, AD, AU V*. [Hipótese] a vista da carga completa deve ser limitada a SG, CC, AD, AU (dúvida 5).
**O que se vê (blocos):**
- Painel «Semana de 07/12 a 11/12/2026» com barras de horas planeadas contra o traço de capacidade; vermelho com ícone acima da capacidade.
- Painel «Carteiras» (pessoa, papel, nº de clientes).
- Tabela «Horas por dia» (Seg a Sex; mais de 8 h em vermelho).

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Pessoa | ligação | Sim | Só CC e TC na carga | `perfis` |
| Horas planeadas | número (h) | Auto | A partir de tarefas e obrigações abertas da semana. O protótipo usa valores fixos. [Hipótese] exige estimativa de duração por tarefa ou obrigação, que não consta dos requisitos | `tarefas`, `obrigacoes_instancias` (FR-M08-006, FR-M01-005) |
| Capacidade semanal | número (h) | Sim | Protótipo: 30, 34 ou 38 h. [Proposta] campo editável pelo SG | [Proposta] coluna em `perfis` ou `configuracoes_organizacao` |
| Papel | texto | Auto | CC ou TC | `utilizador_papeis` |
| Nº de clientes | número | Auto | Clientes com linha ativa em `cliente_equipa` (responsável CC ou técnico) | `cliente_equipa` (BR-010) |
| Horas por dia | número | Auto | Alerta acima de 8 h [Proposta]. No protótipo os valores diários são fabricados pelo código | Calculado |

**Ações:** só leitura. Alterar carteiras (BR-010: propõe CC ou SG, aprova SG) não existe neste ecrã [Proposta: ligação a S23 ou ficha do cliente].
**Estados:** 1, 2, 3.
**Módulo e prioridade:** M18 e M08 (carga). Inventário: P0; FR-M08-006 é P2 e FR-M01-005 é P1 (dúvida 5).

### S23 Permissões (`s23-permissoes`)
**Em 1 linha:** utilizadores, papéis e acessos temporários da equipa.
**Quem usa:** SG, AD, AU (protótipo e matriz). AD gere, SG aprova acessos temporários, AU só lê. Destino de «Pedir acesso temporário» do estado 4.
**O que se vê (blocos):**
- Cabeçalho com «Convidar utilizador».
- Três separadores: Utilizadores; Papéis e permissões (excerto da matriz); Acessos temporários (+ «Pedir acesso temporário»).

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Nome | texto | Sim | Utilizador de equipa | `perfis` |
| Email | email | Sim | Profissional. Convite por ligação de validade curta, sem senha temporária por email (FR-M18-008) | `perfis` / `auth.users` |
| Papel | lista | Sim | AD, SG, CC, TC, AF, AU. Acumular papéis fica registado (FR-M18-009); portal nunca acumula com equipa | `utilizador_papeis` (desde, ate, motivo, atribuido_por) |
| MFA | estado | Auto | Obrigatório para todos os de equipa (FR-M18-005). O protótipo mostra sempre «Ativo» | `auth` (aal2) |
| Último acesso | data | Auto | Protótipo: 09/12/2026 fixo | Sessões |
| Estado | lista | Auto | Ativo ou desativado. Desativar termina todas as sessões de imediato (FR-M18-007) | `perfis` |
| Matriz Módulo x Papel | texto | n/a | Excerto: M04, M05, M09, M11, M16. Códigos V C E A X R, âmbitos c e * | `permissoes`, `papeis_permissoes` |
| Beneficiário | ligação | Sim | Utilizador de equipa ativo ou AU | `acessos_temporarios.utilizador_id` |
| Âmbito (cliente, módulo, operações) | texto | Sim | Operações V, C, E, A, D, X, R; revelação só se incluída (`inclui_revelacao` igual a «R» nas operações) | `acessos_temporarios` |
| Motivo | texto | Sim | Mínimo 10 caracteres (CHECK do esboço) | `acessos_temporarios.motivo` |
| Validade (início e fim) | data e hora | Sim | Fim posterior ao início, máximo 30 dias [Por validar] (BR-011); o protótipo mostra também «4 h» (acesso fora da carteira, proposta) | `acessos_temporarios` |
| Aprovador | ligação | Sim | SG; não pode ser o próprio beneficiário (CHECK `aprovado_por <> utilizador_id`) | `acessos_temporarios.aprovado_por` |
| Estado do acesso | lista | Auto | Ativo, A aguardar aprovação (protótipo). Revogável por SG ou AD; expiração verificada na política de acesso | `acessos_temporarios.revogado_em` |
| Data de fim da conta (AU) | data | Sim para AU | Conta de auditor com fim e âmbito explícitos (ACCESS matriz, nota 5). [Proposta] não existe no protótipo | `utilizador_papeis.ate` |

**Ações (todas simuladas):** «Convidar utilizador»; «Pedir acesso temporário» (envia ao SG); trocar separador. Revogar, desativar e editar matriz não existem no protótipo [Proposta].
**Estados:** 1, 3, 4, 5, 6.
**Módulo e prioridade:** M18, P0 (acessos temporários P1, FR-M18-006).

### S24 Relatórios (`s24-relatorios`)
**Em 1 linha:** modelos de relatório exportáveis em Excel e PDF, com registo na auditoria.
**Quem usa:** protótipo: todos. Matriz (M19): exportar (X) conforme papel e âmbito; TC só V c; PA e PU têm relatórios próprios no portal (fora deste ecrã).
**O que se vê (blocos):** tabela com 6 modelos e botão «Gerar» em cada.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Relatório | texto | Auto | Mapa mensal; Obrigações em atraso; Conta corrente de honorários; Rentabilidade por cliente; Carga da equipa; Registo de revelações de acessos | Catálogo fixo [Proposta] |
| Descrição | texto | Auto | Ex.: «Por responsável e por cliente» | Catálogo |
| Formatos | texto | Auto | Excel, PDF (PDF é P2, FR-M19-003) | Catálogo |
| Última geração | data | Auto | «Nunca» se não existe | `auditoria_eventos` (exportações) |
| Parâmetros (período, cliente, responsável) | vários | Sim | FR-M19-002 exige período, obrigação, estado, responsável. [Proposta] não existem no protótipo | Utilizador |

**Regras:** exportar é permissão separada de ver; cada exportação regista utilizador, filtros e nº de linhas (BR-036, FR-M20-004). Dossier de evidências por cliente (FR-M19-005, P2) e relatórios agendados por email (FR-M19-004, P3) não estão no protótipo.
**Ações:** «Gerar» (simulado, mostra aviso).
**Estados:** 1, 2, 3, 4, 5 (exportação com dados sensíveis), 6.
**Módulo e prioridade:** M19, P1.

### S25 Auditoria (`s25-auditoria`)
**Em 1 linha:** consulta do registo imutável de eventos, com filtros e exportação.
**Quem usa:** SG, CC (só eventos dos seus clientes), AD, AU (protótipo e matriz M20). TC e AF sem acesso. [Hipótese] PA vê eventos do seu cliente no portal (decisão pendente da matriz, P3).
**O que se vê (blocos):** barra de filtros (pesquisa, tipo de evento, data), tabela de eventos com cabeçalho fixo; botão «Exportar».

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Pesquisa | texto | Não | Utilizador, cliente ou ação | Filtro |
| Tipo de evento | lista | Não | Todos, Revelações de acesso, Alterações de estado, Exportações, Sessões | Filtro |
| Data | data | Não | Uma data no protótipo; FR-M20-005 exige intervalo e filtros por entidade [Proposta] | Filtro |
| Data e hora | data e hora | Auto | Mostrada em Europe/Lisbon; armazenada `timestamptz` | `auditoria_eventos.ocorrido_em` |
| Utilizador | ligação | Auto | Equipa, portal, sistema ou job (`ator_tipo`) | `auditoria_eventos.ator_id` |
| Ação | texto | Auto | Protótipo: Alterou estado no mapa mensal, Pediu revelação de acesso, Exportou relatório, Abriu ficha de cliente, Aprovou fecho mensal, Carregou documento, Iniciou sessão (MFA). Código `^[a-z_]{3,40}$` | `auditoria_eventos.acao`, `modulo` |
| Cliente | ligação | Auto | Sem FK: o registo sobrevive ao cliente eliminado | `auditoria_eventos.cliente_id` |
| IP | texto | Auto | Dado pessoal | `auditoria_eventos.ip` |
| Detalhe | texto | Auto | O protótipo mostra só um texto. [Proposta] mostrar antes e depois, campos alterados e motivo (FR-M20-001) | `antes`, `depois`, `campos_alterados`, `motivo` |

**Regras:** só acréscimo, gravado na mesma transação da alteração; ninguém edita ou apaga, nem o AD (FR-M20-001 a 003, BR-032). Retenção proposta: 2 anos para segurança e, para revelações, relação mais 2 anos [Por validar] (`classe_retencao`). Abertura de ficha por AD é registada (FR-M20-008).
**Ações:** filtrar; «Exportar» (simulado; a exportação fica registada).
**Estados:** 1, 2, 3, 4, 7.
**Módulo e prioridade:** M20, P0.

### S26 Integrações (`s26-integracoes`)
**Em 1 linha:** catálogo das ligações externas com a classificação de cada uma; não se assume nenhuma API pública.
**Quem usa:** SG, AD, AU (protótipo). Matriz (M21): AD V C E D; SG V A; AU V. CC, TC e AF sem acesso.
**O que se vê (blocos):** tabela única «Integrações» com nome, classificação (etiqueta colorida) e nota.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Integração | texto | Sim | Nome do serviço | Catálogo (FR-M21-001) |
| Classificação | lista | Sim | Confirmada; Tecnicamente possível por validar; Dependente de autorização; Dependente de fornecedor; Indisponível; Fora do âmbito inicial. Uma integração pode ter mais de uma (INTEGRATION_STRATEGY 1), o protótipo mostra uma | Catálogo |
| Nota | texto | Não | Condições e dependências | Catálogo |
| Estado da ligação, última execução, erro | vários | n/a | [Proposta] não existem no protótipo. Cada execução é registada (INTEGRATION_STRATEGY 1 e 4; tabela `execucoes_job`/`eventos_saida`, sem DDL) | `execucoes_job` |

**Linhas do protótipo (9), com a classificação do protótipo e a do mapa em INTEGRATION_STRATEGY.md:**

| Integração | Protótipo (`data.js`) | Mapa da estratégia (secção 2) | Nota |
|---|---|---|---|
| Gestor de segredos externo (Bitwarden ou 1Password, UE) | Dependente de fornecedor | n/a (CREDENTIAL_VAULT_DESIGN, opção B) | Cofre guarda só referências |
| Portal das Finanças (AT) | Dependente de autorização | Linha 18: Dependente de autorização, por validar com CC. Linha 17 (consulta automática do estado): **Indisponível** | Sem API pública confirmada |
| Segurança Social Direta | Dependente de autorização | Linha 19: Dependente de autorização, fora do âmbito inicial. Linha 20 (consulta de situação): **Indisponível** | Sem API pública confirmada |
| **TOConline** (API OAuth) | Tecnicamente possível por validar | Linha 9: Tecnicamente possível por validar; Dependente de autorização (credenciais API do titular) | Requisito do responsável (2026-12-09). Fase 1: só leitura de clientes |
| **Primavera** (Web API V10 ou Cegid cloud) | Dependente de fornecedor | Linha 10: Tecnicamente possível por validar; Dependente de fornecedor (versão e licenças). ERP Evolution for Accountants: sem documentação de API encontrada | Requisito do responsável (2026-12-09). Versão por confirmar; conector local |
| Bancos (extratos) | Tecnicamente possível por validar | Linhas 21 a 25: Dependente de fornecedor e de autorização; Fora do âmbito inicial (importação de ficheiro: Tecnicamente possível por validar) | Depende de agregador e consentimento |
| Email transacional (Brevo) | Confirmada | Linha 1: Confirmada | Já usado no CRM |
| Supabase Storage | Confirmada | Linha 6: Confirmada | Componente da plataforma |
| Assinatura digital qualificada | Fora do âmbito inicial | Não consta | Sem nota |

[Facto verificado] O protótipo não tem a linha Cloudflare R2 (Confirmada, linha 7) nem Moloni, InvoiceXpress, Microsoft Graph, Google, SAF-T, entre outras do mapa de 27 linhas.

**TOConline e Primavera, resumo (INTEGRATION_STRATEGY 3.4):**
- [Facto verificado via resultado de pesquisa, páginas não lidas por inteiro] TOConline: API comercial em OpenAPI com OAuth e rotas REST de clientes; credenciais obtidas pelo titular da empresa [fonte de terceiros]. [Hipótese] cada empresa-cliente tem credenciais próprias.
- [Facto verificado via resultado de pesquisa] Primavera V10: Web API REST, OAuth com token de 20 minutos, corre na infraestrutura do cliente; linhas cloud Cegid com limites de pedidos. [Hipótese] ERP Evolution for Accountants sem API pública.
- [Proposta] Fase 1 só leitura de clientes (NIF, denominação, morada, email) para M02; fase 2 (documentos e saldos para M11) a validar com CC; nunca escrever no software certificado sem decisão expressa; conector local para o V10; plano B por ficheiros (SAF-T, Excel); o mapa mensal funciona sem integração.

**Decisões DR-36 a DR-38 (DECISION_REGISTER.md; INTEGRATION_STRATEGY 3.4 e 5, pontos 7 a 9). Nenhuma é bloqueante, todas por decidir:**

| ID | Decisão pendente | Efeito no ecrã |
|---|---|---|
| DR-36 | Primavera: produto e versão (ERP V10 no servidor próprio, linha cloud Cegid ou ERP Evolution for Accountants) e quem administra o servidor | Define se existe API utilizável e se a linha passa de «Dependente de fornecedor» para «Tecnicamente possível» |
| DR-37 | TOConline: o gabinete tem acesso de titular às credenciais API de cada empresa-cliente? Quantas empresas em cada sistema? | Define o nº de ligações por empresa e se TOConline passa a «Confirmada» |
| DR-38 | Âmbito e sentido: só leitura de clientes (fase 1) ou também documentos, honorários e escrita (fase 2)? | Define campos de configuração e prioridade (FR-M21-004 é P3) |

**Ações:** só leitura no protótipo (sem botões). [Proposta] AD configura, SG aprova, AU vê (ACCESS matriz, nota de segregação: AD configura sem precisar de ler conteúdo fiscal).
**Estados:** 1, 3, 4, 7.
**Módulo e prioridade:** M21, P1 (catálogo FR-M21-001 e email P1; integração com software contabilístico P3).

### S27 Configurações (`s27-configuracoes`)
**Em 1 linha:** parâmetros do gabinete: nome, prazos internos, segurança, feriados e notificações.
**Quem usa:** todos para ver. Editar só SG e AD (protótipo e matriz M22: AD V C E D; SG V E A parâmetros de negócio; CC, TC, AF, AU só V). Os outros perfis veem o ecrã desativado («Só leitura para o seu papel»). Extra: `?sec=regras` é o motor de obrigações (M06).
**O que se vê (blocos):** cabeçalho com «Guardar alterações» (só SG e AD); quatro painéis: Gabinete, Segurança, Calendário, Notificações.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Nome do gabinete | texto | Sim | Não vazio (CHECK do esboço) | `organizacoes.nome` |
| Prazo interno por defeito | lista | Sim | «3 dias antes do prazo legal» ou «5 dias antes». BR-027: o prazo interno é em dias úteis, nunca posterior ao legal; precedência cliente, gabinete, regra (FR-M22-002, por validar). Dúvida 7 | `configuracoes_organizacao` (sem DDL) |
| MFA obrigatório para a equipa | caixa | Sim | Marcada e bloqueada; não pode ser desligada (FR-M18-005) | Política `aal2` |
| Fim de sessão por inatividade | lista | Sim | 30 minutos [Proposta] ou 15 minutos (FR-M22-005) | `configuracoes_organizacao` |
| Feriados (botão «Gerir feriados») | tabela | Sim | Nacionais e municipais por ano, com fonte (URL e data de consulta) e confirmação (FR-M22-004). O protótipo só mostra um aviso | `feriados` (data, nome, âmbito, município, fonte_url, fonte_data_consulta, confirmado_por) |
| Resumo diário de prazos por email | caixa | Não | Desligada por defeito | `preferencias_notificacao` (sem DDL) |
| Alerta imediato de obrigação em atraso | caixa | Não | Ligada por defeito | idem |
| Alerta de revelação de acesso sem justificação | caixa | Não | Ligada por defeito | idem |
| Fuso horário | texto | Sim | Europe/Lisbon. [Proposta] não visível no protótipo | `organizacoes.fuso_horario` |
| Listas configuráveis, modelos de mensagem, janela de MFA, duração máxima de acesso temporário, N dias úteis do dashboard | vários | Sim | FR-M22-001, 003, 005, 006. [Proposta] não existem no protótipo | `configuracoes_organizacao` |

**Regras de negócio ligadas:** alterações ficam na auditoria; regras do motor de obrigações são versionadas e só entram em produção após validação por CC diferente do autor (BR-023, FR-M06).
**Ações:** «Guardar alterações» e «Gerir feriados» (simulados).
**Estados:** 1, 3, 4, 5 (alterar segurança), 6.
**Módulo e prioridade:** M22 e M06, P0 (parâmetros de prazo, segurança e dashboard P1).

---

## Portal do cliente (S28 a S32)

Layout próprio sem barra lateral do backoffice; cada cliente só vê os seus dados (M14, FR-M14-001, isolamento testado). Perfis PA e PU; o protótipo usa um cliente sintético fixo e não distingue PA de PU. Os estados internos do gabinete nunca aparecem: o portal traduz os 10 estados do mapa em 5 textos («Em preparação», «Precisamos de documentos», «Entregue», «Concluída», «O gabinete vai contactar») (função `clientView`, `app.js`). MFA obrigatório para PA, recomendado para PU (FR-M14-006). Tabela de pertença: `portal_membros` (papel PA ou PU, permissões jsonb, ativo, convidado_por).

### S28 Portal: dashboard (`s28-portal-dashboard`)
**Em 1 linha:** resumo do mês para o cliente: o que falta entregar, estado das obrigações e conta corrente.
**Quem usa:** PA e PU (matriz M01: resumo do cliente).
**O que se vê (blocos):** título «Olá, bem-vindo ao seu portal»; painéis «O que precisamos de si», «Obrigações do mês», «Conta corrente».

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Pedidos abertos (título e «até» data) | texto | Auto | Só pedidos do próprio cliente | `pedidos_documentos` |
| Obrigação e estado simplificado | texto | Auto | Mostra apenas obrigações aplicáveis; estado traduzido (5 textos acima) | `obrigacoes_instancias` via vista do portal |
| Conta corrente (valor em dívida) | euros | Auto | Visível ao PA; para PU depende da permissão (FR-M14-005, P3). Matriz: PU sem acesso a M11 | `honorarios_lancamentos`, `recebimentos` (sem DDL) |
| Mês de referência | texto | Auto | Novembro 2026 no protótipo | Calculado |

**Ações:** «Enviar documentos» (liga a S29); «Ver pagamentos» (liga a S30). Sem gravação.
**Estados:** 1, 2, 3, 8.
**Módulo e prioridade:** M14, P2.

### S29 Portal: documentos (`s29-portal-documentos`)
**Em 1 linha:** o cliente envia os documentos pedidos pelo gabinete.
**Quem usa:** PA e PU (V C t; PA pode apagar antes de validado, matriz M12).
**O que se vê (blocos):** painel «Pedidos abertos»; zona de largar ficheiros; painel «Enviados recentemente».

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Pedido (título, estado, prazo) | texto | Auto | Estados do protótipo: Por entregar, Entregue parcialmente | `pedidos_documentos` |
| Ficheiros | ficheiro (vários) | Sim | PDF, JPG, PNG, XLSX ou XML até 20 MB [Proposta]; tipo e tamanho validados (FR-M12-005). O protótipo só lista os nomes | Carregamento do cliente; `documentos_versoes` |
| Pedido a que responde | ligação | [Proposta] | Resposta a um pedido (FR-M13-006). O protótipo não associa | `pedidos_documentos_itens` |
| Enviados recentemente (nome, estado) | texto | Auto | Validado ou outro; só ficheiros do cliente | `documentos` |

**Ações:** «Escolher ficheiros» ou arrastar (no protótipo mostra «Envio simulado», nada é enviado).
**Estados:** 1, 2, 3, 6, 8.
**Módulo e prioridade:** M14, M12, M13, P2.

### S30 Portal: obrigações (`s30-portal-obrigacoes`)
**Em 1 linha:** estado simplificado das obrigações e guias de pagamento.
**Quem usa:** PA; PU conforme o que o PA permitir (matriz M05).
**O que se vê (blocos):** tabela de obrigações; atalho «Ver honorários do gabinete».

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Obrigação | texto | Auto | Só aplicáveis ao cliente | `tipos_obrigacao` |
| Prazo legal | data | Auto | Prazo legal efetivo (BR-026); o prazo interno nunca se mostra | `obrigacoes_fases.prazo_legal_efetivo` |
| Estado | etiqueta | Auto | Traduzido a partir dos estados internos; nunca notas internas | `obrigacoes_instancias` |
| Guia de pagamento | ficheiro | Auto | Só obrigações com fase de pagamento; «Sem pagamento» nas outras | `documentos` (evidências) |

**Ações:** «Descarregar guia» (simulado, ficheiro fictício).
**Estados:** 1, 2, 3, 8.
**Módulo e prioridade:** M14, M05, M07, P2.

### S31 Portal: honorários (`s31-portal-honorarios`)
**Em 1 linha:** honorários do gabinete e estado de pagamento; a fatura é emitida no software certificado.
**Quem usa:** PA; inventário diz PU conforme permissão, mas a matriz M11 dá PU «-» (dúvida 8). Sem faturação no ERP (BR-030).
**O que se vê (blocos):** painel «Honorários do gabinete» com tabela.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Documento | texto | Auto | Referência ao documento do software certificado (tipo, série, número); nunca documento do ERP | `faturas_referencias` (sem DDL) |
| Período | texto | Auto | Ex.: Novembro 2026 | `honorarios_lancamentos.periodo_codigo` |
| Valor | euros | Auto | `numeric(12,2)` EUR | `honorarios_lancamentos.valor` |
| Vencimento | data | Auto | Só leitura | `faturas_referencias` |
| Estado | etiqueta | Auto | Pago ou Por pagar (o interno inclui vencido e lembretes, não mostrado) | `recebimentos` |

**Ações:** só leitura; sem pagamento online (fora do MVP).
**Estados:** 1, 2, 3, 8.
**Módulo e prioridade:** M14, M11, P2 (conta corrente do portal P3, FR-M14-005).

### S32 Portal: comunicações (`s32-portal-comunicacoes`)
**Em 1 linha:** conversa do cliente com a equipa do gabinete.
**Quem usa:** PA e PU.
**O que se vê (blocos):** aviso «Não envie senhas por mensagem»; fio de mensagens (equipa à esquerda, cliente à direita); caixa de escrita e «Enviar».

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Mensagem | texto | Sim | Não vazia. O protótipo recusa texto com «senha», «password» ou «pwd» (BR-035: aviso para padrões de senha antes de gravar). [Proposta] limite de tamanho | Cliente |
| Autor e data/hora | texto | Auto | Ex.: Tiago Freitas (fictício), 02/12/2026 09:40 | Sessão |
| Anexos | ficheiro | Não | [Proposta] não existem no protótipo; FR-M03-012 prevê anexos nas comunicações | `documentos` |
| Notificação à equipa | evento | Auto | [Hipótese] por email sem conteúdo sensível (FR-M21-002); `notificacoes`, sem DDL | `envios_email` |

**Regras:** [Hipótese] as mensagens aparecem no separador «Comunicações» da ficha 360 (FR-M03-012, P2); o requisito fala de «registo de comunicações» e não de chat em tempo real, por isso o âmbito de S32 está por confirmar (dúvida 6).
**Ações:** «Enviar» acrescenta a mensagem no ecrã (simulação local, não grava).
**Estados:** 1, 2, 3, 6, 8.
**Módulo e prioridade:** M14, M03, P2.

---

## Página «Estados» (`estados`)
**Em 1 linha:** referência visual dos 8 padrões de estado de sistema usados em todos os ecrãs (fora dos 32).
**Quem usa:** quem desenha e testa; sem perfil (DESIGN_SYSTEM.md secção 5).
**O que se vê (blocos):** grelha de 8 painéis numerados; o 5 (confirmação) tem botão «Cancelar» e «Reabrir novembro de Padaria Lumivale» com ação de demonstração.

**Campos (os 8 padrões):**

| N.º | Estado | Quando | Ação | Regra |
|---|---|---|---|---|
| 1 | A carregar | Pedido em curso | Nenhuma | Esqueleto com a forma da tabela; `aria-busy` |
| 2 | Vazio | Sem registos ou filtros sem resultado | «Limpar filtros» ou criar | `role="status"` |
| 3 | Erro | Falha de servidor ou rede | «Tentar novamente» | Código de referência |
| 4 | Sem permissões | Papel sem acesso | «Pedir acesso temporário» (liga a S23) | O item sai do menu |
| 5 | Confirmação | Ação irreversível ou com efeito em terceiros | Cancelar e botão com objeto e consequência | Modal com foco preso |
| 6 | Sucesso | Operação concluída | Ex.: «Ver fecho mensal» | Toast 5 s, com anulação 9 s |
| 7 | Dados indisponíveis | Dependência externa em falha | «Verificar ligação» | Degradação parcial |
| 8 | Sessão expirada | 30 minutos sem atividade [Proposta] | «Iniciar sessão novamente» | Regressa a S01; rascunho local por analisar (RGPD) |

**Ações:** só demonstração.
**Estados:** n/a.
**Módulo e prioridade:** transversal (M22, DESIGN_SYSTEM), P0 (os padrões são requisito do desenho).

---

## Dúvidas para o Luiz

1. **Lembretes de pedidos (S18).** O protótipo usa 2 lembretes (3 e 6 dias); BR-043 propõe até 5, intervalo mínimo de 2 dias úteis e janela 09h00 a 19h00 [Por validar]. Qual a regra a seguir?
2. **Retenção de documentos (S17).** O protótipo mostra 5 e 10 anos; BR-031 propõe 10 anos para documentos contabilísticos e fiscais. Confirmar com o contabilista certificado.
3. **Custo por hora (S20).** FR-M16-002 diz que só SG e AF veem o custo por colaborador; o menu do protótipo deixa CC, AD e AU entrarem. Quem pode ver custo e margem?
4. **Acesso temporário (S23).** Protótipo mostra «4 h» para pedido fora da carteira; BR-011 fixa máximo de 30 dias e o cofre propõe 4 h só para acesso de emergência. Mantêm-se os dois regimes?
5. **Carga da equipa (S22).** Inventário põe P0, requisitos põem P1 e P2. Todos os perfis veem a carga de todos ou só SG, CC, AD e AU? De onde vêm as horas planeadas (estimativa por tarefa)?
6. **Mensagens no portal (S32).** Querem um chat com a equipa ou só registo de comunicações na ficha do cliente (FR-M03-012)?
7. **Prazo interno por defeito (S27).** O protótipo usa dias corridos («3 dias antes»); BR-027 pede dias úteis. Qual o valor por defeito?
8. **Honorários no portal (S31).** O PU deve ver honorários? A matriz diz que não, o inventário diz «conforme permissão do PA». E as classificações de integrações do protótipo (AT, Segurança Social, bancos) devem alinhar-se com a estratégia (consulta automática: Indisponível)?
