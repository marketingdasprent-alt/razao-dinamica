Estado: Proposto

# Critérios de aceitação (P0 e P1)

Agente: A01 Chief Product Architect. Data: 2026-12-09.

Formato Dado / Quando / Então (Given / When / Then). ID: `AC-Mxx-nnn.k`, em que `Mxx-nnn` é o FR e `k` o número do critério. Cobre todos os FR P0 (77) e P1 (55) de `FUNCTIONAL_REQUIREMENTS.md`. Todos os dados de teste são sintéticos. Onde se lê "utilizador com permissão", aplica-se a matriz de `05_SECURITY_COMPLIANCE/ACCESS_CONTROL_MATRIX.md`. Prazos concretos nunca aparecem aqui: os testes do motor usam as datas de referência de `01_DISCOVERY/FISCAL_OBLIGATIONS_RESEARCH.md` secção 3 e os casos de `03_ARCHITECTURE/OBLIGATIONS_ENGINE_DESIGN.md` secção 12, depois de validados por CC. Os critérios de M05 a M09 e M13 seguem esse desenho.

## M01 Dashboard executivo

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M01-001.1 | um TC com 10 instâncias na carteira no período corrente (3 Pendente, 4 Em execução, 3 Submetida) | abre o dashboard | vê os contadores 3, 4 e 3 nos estados respetivos e zero instâncias de clientes fora da carteira |
| AC-M01-002.1 | uma instância Em execução cujo prazo legal efetivo de submissão foi ontem e outra a vencer dentro de N dias úteis | o SG abre o dashboard | a primeira aparece em "Em atraso" (indicador derivado, estado persistido continua Em execução) e a segunda em "A vencer", ambas com cliente, obrigação, prazo e responsável |
| AC-M01-003.1 | duas carteiras com responsáveis diferentes | o SG filtra pela carteira A | todos os indicadores mostram só dados da carteira A |
| AC-M01-004.1 | um cliente Ativo sem perfil fiscal validado | o SG abre o indicador de cobertura | o cliente aparece com o motivo "perfil fiscal não validado" |
| AC-M01-005.1 | três colaboradores com instâncias abertas | o SG abre a carga por pessoa | vê o número de instâncias abertas e a vencer por colaborador, ordenado do maior para o menor |
| AC-M01-010.1 | o indicador "Em atraso" mostra 5 | o utilizador clica no indicador | abre o mapa com o filtro de estado Em atraso aplicado e 5 células visíveis |

## M02 Gestão de clientes

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M02-001.1 | um AF autenticado com MFA | cria um cliente pessoa coletiva com nome e NIF válido | o cliente fica em "Em onboarding" e o evento de criação é registado em M20 |
| AC-M02-002.1 | um NIF com dígito de controlo inválido | o AF tenta gravar | a gravação é recusada com a mensagem "NIF inválido" junto ao campo |
| AC-M02-002.2 | um cliente Ativo com o NIF X | outro utilizador tenta criar cliente com o NIF X | a criação é recusada e é mostrada ligação ao cliente existente (se o utilizador tiver permissão para o ver) |
| AC-M02-003.1 | o formulário de cliente | o AF indica CAE principal, dois secundários, morada e município fiscal | os dados ficam gravados e visíveis no separador Dados gerais |
| AC-M02-004.1 | um cliente Em onboarding sem CC responsável | o CC tenta passá-lo a Ativo | a transição é recusada com a lista de pré-requisitos em falta (BR-005) |
| AC-M02-004.2 | um cliente Ativo | o CC tenta passá-lo diretamente a Arquivado | a transição é recusada (BR-004) |
| AC-M02-004.3 | um cliente Ativo | o CC passa-o a Em saída com data de fim | a checklist de revogação de acessos é criada e o motor não gera instâncias para períodos posteriores à data de fim |
| AC-M02-005.1 | um cliente com CC responsável A ativo | o SG aprova a mudança para o CC B a partir de hoje | a linha de A fica com data "até" de ontem, a de B com "desde" hoje, e nunca há dois CC ativos em simultâneo |
| AC-M02-005.2 | um TC sem permissão de aprovação | propõe a mudança de CC | a mudança fica pendente até aprovação do SG |
| AC-M02-006.1 | o catálogo de serviços em M22 | o AF associa dois serviços ao cliente | os serviços aparecem na ficha e servem de condição ao motor |
| AC-M02-007.1 | 300 clientes sintéticos | o utilizador pesquisa por parte do NIF | a lista mostra os clientes correspondentes em menos de 300 ms p95 (NFR-PERF-007) |
| AC-M02-007.2 | a lista de clientes | o utilizador filtra por regime IVA e responsável e ordena por nome | só os clientes que cumprem ambos os filtros aparecem, ordenados |
| AC-M02-008.1 | um ficheiro Excel com 10 linhas, 2 com NIF inválido | o AF importa | a pré-visualização mostra 8 válidas e 2 com erro; só as 8 são importadas após confirmação; o relatório lista as 2 rejeitadas |
| AC-M02-008.2 | o mesmo ficheiro importado de novo | o AF confirma a importação | nenhum cliente é duplicado; o relatório indica "sem alterações" para as 8 linhas |
| AC-M02-009.1 | um utilizador sem permissão X em M02 | tenta exportar | a opção não aparece e o pedido direto ao servidor é recusado |
| AC-M02-009.2 | um SG com permissão X e um filtro aplicado | exporta | recebe um ficheiro Excel só com as linhas filtradas e a exportação fica registada com filtros e número de linhas |
| AC-M02-010.1 | dois clientes com a etiqueta "Prioritário" | o utilizador filtra pela etiqueta | só esses dois aparecem |
| AC-M02-011.1 | um cliente cujo regime IVA foi alterado | o utilizador abre o histórico | vê o valor anterior, o novo, o autor e a data |
| AC-M02-012.1 | um cliente arquivado com o NIF Y | o AF cria cliente com o NIF Y | o sistema propõe reativar o arquivado em vez de criar outro |
| AC-M02-014.1 | um cliente Inativo | o SG arquiva com motivo | o cliente sai das listas por defeito, continua pesquisável com o filtro "Arquivados" e nenhum dado é apagado |

## M03 Ficha 360

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M03-001.1 | um cliente com 2 instâncias em atraso e um acesso a expirar | o CC abre a ficha | o Resumo mostra identificação, estado, CC, técnicos, serviços, obrigações abertas e os dois tipos de alerta, em menos de 1,5 s p95 |
| AC-M03-002.1 | um TC na carteira | edita um campo não fiscal | a alteração grava; ao tentar editar um campo fiscal, o campo está só de leitura |
| AC-M03-003.1 | um perfil fiscal "IVA trimestral" vigente desde janeiro | o CC regista "IVA mensal" vigente desde julho | o histórico mostra os dois perfis com datas e os períodos anteriores a julho mantêm as instâncias trimestrais |
| AC-M03-004.1 | um perfil fiscal não validado | corre a geração de instâncias | o cliente não recebe instâncias e aparece no indicador FR-M01-004 |
| AC-M03-004.2 | um CC | valida o perfil | ficam registados autor e data da validação e a geração seguinte inclui o cliente |
| AC-M03-005.1 | um cliente | o AF acrescenta um contacto com email inválido | a gravação é recusada com mensagem no campo |
| AC-M03-006.1 | um cliente com instâncias em 3 períodos | o utilizador abre o separador Obrigações | vê as instâncias agrupadas por período, com estado e fases; clicar abre o detalhe da célula |
| AC-M03-007.1 | um cliente com 3 acessos registados | o TC abre o separador Acessos | vê plataforma, tipo, âmbito, validade e estado, e nenhum valor de segredo |
| AC-M03-008.1 | alterações feitas por 2 utilizadores | o CC abre o Histórico | vê os eventos do cliente por ordem cronológica inversa com autor e ação |
| AC-M03-013.1 | um SG com MFA verificado há mais de 5 minutos | pede para revelar o IBAN | o sistema pede nova verificação MFA e motivo antes de mostrar o valor; a revelação fica registada |
| AC-M03-013.2 | um TC sem permissão R | tenta revelar o NISS | a ação não está disponível e o pedido direto é recusado |
| AC-M03-014.1 | uma nota com o texto "senha: abc" | o utilizador tenta gravar | aparece aviso a pedir confirmação e a recomendar o gestor externo; se confirmar, a gravação fica registada com indicação de aviso ignorado |

## M04 Cofre de acessos

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M04-001.1 | um cliente | o CC regista um acesso AT do tipo "subutilizador AT" com âmbito e validade | o acesso aparece na ficha com estado "ativo" e o evento é auditado |
| AC-M04-002.1 | uma migration que cria a coluna `password` numa tabela | corre a suite de testes | o teste de schema falha e o CI bloqueia o merge |
| AC-M04-003.1 | um acesso do tipo "segredo externo" | o CC grava a referência do item no gestor externo | só a referência é guardada; o formulário não tem campo para o valor |
| AC-M04-004.1 | um TC na carteira com MFA verificado há 2 minutos | pede acesso indicando a instância de IVA do período | o evento é registado com utilizador, cliente, item, justificação, data e IP, e só depois é mostrada a ligação ao item externo |
| AC-M04-004.2 | um TC com MFA verificado há 20 minutos | pede acesso | o sistema exige nova verificação MFA antes de continuar |
| AC-M04-004.3 | um TC fora da carteira e sem acesso temporário | pede acesso | a ligação não é mostrada e é proposto criar pedido de acesso temporário |
| AC-M04-005.1 | um pedido de acesso temporário de um TC | o SG aprova por 4 h com revelação incluída | o TC consegue pedir acesso durante 4 h; depois da expiração o pedido é recusado pela política de acesso |
| AC-M04-006.1 | notas de acesso com "pwd=" | o utilizador tenta gravar | aparece aviso de padrão de senha (igual a AC-M03-014.1) |
| AC-M04-007.1 | um acesso com validade a 10 dias e uma rotação anual vencida | o CC abre o dashboard ou a ficha | ambos aparecem como alertas com data |
| AC-M04-008.1 | um cliente passado a Em saída | o CC abre a checklist de revogação | vê os 4 passos (retirar nomeações, apagar itens externos, comunicar ao cliente, marcar revogado) e o cliente só passa a Inativo com todos concluídos ou dispensados com motivo pelo SG |
| AC-M04-010.1 | um colaborador que revelou 5 acessos nos últimos 12 meses | o SG abre a checklist de saída desse colaborador | vê os 5 acessos com cliente e data para iniciar rotação |
| AC-M04-011.1 | 20 acessos importados do plano de saída do Excel | o SG filtra por "a migrar para delegação" | vê o número e a lista desses acessos e o progresso em percentagem |

## M05 Mapa mensal de obrigações

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M05-001.1 | 300 clientes e 25 tipos de obrigação sintéticos | o utilizador abre o mapa do período corrente na vista por período de referência | vê uma linha por cliente da sua carteira e uma coluna por tipo, interativa em menos de 2 s p95 (NFR-PERF-001); combinações sem instância aparecem como "Não aplicável" derivado, sem histórico |
| AC-M05-001.2 | uma obrigação trimestral do 1.º trimestre | o utilizador vê março na vista por período e depois abre a vista "o que vence este mês" no mês do prazo | na vista por período a célula aparece em março com o rótulo T1; na vista por prazo aparece no mês em que vence |
| AC-M05-002.1 | a grelha com mais linhas e colunas do que cabem no ecrã | o utilizador desloca na vertical e na horizontal | o cabeçalho e a coluna de cliente permanecem visíveis |
| AC-M05-003.1 | células nos 9 estados persistidos e uma em atraso | o utilizador vê a grelha em escala de cinzentos | os 10 estados apresentados distinguem-se por texto ou ícone (NFR-ACC-002) e a célula em atraso mostra também o estado de trabalho (por exemplo, "Em revisão") |
| AC-M05-003.2 | o tipo enumerado de estados persistidos | alguém tenta gravar o valor "em_atraso" | a gravação é recusada porque o tipo enumerado só tem 9 valores |
| AC-M05-004.1 | uma célula Pendente | o técnico tenta passá-la a Submetida | o servidor recusa com "transição inválida" (tabela 5.1 de BR-013) |
| AC-M05-004.2 | uma célula Pronta para submissão e um técnico sem permissão de submeter | tenta passá-la a Submetida | o servidor recusa por permissão (BR-014) |
| AC-M05-004.3 | uma célula preparada pelo utilizador A em Em revisão | o mesmo utilizador A tenta passá-la a Pronta para submissão | o servidor recusa por quatro olhos (BR-015), salvo exceção configurada e registada |
| AC-M05-004.4 | uma tentativa de alterar a coluna de estado diretamente, fora da função de transição | a atualização é executada | o trigger recusa a alteração |
| AC-M05-004.5 | uma célula Em execução com tarefa obrigatória da preparação por concluir | o técnico tenta enviar para Em revisão | o servidor recusa e indica a tarefa em falta |
| AC-M05-005.1 | uma instância de IVA com fase de pagamento | o CC regista submissão, aceitação e pagamento em momentos diferentes | cada fase guarda estado, data, autor e prazo próprio, visíveis no detalhe |
| AC-M05-005.2 | uma instância Submetida com aceitação por confirmar | o técnico responsável tenta marcá-la Concluída | o servidor recusa (BR-017); depois de registar aceitação "aceite" e pagamento "pago confirmado" a transição é aceite |
| AC-M05-005.3 | uma instância cuja fase de pagamento está "a cargo do cliente sem confirmação" com evidência de envio da guia | o CC marca Concluída | a transição é aceite e a célula mostra marca de risco de pagamento [depende da decisão pendente 3 de BR] |
| AC-M05-006.1 | uma instância com prazo interno ultrapassado e prazo legal ainda por vencer | o utilizador vê a célula | aparece a marca de atraso interno, distinta da de atraso legal, e a célula não mostra "Em atraso" |
| AC-M05-006.2 | uma instância Em execução cujo prazo legal efetivo terminou ontem | o utilizador abre o mapa | a célula apresenta "Em atraso" sem que o estado persistido mude; o job diário regista uma única vez o evento "entrou em atraso" para esse prazo |
| AC-M05-006.3 | uma instância em atraso legal | é validada uma prorrogação que adia o prazo para a próxima semana | na leitura seguinte a célula deixa de mostrar "Em atraso", e o histórico guarda o prazo anterior, o novo e o despacho |
| AC-M05-007.1 | o mapa com filtros por estado Bloqueada e responsável X | o utilizador aplica os filtros e pesquisa por parte do nome | só as linhas que cumprem os critérios aparecem, em menos de 300 ms p95 |
| AC-M05-008.1 | o mapa | o utilizador oculta 5 colunas e move uma coluna para o início | a grelha reflete a configuração; a reordenação tem alternativa por menu (sem arrastar) |
| AC-M05-009.1 | 50 células selecionadas, 3 das quais em estado que não permite a transição | o técnico aplica "Em execução" em lote e confirma | 47 células mudam, 3 ficam iguais com motivo no relatório (nunca tudo ou nada); existem 47 eventos de auditoria com o mesmo identificador de lote |
| AC-M05-010.1 | o utilizador A e o utilizador B com a mesma célula aberta na versão 4 | A grava (versão 5) e depois B tenta gravar sobre a versão 4 | a gravação de B é recusada e B vê o valor atual com a mensagem de conflito |
| AC-M05-011.1 | uma célula com 4 transições e uma alteração de prazo por prorrogação | o utilizador abre o histórico | vê as 4 transições (autor, data, estado anterior e novo, motivo, ciclo) e a alteração de prazo com a causa, e pode exportar |
| AC-M05-012.1 | uma célula Pronta para submissão sem comprovativo de submissão | o CC tenta passá-la a Submetida | o servidor recusa e a interface pede o anexo do tipo comprovativo de submissão |
| AC-M05-012.2 | um comprovativo anexado | o CC substitui o ficheiro | fica uma nova versão; a anterior continua consultável e não pode ser apagada |
| AC-M05-012.3 | uma comunicação feita pelo software do cliente | o técnico marca a fase de submissão como dispensada com evidência de confirmação de terceiro e o CC passa a Submetida | a transição é aceite (BR-016) |
| AC-M05-013.1 | um cliente com 10 instâncias, das quais 6 Concluídas e 1 dispensada como Não aplicável | o utilizador vê a linha | o progresso mostra 6 de 9 aplicáveis (67%) e os totais da coluna e da carteira atualizam-se |
| AC-M05-014.1 | uma vista com filtros e 10 colunas | o utilizador com permissão X exporta | o Excel contém só as linhas e colunas da vista, com estados em texto, e a exportação é registada |
| AC-M05-014.2 | um valor de célula ou nome de cliente iniciado por "=" | é exportado | o valor aparece como texto e não é interpretado como fórmula (NFR-SEC-011) |
| AC-M05-015.1 | dois utilizadores com o mapa aberto | A muda uma célula | B vê a célula atualizada em menos de 2 s p95 sem recarregar |
| AC-M05-016.1 | um técnico | tenta dispensar uma instância como Não aplicável | a ação não está disponível; o pedido direto é recusado |
| AC-M05-016.2 | um CC | dispensa como Não aplicável sem motivo, ou reverte para Pendente sem motivo | a gravação é recusada até indicar motivo |
| AC-M05-017.1 | uma célula Em execução | o técnico bloqueia com categoria "acesso" e texto, ligada ao acesso AT do cliente | a célula fica Bloqueada com categoria, texto e ligação; ao desbloquear volta a Em execução |
| AC-M05-018.1 | obrigações anuais publicadas | o CC abre a vista anual | vê uma coluna por obrigação anual e o estado de cada cliente no exercício |
| AC-M05-019.1 | o foco na primeira célula da grelha | o utilizador usa setas, Enter para abrir o seletor de estado e Escape para fechar | consegue navegar e mudar o estado sem rato, com foco sempre visível |
| AC-M05-020.1 | uma célula | o TC comenta e menciona o CC | o comentário fica no histórico da célula e o CC recebe notificação na aplicação |
| AC-M05-022.1 | um ficheiro de mapa mensal com células "feito" | corre a migração do período aprovado | essas células ficam no estado de legado a rever e não em Concluída (BR-039) |
| AC-M05-024.1 | uma vista com filtros, colunas e ordem | o utilizador guarda-a com nome | a vista fica disponível só para ele e reabre com os mesmos filtros, colunas e ordem |

## M06 Motor de obrigações

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M06-001.1 | o catálogo | o CC cria o tipo "IVA declaração periódica mensal" com fases submissão, aceitação e pagamento | o tipo fica disponível para regras e o mapa só mostra essas fases |
| AC-M06-002.1 | uma regra versão 1 com vigência desde um período P1 e instâncias abertas e concluídas em P2 | o CC publica a versão 2 com vigência desde P2 | não é criada nenhuma segunda instância para P2 (chave sem versão); as abertas passam a referir a versão 2 com datas recalculadas e as concluídas mantêm a versão 1 |
| AC-M06-003.1 | uma regra com condição "regime IVA = normal mensal" | corre a geração para um cliente trimestral e outro mensal | só o cliente mensal recebe a instância |
| AC-M06-004.1 | uma regra "relativo ao fim do período" e outra "data fixa no ano seguinte" | corre o cálculo para os casos de referência validados | as datas calculadas coincidem com as datas de referência |
| AC-M06-005.1 | uma regra do tipo "janela" e outra do tipo "datas múltiplas" | corre o cálculo | a primeira produz data de abertura e de fecho; a segunda produz uma data por prestação |
| AC-M06-006.1 | um prazo interno do gabinete de 5 dias úteis e uma configuração do cliente de 8 para o mesmo tipo | é calculada a instância desse cliente | o prazo interno cai 8 dias úteis antes do legal efetivo e nunca depois dele (BR-027) |
| AC-M06-006.2 | uma instância com prazo interno manual | o prazo legal efetivo muda por data oficial | o prazo interno manual mantém-se até ser limpo |
| AC-M06-007.1 | um prazo base que cai num domingo, com política "próximo dia útil" | é calculado | a data efetiva é a segunda-feira seguinte (ou o dia útil seguinte se for feriado nacional) |
| AC-M06-007.2 | um prazo base que cai em agosto numa obrigação abrangida pela regra transversal de agosto | é calculado | a data é adiada segundo a regra versionada e nunca antecipada |
| AC-M06-007.3 | uma data calculada, uma data oficial importada e uma prorrogação validada para a mesma fase | é determinado o prazo legal efetivo | prevalece a prorrogação; sem ela, a data oficial; sem ambas, a calculada (BR-026) |
| AC-M06-008.1 | uma prorrogação registada só para a fase de submissão | o CC valida a prorrogação | as instâncias abertas abrangidas mudam só a data de submissão; o histórico guarda a data anterior, a nova e o despacho |
| AC-M06-008.2 | uma prorrogação ainda não validada | o utilizador vê as instâncias | as datas não mudam |
| AC-M06-009.1 | uma versão em rascunho | corre a geração | a versão não gera instâncias |
| AC-M06-010.1 | uma versão criada pelo CC A | o CC A tenta validá-la | a validação é recusada; o CC B consegue validar |
| AC-M06-011.1 | a geração já executada para o período P | a geração corre de novo para P, e em paralelo uma geração desencadeada por alteração de perfil do mesmo cliente | não é criada nenhuma instância duplicada (chave cliente, tipo, período) e o registo da execução indica zero novas |
| AC-M06-011.2 | um tipo ativo sem versão publicada que cubra o período | corre a geração | não são criadas instâncias desse tipo e é registado o alerta "sem regra vigente" |
| AC-M06-012.1 | uma nova versão em rascunho | o CC pede a pré-visualização | vê a lista de clientes que ganham ou perdem a obrigação e as instâncias com datas alteradas, sem nada gravado |
| AC-M06-013.1 | uma instância Concluída gerada pela versão 1 | é publicada a versão 2 para o mesmo período | a instância concluída mantém as datas e a referência à versão 1 |
| AC-M06-013.2 | um cliente cujo enquadramento muda e deixa de estar sujeito a uma obrigação com uma instância Pendente sem trabalho e outra Em execução | o CC valida o novo enquadramento | a Pendente passa a Não aplicável com motivo "enquadramento alterado"; a Em execução fica igual e é gerado alerta "rever aplicabilidade" ao CC |
| AC-M06-014.1 | uma data oficial publicada diferente da calculada | o CC regista a data oficial | a instância passa a usar a data oficial e é gerado alerta de divergência para revisão |
| AC-M06-015.1 | uma versão cujo cálculo diverge de uma data de referência | o CC tenta publicar | a publicação é bloqueada e o relatório mostra o caso divergente |
| AC-M06-016.1 | um cliente sujeito à regra | o CC desativa a obrigação para esse cliente com motivo | a geração seguinte não cria a instância para o cliente e o motivo fica no histórico |
| AC-M06-018.1 | uma versão sem URL de fonte | o CC tenta submetê-la para validação | é recusada até indicar URL e data de consulta |

## M07 Calendário fiscal

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M07-001.1 | instâncias com fases por cumprir, tarefas e pedidos de documentos com datas no mês | o CC abre o calendário operacional | vê por dia os prazos legais e internos das fases, as datas limite de tarefas e de pedidos, só da sua carteira |
| AC-M07-001.2 | o calendário geral do ano | o CC abre a vista de conferência | vê as datas de cada tipo e fase calculadas sem clientes, para comparar com o calendário oficial |
| AC-M07-002.1 | o calendário | o CC filtra pela sua carteira | só aparecem prazos de clientes da carteira |
| AC-M07-003.1 | uma obrigação com prazo de submissão e prazo de pagamento distintos e um prazo interno | o utilizador vê o calendário | os três prazos aparecem com marcação e legenda diferentes, não só por cor |
| AC-M07-004.1 | prazos nos próximos 10 dias úteis | o utilizador abre "Próximos prazos" e clica num item | abre o mapa filtrado por essa obrigação e período |
| AC-M07-005.1 | uma prorrogação validada | o utilizador vê o prazo afetado | o prazo mostra a indicação "prorrogado" e o número do despacho |

## M08 Tarefas

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M08-001.1 | um TC | cria tarefa com cliente, responsável, prazo e prioridade | a tarefa aparece na lista do responsável e na ficha do cliente |
| AC-M08-002.1 | uma recorrência mensal com âncora "último dia útil do mês" e cópia do período anterior | chega a data de criação da ocorrência | a tarefa é criada uma única vez com título, checklist (sem estado de conclusão) e responsável copiados da ocorrência anterior |
| AC-M08-003.1 | uma tarefa com checklist de 4 itens | o TC marca 2 itens | o progresso mostra 50% |
| AC-M08-007.1 | um tipo de obrigação com um modelo de tarefa ligado | o motor gera a instância e a geração repete-se | a tarefa é criada uma única vez, ligada à instância e visível no detalhe da obrigação; o técnico também pode criar tarefas manuais a partir da instância |
| AC-M08-008.1 | um modelo de onboarding | é aplicado a um cliente novo | a checklist é criada com os itens do modelo e responsáveis por defeito |

## M09 Fecho mensal

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M09-001.1 | um modelo de fecho para sociedades com um item automático "pedidos de documentos fechados" | o job corre no início do mês seguinte, duas vezes | é criado um único fecho em estado Aberto para cada cliente sociedade e o item automático reflete o estado real dos pedidos |
| AC-M09-003.1 | um fecho em Pendente de aprovação com todos os itens obrigatórios feitos ou dispensados com motivo | o CC aprova | o fecho fica Fechado com autor e data e os itens automáticos ficam congelados; com itens obrigatórios por fazer a aprovação é recusada |
| AC-M09-004.1 | um fecho Fechado | um CC (ou gestor, conforme decisão) reabre com categoria e motivo | o fecho passa a Reaberto, a aprovação anterior fica no histórico, o número de reaberturas aumenta, CC e gestor são notificados e as instâncias Submetidas não mudam (BR-033) |
| AC-M09-004.2 | um fecho Fechado | um técnico tenta reabri-lo, ou um CC tenta sem motivo | a ação é recusada |

## M10 Contratos e avenças

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M10-001.1 | um cliente | o AF cria contrato com 2 serviços e data de início | o contrato aparece como ativo na ficha |
| AC-M10-002.1 | uma avença em vigor | o AF regista novo valor a partir do mês seguinte | a versão anterior mantém-se para os meses anteriores e a nova aplica-se a partir da data |
| AC-M10-006.1 | um contrato ativo | o AF regista a data de fim | é criada a checklist de revogação de acessos e é proposto o estado Em saída ao CC |

## M12 Gestão documental

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M12-001.1 | um documento do cliente A | um TC sem o cliente A na carteira tenta descarregá-lo pelo endereço direto | o acesso é recusado |
| AC-M12-002.1 | um documento existente | o TC carrega nova versão | ambas as versões ficam consultáveis e a mais recente é a apresentada |
| AC-M12-004.1 | um documento | o TC liga-o a uma instância de IVA | o documento aparece no detalhe da célula |
| AC-M12-005.1 | um ficheiro executável ou acima do tamanho máximo | o utilizador tenta carregar | o carregamento é recusado com mensagem clara |

## M13 Pedidos de documentos

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M13-001.1 | um cliente e período com obrigações ligadas ao pedido | o técnico cria um pedido com 3 itens | o pedido fica com os 3 itens em "em falta", data de envio e data limite derivada do prazo interno da preparação; as instâncias ligadas em Pendente passam a A aguardar documentação |
| AC-M13-004.1 | um pedido com 2 lembretes enviados | o CC abre o pedido | vê data, canal e autor de cada envio e pode exportar o histórico como evidência |

## M17 Leads e oportunidades

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M17-001.1 | a suite de testes atual de `crm/tests` | qualquer migration do ERP é aplicada | todos os testes continuam a passar |
| AC-M17-002.1 | um lead em estado Ganho com NIF válido | o utilizador converte | é criado cliente Em onboarding com nome, contactos e serviço do lead, e o lead fica ligado ao cliente |
| AC-M17-002.2 | um lead Ganho cujo NIF já pertence a um cliente | o utilizador converte | o lead é ligado ao cliente existente e não é criado duplicado |
| AC-M17-002.3 | um lead em estado Proposta enviada | o utilizador tenta converter | a ação não está disponível |
| AC-M17-003.1 | uma conversão concluída | o CC abre o cliente | a checklist de onboarding existe |
| AC-M17-004.1 | um lead convertido | o utilizador abre o lead ou o cliente | vê a ligação para o outro registo |
| AC-M17-005.1 | um lead com serviço "Contabilidade" | é convertido | o cliente tem o serviço contratado correspondente do catálogo |

## M18 Equipa e permissões

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M18-001.1 | um utilizador com papel AF | tenta abrir o separador Acessos de um cliente | não tem acesso (matriz: AF sem acesso a M04) |
| AC-M18-002.1 | o AD retira a permissão E em M05 ao papel TC | um TC tenta mudar uma célula | a mudança é recusada pela base de dados |
| AC-M18-003.1 | um TC com linha ativa em `cliente_equipa` para o cliente A e não para B | abre o mapa | vê A e não vê B |
| AC-M18-004.1 | a suite de testes de autorização | corre no CI | cada célula "sem acesso" da matriz tem um teste que confirma a recusa (NFR-SEC-003) |
| AC-M18-005.1 | um utilizador de equipa sem MFA registado | inicia sessão | só pode registar MFA; qualquer consulta a dados é recusada pela política de acesso |
| AC-M18-006.1 | um acesso temporário que expirou há 1 minuto | o beneficiário tenta ler o cliente | o acesso é recusado mesmo sem a tarefa de limpeza ter corrido |
| AC-M18-006.2 | um pedido de acesso temporário de 45 dias | o SG tenta aprovar | é recusado por exceder o máximo configurado |
| AC-M18-007.1 | um utilizador com sessão aberta em dois dispositivos | o AD desativa a conta | ambas as sessões deixam de aceder a dados no pedido seguinte |
| AC-M18-008.1 | um novo utilizador convidado | abre a ligação de convite expirada | não consegue definir palavra-passe e é-lhe pedido novo convite |
| AC-M18-010.1 | a saída de um colaborador | o SG executa a checklist | cada passo fica registado com data e autor e a conta fica desativada |
| AC-M18-012.1 | um utilizador `gestor` com `pode_editar_leads` falso | tenta editar um lead | o comportamento é igual ao atual (recusado) |

## M19 Relatórios

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M19-001.1 | um SG | exporta clientes, mapa e auditoria | os três ficheiros usam o mesmo formato de datas e terminologia (NFR-I18N) e cada exportação é registada |
| AC-M19-002.1 | um período com 100 instâncias, 90 submetidas no prazo | o SG gera o relatório de cumprimento | o relatório mostra 90% no prazo, discriminado por obrigação e responsável |

## M20 Auditoria

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M20-001.1 | uma alteração ao nome de um cliente | o AU consulta a auditoria | vê entidade, ação, valor antes, valor depois, autor, data e IP |
| AC-M20-002.1 | uma transição de estado que falha a meio da transação | a transação é revertida | não existe evento de auditoria para essa transição |
| AC-M20-003.1 | um AD | tenta alterar ou apagar um evento de auditoria por qualquer meio exposto | a operação é recusada |
| AC-M20-004.1 | uma revelação de acesso, uma exportação e uma importação | o SG filtra a auditoria por esses tipos | vê os três eventos com utilizador e detalhes (sem segredos) |
| AC-M20-005.1 | 10 000 eventos | o AU filtra por cliente e intervalo de datas e exporta | obtém só os eventos correspondentes e a exportação é registada |
| AC-M20-007.1 | eventos de segurança com idade superior ao prazo aprovado | corre a tarefa de retenção | os eventos são eliminados e fica registado um evento de eliminação com o número de registos |
| AC-M20-008.1 | um AD | abre a ficha de um cliente | é registado um evento de consulta com o utilizador e o cliente |

## M21 Integrações

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M21-001.1 | o catálogo de integrações | o AD abre a página | cada integração mostra uma das seis classificações e a data da última revisão |
| AC-M21-002.1 | um convite de utilizador | é enviado o email | o email não contém senha nem dados de clientes, só a ligação de convite |
| AC-M21-007.1 | uma mudança de estado que deve gerar email e o fornecedor de email indisponível | a transação termina | a mudança fica gravada, o envio fica em fila e é repetido até sucesso ou limite, com registo |

## M22 Configurações

| AC | Dado | Quando | Então |
|---|---|---|---|
| AC-M22-001.1 | o AD | acrescenta um motivo de bloqueio | o motivo fica disponível no mapa; motivos em uso não podem ser apagados, só desativados |
| AC-M22-002.1 | um prazo interno por defeito de N dias úteis para uma obrigação | é criada uma regra sem prazo interno próprio | a regra usa o valor por defeito |
| AC-M22-004.1 | os feriados nacionais de um ano carregados com fonte | o motor calcula prazos | os feriados são considerados; um ano sem feriados carregados bloqueia a publicação de regras para esse ano |
| AC-M22-005.1 | a janela de MFA recente alterada de 5 para 3 minutos | um utilizador pede acesso 4 minutos após MFA | o sistema pede nova verificação |
| AC-M22-006.1 | N = 5 dias úteis | o utilizador abre o dashboard | "A vencer" mostra instâncias com prazo nos próximos 5 dias úteis |

## Decisões pendentes para o Luiz

1. Aprovar que os critérios de desempenho sejam verificados em staging com dados sintéticos no volume de referência (300 clientes x 25 colunas).
2. Designar quem fornece e valida os casos de teste de datas do motor (AC-M06-004.1, AC-M06-015.1).
