Estado: Por validar

# Mapeamento de processos operacionais (RD-01, A02 Accounting Business Analyst)

Data: 2026-12-09.

## 0. Como ler este documento

- Todo o conteúdo AS-IS é [Hipótese]: descreve o funcionamento típico de um gabinete de contabilidade em Portugal, com base em conhecimento geral do setor. Não houve entrevistas à equipa da Razão Dinâmica nem acesso aos ficheiros `Acessos Clientes.xlsx`, `controloClientes.xlsx` e `mapa_mensal_conta...xlsx`.
- O TO-BE é [Proposta] e liga cada passo aos módulos M01 a M22 definidos em `00_PROJECT_MANAGEMENT/RD-01_BRIEF.md`.
- Prazos legais, periodicidades e regras de enquadramento não são indicados aqui de propósito: o briefing proíbe inventar prazos fiscais. Onde um prazo é relevante aparece a marca **[Prazo legal a confirmar]**, a preencher no motor de obrigações (M06) com fonte oficial e validação do contabilista certificado.
- Não foram consultadas fontes externas; não há entradas novas em `01_DISCOVERY/SOURCES.md` para este documento.

## 1. Papéis

| Papel | Responsabilidades típicas [Hipótese] | Módulos ERP principais |
|---|---|---|
| Contabilista certificado (CC) | Responsabilidade técnica e legal pelas contas e declarações; revisão e aprovação; submissão ou autorização de submissão; validação de enquadramentos. | M05, M06, M09, M03, M20 |
| Técnico de contabilidade | Lançamento e classificação, reconciliações, preparação de declarações, salários, pedidos de documentos. | M05, M08, M09, M13, M15 |
| Administrativo | Receção e triagem documental, contactos, onboarding administrativo, cobrança, arquivo. | M02, M12, M13, M11, M10 |
| Gestor / sócio | Carteira de clientes, preços e avenças, rentabilidade, carga da equipa, riscos. | M01, M10, M16, M18, M19 |
| Cliente | Envio de documentos, respostas a pedidos, consulta de estado, pagamentos de impostos e honorários. | M14, M13 |

Uma pessoa pode acumular papéis num gabinete pequeno [Hipótese]. O ERP deve permitir permissões por pessoa, não só por função (M18).

## 2. Visão geral do ciclo

```mermaid
flowchart LR
  L[Lead ganho M17] --> O[Onboarding P01]
  O --> A[Acessos a portais P10]
  O --> C[Contrato e avença P09]
  C --> M{{Ciclo mensal}}
  M --> R[Recolha documental P02]
  R --> LC[Lançamento e classificação P03]
  LC --> RB[Reconciliação bancária P04]
  RB --> IVA[IVA P05]
  LC --> SAL[Salários e SS P06]
  IVA --> FM[Fecho mensal P07]
  SAL --> FM
  FM --> M
  FM --> FA[Fecho anual P08]
  C --> COB[Cobrança de avenças P09]
  M -.-> COM[Comunicação com cliente P11]
```

## 3. Processos

Formato de cada processo: objetivo, papéis, entradas, saídas, AS-IS [Hipótese], pontos de controlo, riscos de incumprimento, onde o Excel entra, TO-BE [Proposta].

### P01 Onboarding de cliente

- Objetivo: passar de proposta aceite a cliente operacional com enquadramento, obrigações e acessos definidos.
- Papéis: gestor (proposta e preço), administrativo (dados e documentos), CC (enquadramento e aceitação técnica), cliente.
- Entradas: proposta aceite; identificação da entidade (NIF, certidão permanente ou documento de identificação); CAE; regime de IVA; enquadramento em IRS ou IRC; dados de trabalhadores, se existirem; contabilidade anterior e saldos de abertura, se for mudança de gabinete; procedimentos de identificação do cliente exigidos pela lei de prevenção do branqueamento de capitais [Hipótese, a confirmar com o CC].
- Saídas: ficha de cliente; contrato e avença; lista de obrigações aplicáveis; responsáveis atribuídos; acessos pedidos ou delegados; plano de recolha documental.
- AS-IS [Hipótese]: dados recolhidos por email e telefone, copiados para uma linha no Excel de controlo de clientes; obrigações deduzidas mentalmente pelo CC; acessos anotados no Excel de acessos.
- Pontos de controlo: validação do enquadramento pelo CC; verificação de identificação do cliente; confirmação de que todas as obrigações aplicáveis têm responsável.
- Riscos: enquadramento errado que gera obrigação esquecida; cliente aceite sem identificação completa; saldos de abertura não conferidos; responsável indefinido.
- Excel: `controloClientes.xlsx` (dados do cliente) e `Acessos Clientes.xlsx` (credenciais) [Hipótese sobre o conteúdo, ficheiros não vistos].
- TO-BE [Proposta]: conversão do lead Ganho em cliente (M17 para M02) com checklist de onboarding (M08); ficha com dados fiscais (M02, M03); o motor M06 propõe as obrigações a partir do enquadramento e o CC confirma; contrato e avença (M10); pedido inicial de documentos (M13); registo de acessos em modo delegado ou cofre (M04); tudo auditado (M20).

```mermaid
flowchart TD
  A[Lead Ganho M17] --> B[Criar cliente M02]
  B --> C[Recolher dados e documentos M13]
  C --> D[Enquadramento proposto pelo motor M06]
  D --> E{CC valida?}
  E -- Não --> D
  E -- Sim --> F[Gerar obrigações no mapa M05]
  B --> G[Contrato e avença M10]
  B --> H[Pedir acessos ou delegação M04]
  F --> I[Atribuir responsáveis M18]
  G --> I
  H --> I
  I --> J[Cliente ativo]
```

### P02 Recolha documental mensal

- Objetivo: ter toda a documentação do período antes do lançamento.
- Papéis: administrativo, técnico, cliente.
- Entradas: faturas de compra e venda, extratos bancários, recibos, documentos de despesas, informação de pessoal; dados disponíveis no portal das Finanças (e-fatura) [Hipótese].
- Saídas: dossier do período completo ou lista de documentos em falta.
- AS-IS [Hipótese]: cliente envia por email, WhatsApp, entrega física ou pasta partilhada; insistências manuais; estado de "documentação recebida" marcado no Excel do mapa mensal.
- Pontos de controlo: lista padrão de documentos por cliente; data limite interna de entrega **[Prazo interno a definir pela equipa]**; confirmação de receção.
- Riscos: documentos em falta que atrasam IVA e salários; documentos perdidos em canais dispersos; falta de evidência de que o pedido foi feito ao cliente.
- Excel: coluna de estado documental no mapa mensal [Hipótese].
- TO-BE [Proposta]: pedidos recorrentes gerados por cliente e período (M13) com lembretes; carregamento pelo portal (M14) direto para a pasta do período (M12); célula do mapa M05 passa a "A aguardar documentação" automaticamente enquanto houver pedidos abertos; histórico de insistências como evidência (M20).

### P03 Lançamento e classificação

- Objetivo: registar contabilisticamente os documentos do período.
- Papéis: técnico; CC em revisão por amostragem ou em casos duvidosos.
- Entradas: documentos do período; plano de contas do cliente; regras de classificação habituais.
- Saídas: lançamentos no software de contabilidade certificado; dúvidas registadas para o cliente.
- AS-IS [Hipótese]: trabalho feito no software de contabilidade; o Excel serve para controlar quem lançou o quê e até onde.
- Pontos de controlo: documentos todos lançados; dúvidas resolvidas; revisão de contas sensíveis.
- Riscos: classificação incorreta de IVA dedutível; documentos lançados em duplicado; período lançado sem revisão.
- Excel: marcação "lançado até" no mapa mensal [Hipótese].
- TO-BE [Proposta]: o ERP não substitui o software de contabilidade. Regista o estado por cliente e período (M05), tarefas e dúvidas (M08, M13), horas gastas (M15). Integração com o software certificado classificada em M21 como "Dependente de fornecedor" até validação.

### P04 Reconciliação bancária

- Objetivo: garantir que os saldos contabilísticos batem com os extratos.
- Papéis: técnico; CC aprova divergências relevantes.
- Entradas: extratos bancários; lançamentos do período.
- Saídas: reconciliação por conta bancária; lista de diferenças por justificar.
- AS-IS [Hipótese]: extratos recebidos do cliente em PDF ou exportados do banco; reconciliação no software de contabilidade ou em Excel auxiliar.
- Pontos de controlo: todas as contas reconciliadas; diferenças com justificação; evidência anexada.
- Riscos: movimentos não documentados; contas bancárias do cliente desconhecidas pelo gabinete.
- Excel: folhas auxiliares de reconciliação [Hipótese].
- TO-BE [Proposta]: item obrigatório da checklist de fecho (M09) por conta bancária registada na ficha (M03), com estado, evidência (M12) e aprovação. Integração bancária em M21 marcada "Dependente de autorização".

### P05 Apuramento e submissão de IVA

- Objetivo: apurar e submeter a declaração periódica de IVA e acompanhar o pagamento ou reembolso.
- Papéis: técnico prepara; CC revê e submete ou autoriza; cliente paga.
- Entradas: lançamentos fechados do período; regime e periodicidade de IVA do cliente (definidos no enquadramento) **[Prazo legal a confirmar]**.
- Saídas: declaração submetida; comprovativo; documento de pagamento enviado ao cliente; confirmação de pagamento.
- AS-IS [Hipótese]: técnico marca no Excel do mapa mensal "feito"; o comprovativo fica numa pasta; o envio da guia ao cliente é feito por email; a confirmação de pagamento raramente é registada.
- Pontos de controlo: revisão antes de submeter; comprovativo de submissão; aceitação pela AT; guia enviada; pagamento confirmado.
- Riscos: submissão fora de prazo (coima); valor errado; guia não enviada ou não paga pelo cliente; confusão entre "submetida" e "paga".
- Excel: célula do cliente na coluna IVA do `mapa_mensal_conta...xlsx` [Hipótese].
- TO-BE [Proposta]: célula M05 com o ciclo completo e estados do briefing (Pendente, A aguardar documentação, Em execução, Em revisão, Pronta para submissão, Submetida, Concluída, Em atraso, Bloqueada); campos separados para preparação, submissão, aceitação e pagamento; evidência obrigatória ao passar a Submetida (M12); prazo legal e interno vindos de M06 e mostrados em M07; alertas de atraso em M01.

```mermaid
stateDiagram-v2
  [*] --> Pendente
  Pendente --> A_aguardar_documentacao
  A_aguardar_documentacao --> Em_execucao
  Pendente --> Em_execucao
  Em_execucao --> Em_revisao
  Em_revisao --> Em_execucao: correções
  Em_revisao --> Pronta_para_submissao: CC aprova
  Pronta_para_submissao --> Submetida: comprovativo anexado
  Submetida --> Concluida: aceite e pagamento confirmados
  Pendente --> Em_atraso: prazo interno ultrapassado
  Em_execucao --> Bloqueada: falta de acesso ou de informação
  Bloqueada --> Em_execucao
  Concluida --> [*]
```

Os nomes do diagrama usam `_` por limitação de sintaxe Mermaid; os estados são os do briefing. Transições exatas por validar com a equipa.

### P06 Salários e obrigações de Segurança Social (DMR e declaração de remunerações)

- Objetivo: processar salários e cumprir as declarações mensais à AT (DMR) e à Segurança Social.
- Papéis: técnico de salários; CC; cliente (comunica faltas, admissões, saídas, variáveis).
- Entradas: dados de trabalhadores, contratos, assiduidade, variáveis do mês; admissões e cessações.
- Saídas: recibos de vencimento; declaração mensal de remunerações à AT; declaração de remunerações à Segurança Social; guias de pagamento; comunicações de admissão e cessação **[Prazos legais a confirmar]**.
- AS-IS [Hipótese]: cliente envia variáveis por email ou telefone; processamento num software de salários; controlo de "salários feitos / DMR / SS" em colunas do mapa mensal.
- Pontos de controlo: variáveis recebidas até à data interna; conferência de totais; submissões com comprovativo; guias enviadas.
- Riscos: admissão não comunicada a tempo; variáveis tardias; DMR e SS submetidas com valores divergentes; guias não pagas.
- Excel: colunas de salários no mapa mensal [Hipótese].
- TO-BE [Proposta]: obrigações DMR e Segurança Social geradas por M06 apenas para clientes com trabalhadores; pedido mensal de variáveis (M13, M14); células separadas em M05; tarefas recorrentes (M08); horas (M15) para medir o custo de salários por cliente (M16).

### P07 Fecho mensal

- Objetivo: declarar o período fechado, revisto e pronto para reporte.
- Papéis: técnico executa a checklist; CC aprova; gestor acompanha o progresso global.
- Entradas: estado de P02 a P06 para o período.
- Saídas: período fechado; reporte ao cliente quando contratado; pendentes transitados.
- AS-IS [Hipótese]: não existe fecho formal; o mês é considerado fechado quando as colunas do Excel estão preenchidas.
- Pontos de controlo: checklist completa; reconciliações aprovadas; obrigações do período submetidas; reabertura só com justificação.
- Riscos: alterações a períodos já declarados sem registo; períodos nunca formalmente fechados.
- Excel: progresso implícito no mapa mensal [Hipótese].
- TO-BE [Proposta]: M09 com checklist configurável por tipo de cliente, aprovação pelo CC e reabertura controlada com motivo e auditoria (M20); progresso por cliente e por carteira em M05 e M01.

```mermaid
flowchart TD
  A[Período aberto] --> B[Documentação completa? P02]
  B -- Não --> P[Pedido ao cliente M13]
  P --> B
  B -- Sim --> C[Lançamentos P03]
  C --> D[Reconciliações P04]
  D --> E[IVA e salários P05 P06]
  E --> F[Checklist de fecho M09]
  F --> G{CC aprova?}
  G -- Não --> C
  G -- Sim --> H[Período fechado]
  H --> R{Reabrir?}
  R -- Sim, com motivo auditado M20 --> C
```

### P08 Fecho anual (IES e Modelo 22)

- Objetivo: encerrar o exercício e submeter as declarações anuais (IES, Modelo 22 para IRC; Modelo 3 de IRS no caso de singulares com contabilidade, a confirmar) **[Prazos legais a confirmar]**.
- Papéis: técnico prepara; CC revê, assina e submete; gestor; cliente aprova contas quando aplicável.
- Entradas: 12 períodos fechados; inventários; mapas de ativos e depreciações; especializações; informação do cliente sobre o exercício.
- Saídas: demonstrações financeiras; declarações submetidas com comprovativo; dossier fiscal; guias de pagamento.
- AS-IS [Hipótese]: controlo numa folha separada ou nas últimas colunas do mapa mensal; pico de trabalho concentrado no mesmo período para todos os clientes.
- Pontos de controlo: todos os meses fechados; ajustamentos de fim de exercício revistos; aprovação do cliente; comprovativos.
- Riscos: acumulação de clientes no fim do prazo; falta de informação do cliente; dossier fiscal incompleto.
- Excel: folha de controlo anual [Hipótese].
- TO-BE [Proposta]: obrigações anuais no motor M06 e calendário M07; vista anual no M05 (colunas anuais); checklist de fecho anual em M09; planeamento de carga por técnico (M08, M18) para distribuir o pico; arquivo do dossier em M12 com retenção.

### P09 Contratos, avenças e cobrança

- Objetivo: faturar e cobrar honorários de acordo com o contrato e acompanhar dívidas.
- Papéis: gestor (preço e revisão); administrativo (emissão no software certificado e cobrança); cliente.
- Entradas: contrato; valor e periodicidade da avença; serviços extra.
- Saídas: faturas emitidas no software de faturação certificado; recebimentos; lista de dívida e ações de cobrança.
- AS-IS [Hipótese]: faturação no software certificado; controlo de quem pagou no Excel ou na própria aplicação de faturação; serviços extra nem sempre faturados.
- Pontos de controlo: avença revista periodicamente; extras registados; dívida vencida acompanhada.
- Riscos: trabalho extra não cobrado; clientes com dívida a receber serviços sem alerta; avenças desatualizadas face ao volume real.
- Excel: coluna de honorários ou ficheiro separado [Hipótese].
- TO-BE [Proposta]: M10 com contratos e versões de avença; M11 regista honorários devidos e recebidos, com referência ao número do documento emitido no software certificado (o ERP não emite faturas fiscais); alertas de dívida na ficha (M03) e no mapa (M05); rentabilidade cruzando avença e horas (M15, M16).

### P10 Gestão de acessos a portais

- Objetivo: garantir que o gabinete tem acesso legítimo e rastreável aos portais necessários (AT, Segurança Social Direta, faturação, bancos).
- Papéis: administrativo (pedido e registo); CC (uso); gestor (aprovação de acesso a credenciais sensíveis); cliente (concede acesso).
- Entradas: credenciais fornecidas pelo cliente ou representação/delegação nos portais quando existir esse mecanismo [Hipótese, a confirmar quais portais permitem].
- Saídas: acesso registado; responsável; data de validade ou revisão.
- AS-IS [Hipótese]: credenciais em `Acessos Clientes.xlsx`, partilhado na equipa, sem registo de quem consultou; senhas alteradas pelo cliente sem aviso.
- Pontos de controlo: quem tem acesso a que credencial; consulta registada; rotação ou revogação no fim do contrato.
- Riscos: fuga de credenciais (dados fiscais e bancários de terceiros); impossibilidade de submeter por senha alterada; ex-colaboradores com acesso; incumprimento do RGPD.
- Excel: `Acessos Clientes.xlsx` [Facto verificado: o nome do ficheiro consta do briefing; conteúdo não visto].
- TO-BE [Proposta]: M04 privilegia representação delegada oficial; quando for inevitável guardar segredos, usar solução especializada avaliada (cofre existente) antes de implementação própria; revelação controlada com MFA, motivo e registo (M20); estado "Bloqueada" em M05 quando o acesso falha; revogação no fim do contrato (M10).

### P11 Comunicação com clientes

- Objetivo: manter o cliente informado e obter respostas a tempo.
- Papéis: todos os internos; cliente.
- Entradas: pedidos, dúvidas, guias, avisos de prazo, reportes.
- Saídas: histórico de comunicações por cliente.
- AS-IS [Hipótese]: email pessoal de cada técnico, telefone e WhatsApp; histórico disperso; dependência da memória de quem acompanha o cliente.
- Pontos de controlo: pedido com data e resposta registada; comunicação de guias com prova de envio.
- Riscos: cliente alega não ter recebido a guia; saída de um colaborador leva o histórico; respostas fora de prazo.
- Excel: notas em colunas de observações [Hipótese].
- TO-BE [Proposta]: separador de comunicações na ficha 360 (M03); pedidos estruturados (M13) e portal (M14); modelos de mensagem em M22; integração de email ou WhatsApp em M21 por validar.

## 4. Matriz processos x módulos

| Processo | Módulos principais | Prioridade proposta |
|---|---|---|
| P01 Onboarding | M17, M02, M03, M06, M10, M13, M04 | P1 |
| P02 Recolha documental | M13, M12, M14, M05 | P1 |
| P03 Lançamento | M05, M08, M15, M21 | P2 |
| P04 Reconciliação | M09, M12, M21 | P2 |
| P05 IVA | M05, M06, M07, M12 | P0 |
| P06 Salários e SS | M05, M06, M13, M08 | P0 |
| P07 Fecho mensal | M09, M05, M20 | P1 |
| P08 Fecho anual | M06, M07, M09, M12 | P1 |
| P09 Avenças e cobrança | M10, M11, M16 | P1 |
| P10 Acessos | M04, M20, M18 | P0 |
| P11 Comunicação | M03, M13, M14, M21 | P2 |

[Proposta] P0 segue a prioridade do briefing: substituir primeiro os três Excel (acessos, controlo de clientes, mapa mensal), o que implica M02, M04 e M05 com o mínimo de M06 para gerar as colunas.

## 5. Onde o Excel entra hoje [Hipótese]

| Ficheiro | Uso provável | Substituição proposta |
|---|---|---|
| `controloClientes.xlsx` | Lista de clientes, dados fiscais, responsável, serviços, observações | M02 + M03, com import inicial (M02) e export (M19) |
| `Acessos Clientes.xlsx` | Credenciais de portais por cliente | M04 (ver P10); migração exige cuidado especial e não deve passar por canais inseguros |
| `mapa_mensal_conta...xlsx` | Grelha clientes x obrigações com estado mensal | M05 alimentado por M06 |

Tudo nesta tabela é hipótese até os ficheiros serem disponibilizados.

## 6. Guião de entrevistas de discovery

Formato sugerido: 45 a 60 minutos por pessoa, com partilha de ecrã do trabalho real (Excel e software usado). Pedir exemplos concretos do último mês. Não recolher credenciais nem dados de clientes durante a entrevista.

### 6.1 Contabilista certificado

1. Como decide hoje o enquadramento e a lista de obrigações de um cliente novo? Onde fica registado?
2. Que obrigações acompanha diretamente e quais delega? Quem submete efetivamente?
3. Que revisão faz antes de uma submissão? O que precisa de ver para aprovar?
4. Em que casos já houve submissões fora de prazo ou coimas? Qual foi a causa?
5. Como distingue hoje "preparada", "submetida", "aceite" e "paga"?
6. Quem deve validar as regras do motor de obrigações e como quer ser avisado de alterações legais?
7. Que evidências considera obrigatórias guardar por obrigação?
8. Como gostaria que fosse feita a reabertura de um período fechado?
9. Que procedimentos de identificação do cliente são feitos no onboarding?

### 6.2 Técnico de contabilidade

1. Mostre o mapa mensal: o que significa cada coluna, cor e marcação?
2. Quantos clientes acompanha e como decide por onde começar no mês?
3. Como sabe que falta documentação e como pede ao cliente? Quantas insistências são normais?
4. Que tarefas repete todos os meses para todos os clientes?
5. Onde perde mais tempo (procura de documentos, acessos, dúvidas, retrabalho)?
6. O que acontece quando um acesso a um portal deixa de funcionar?
7. Regista horas por cliente? Se não, estaria disposto e com que esforço máximo?
8. Que ações gostaria de fazer em lote (por exemplo, marcar várias submissões)?

### 6.3 Administrativo

1. Como chega a documentação dos clientes e onde é guardada?
2. Como é feito o onboarding administrativo de um cliente novo, passo a passo?
3. Como são emitidas as faturas de avença e quem controla os recebimentos?
4. Quem mantém o ficheiro de acessos e como são partilhadas as credenciais na equipa?
5. Que comunicações envia regularmente aos clientes (guias, lembretes, cobranças)?
6. Que relatórios ou listas produz para a gestão?

### 6.4 Gestor / sócio

1. Que perguntas quer ver respondidas num ecrã logo de manhã?
2. Como mede hoje a rentabilidade por cliente e a carga de cada pessoa?
3. Como são definidos e revistos os preços das avenças?
4. Que níveis de acesso cada função deve ter (clientes, honorários, acessos, relatórios)?
5. As carteiras seguem o escritório (Leiria, Linda-a-Velha, Viseu) ou a pessoa?
6. Que riscos de incumprimento mais o preocupam?
7. Qual o critério de sucesso do ERP nos primeiros três meses?
8. O CRM atual de leads está em uso? Deve continuar separado ou integrar o ERP?

### 6.5 Cliente (2 a 3 clientes representativos, com autorização)

1. Como prefere enviar documentos e receber pedidos?
2. Usaria um portal com login próprio? Com que frequência?
3. Que informação gostaria de ver sem ter de perguntar (estado do mês, guias, prazos)?
4. Já recebeu uma guia tarde ou deixou de pagar por falta de aviso?

### 6.6 Pedidos de material para a próxima fase

1. Cópias anonimizadas (ou com dados sintéticos) dos três ficheiros Excel, mantendo cabeçalhos, estados e fórmulas.
2. Lista de obrigações efetivamente acompanhadas, com quem as faz.
3. Nome do software de contabilidade, salários e faturação em uso.
4. Mockups preliminares do responsável.

## Decisões pendentes para o Luiz

1. Aprovar a lista de processos P01 a P11 como base para as entrevistas, ou acrescentar processos (por exemplo, consultoria e auditoria interna, que constam dos serviços do site).
2. Indicar quem é o contabilista certificado que valida o motor de obrigações (M06) e os prazos marcados **[Prazo legal a confirmar]**.
3. Autorizar o pedido dos três ficheiros Excel em versão anonimizada à equipa.
4. Confirmar se haverá entrevistas a clientes ou só à equipa interna na fase de discovery.
5. Confirmar a priorização proposta (P0: IVA, salários e SS, acessos, via M02, M04, M05 e M06 mínimo).
