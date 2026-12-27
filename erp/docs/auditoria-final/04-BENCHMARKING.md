# 04 - Benchmarking por módulo

Missão RD-EXCELLENCE-001 · Autor: Mockups (pesquisa de produto e design) · Consulta: 2026-12-20
Referências (`R01`...`R37`) com URL, contagens, nível e decisão: ver `05-MATRIZ-DE-REFERENCIAS.md`.
Sem redesenho, sem alterações à aplicação, sem commit. Pesquisa pública independente da sessão local de UX.

## 1. Conclusão

- **O ERP já faz o essencial que as referências lidas fazem** em pesquisa global, agrupamento do trabalho pessoal, ação em lote no Mapa, modais acessíveis e cofre com revelação justificada. A regra do anexo («se a solução atual for melhor, preservá-la») aplica-se à maioria dos módulos (decisão «Preservar» em 3.1, 3.2, 3.4, 3.9, 3.10, 3.12 e, em parte, 3.3, 3.13, 3.14).
- **Oportunidades concretas com evidência de nível B** (todas pequenas e reversíveis): resumo de erros em formulários (R06, R07, R08), filtros da Carteira refletidos no URL (R01), seleção em lote na Carteira reutilizando a barra do Mapa (R04), aviso de possível documento duplicado (R19) e rejeição de documento com motivo (R20).
- **O que esta pesquisa não consegue dizer:** não foi lido nenhum material do TaxDome (HTTP 403), nem de Financial Cents, Sage, Primavera ou PHC. Oito dos quinze módulos/temas ficam sem 3 fontes B (ver `05`, secção C). Karbon, Canopy e parte do portal só têm nível D e, isoladas, **não justificam alterações operacionais**.
- **Evidência observada (nível A): zero.** Tudo é leitura de documentação oficial. Não houve demonstração funcional nem avaliações independentes (nível C).

## 2. Método e limites

1. Percorri o anexo (secções 04 a 06) e fixei os módulos e as referências pedidas por módulo.
2. Li 37 páginas públicas (32 B, 5 D). Páginas que bloquearam o acesso ou ficaram sem conteúdo estão em `05`, secção B. Nada foi inferido dessas páginas.
3. Li o ERP atual só para saber o que já existe (`backoffice/app.js` 4962 linhas, `backoffice/perfis.js`, `worker/*.mjs`, `docs/auditoria-final/02`). Referências a código abaixo usam `ficheiro:linha` e foram vistas a 2026-12-20; o ERP pode ter mudado.
4. Não usei capturas nem conclusões do UX QA, exceto o inventário `02` (ecrãs e separadores).
5. Não verifiquei licenças: **nenhum código externo é proposto**. Só se adaptam padrões de comportamento à stack atual (JavaScript sem framework em `app.js`, Workers e D1).
6. «Complexidade» e «benefício» são juízos do autor, não medições.

## 3. Análise por módulo

Formato: **ERP hoje** (observado no código) · **Referências** · **Comparação** · **Prioridades para DEV** · **Decisão de reutilização**. Prioridade: **P1** fazer primeiro, **P2** a seguir, **P3** só se sobrar tempo ou o responsável pedir.

### 3.1 Painel operacional
- **ERP hoje:** indicadores ligam ao Mapa e aos pedidos filtrados (`app.js:2380`); KPI «Com impedimento» abre `#/s08-mapa-mensal?st=ad` (`app.js:878`); atalhos só para o que o perfil pode abrir (`app.js:281`).
- **Referências:** R11 Stripe (widgets personalizáveis, **5** secções de navegação), R02 Linear (agrupar por urgência), R14 Karbon (nível D). Faltam TaxDome e Karbon em nível B.
- **Comparação:** Stripe deixa personalizar o início; para um gabinete com poucos utilizadores e carga cognitiva baixa, isso acrescenta decisões sem benefício comprovado. O ERP já liga o indicador à lista filtrada, que é o padrão acionável relevante.
- **DEV:** nenhuma funcionalidade nova. A UX QA reporta «Em atraso 0 · 3 com prazo por validar» (documento `06`); não é questão de benchmark, mas de clareza de métrica. Se for tratada, a referência é R02 (mostrar secção só quando relevante).
- **Decisão:** **Preservar.** Rejeitar painel personalizável (R11).

### 3.2 O meu trabalho
- **ERP hoje:** filtros «Tudo», «Para fazer primeiro», «Em atraso», «Vence hoje», «Com impedimento», «A aguardar resposta», «Tarefas», «Próximos prazos», «Esta semana»... (`app.js:640`); **4** grupos: Em atraso, Com impedimento, Para decidir ou conferir, Por prazo (`app.js:702`).
- **Referências:** R02 Linear My Issues (**4** separadores, **8** categorias por foco, categorias vazias escondidas), R10 To Do My Day (repõe-se à noite). Karbon My Week e Asana My Tasks **não lidos**.
- **Comparação:** o agrupamento do ERP equivale ao do Linear em lógica (urgência primeiro). A ideia do To Do (lista nova por dia) não tem evidência de vantagem para obrigações com prazos mensais.
- **DEV (P3):** garantir que grupos sem itens não ocupam espaço (R02). Não há mais nada a adotar.
- **Decisão:** **Preservar.** Rejeitar «O meu dia» como lista separada (R10).

### 3.3 Carteira de clientes
- **ERP hoje:** pesquisa por nome ou NIF (comparação só com dígitos, `app.js:1081`); **6** filtros além do texto (estado, responsável CC, técnico TC, regime, tipo, serviço) e vista Ativos/Inativos (`app.js:1081`); sem seleção em lote (documento `02`); ação por linha em «⋯».
- **Referências:** R01 Linear Filters (**14** propriedades, filtros no URL), R04 Carbon (**3** variantes, barra de lote, overflow só com 3 ou mais ações), R12 Primer (**3** densidades), R14 Karbon (vistas por 4 dimensões, nível D). Faltam TaxDome, HubSpot e Salesforce.
- **Comparação:** o filtro e a pesquisa por NIF já superam o mínimo. Duas lacunas com evidência B: (a) estado dos filtros não partilhável por ligação (R01); (b) sem lote, o cenário «ausência de colaborador» (anexo, simulação 04) obriga a editar cliente a cliente. O Mapa já tem a barra de lote (`app.js:1493-1502`) e confirmação para 5 ou mais pedidos (`app.js:2640`).
- **DEV:**
  - **P2** Guardar os filtros da Carteira no hash da rota (`#/s04-clientes?...`), reutilizando o helper de URL e a persistência de sessão já existentes (`app.js:30-34`). **Antes**, confirmar se já persistem: não verifiquei.
  - **P2** Seleção múltipla + «Reatribuir responsável» na Carteira, **reutilizando** `renderBulk` do Mapa; seguir R04: ao selecionar, desativar ações por linha. Exige verificação de permissão no servidor (R35) e registo de auditoria.
  - **P3** Vistas guardadas (R03): exigiria tabela nova no D1; só se os filtros no URL não bastarem.
- **Decisão:** **Adaptar** R01 e R04 (regras); **Preservar** pesquisa e filtros atuais; **Rejeitar** densidade selecionável (R12, sem evidência de necessidade).

### 3.4 Ficha do cliente
- **ERP hoje:** 8 separadores (documento `02`); cartão «Dados gerais» com estado, «Cliente desde», primeiro/último mês e motivo de inativação (`app.js:1221`); cronologia que junta contactos (`app.js:3912`).
- **Referências:** R14 Karbon (cronologia de atividade, contactos partilhados; **D**), R05 GOV.UK (resumo antes de confirmar). TaxDome, Salesforce e HubSpot **não lidos**.
- **Comparação:** sem fonte B para o desenho da ficha. A cronologia existente cobre o conceito citado por Karbon, mas nível D não decide nada.
- **DEV (P3):** nenhuma. Se a inativação de cliente for mantida, aplicar o padrão «verificar antes de confirmar» (R05) ao último mês tratado e ao motivo, que já existem (`app.js:1221`).
- **Decisão:** **Preservar.** Lacuna de pesquisa declarada.

### 3.5 Obrigações fiscais
- **ERP hoje:** mapa mensal com tabela de ~1290 px num contentor com rolagem (documento `02`); regras em `docs/OBRIGACOES-REGRAS.md` e `worker/obrigacoes-regras.mjs`; estado «Com impedimento» com tipo e motivo (`app.js:156`); pedido ligado a obrigação deixa-a «Com impedimento» até validação (`app.js:2165`).
- **Referências:** R32 e R33 (AT, oficiais): Agenda Fiscal 2026; quadro declarativo com **24** linhas (IRS 10, IRS-IRC 2, IRS-IRC-IVA 2, IVA 6, IRC 1, IMI 1, Selo 1, IEC 1) e notas sobre dias úteis e despachos; R16 Karbon (recorrência, cópia do período anterior; D). **Sem leitura de Sage, Primavera, PHC, TaxDome ou Financial Cents.**
- **Comparação:** o ERP não pode ser avaliado contra o software de gabinete português com o que li. As fontes oficiais servem para **conferir** regras, não para as definir (anexo: regras fiscais só por fontes oficiais e validação profissional).
- **DEV (P1, verificação, não código):** conferir as linhas de `regras-fiscais` com as 24 linhas do quadro R33 e as notas a) a f) (dia útil seguinte). Resultado vai para `08`. Se houver divergência, **reportar ao responsável**, sem corrigir por suposição.
- **Decisão:** **Adotar R32 e R33 como fonte de conferência.** Sem decisões de produto.

### 3.6 Gestão de tarefas
- **ERP hoje:** lista e Kanban (`s11`, `s12`), detalhe de tarefa (`s13`), tarefas ligadas ao cronómetro (`app.js:439`). Sem prova nesta ronda de dependências entre tarefas ou comentários.
- **Referências:** R01 Linear (filtros no URL, `F`), R03 (vistas), R16 Karbon (modelos e automatismos; D), R20 Dext (fila «atribuídos a mim»). Asana e ClickUp **não lidos**; Linear «sub-issues/dependências» **não lido**.
- **Comparação:** a criação rápida, prioridades e dependências pedidas no anexo ficam **sem evidência B** para decidir. Só os filtros partilháveis (R01) estão suportados.
- **DEV:** **P2** o mesmo mecanismo de filtros no hash que na Carteira; **não** implementar dependências.
- **Decisão:** **Adaptar** R01. Pesquisa adicional necessária antes de qualquer dependência ou automatismo.

### 3.7 Documentação
- **ERP hoje:** envio em lote, cada ficheiro vai para o cliente e a pasta do nome (`app.js:2106`, `worker/documentos-nome.mjs`). Procurei «duplicad» e «rejeit» em `app.js` e `worker/documentos.mjs`: **sem resultados**, logo não verifiquei deteção de duplicados nem rejeição.
- **Referências:** R18 TOConline (pré-visualização à direita; filtros Mês/Ano/Tipo = **3**; campo Resumo), R19 Dext (duplicados: **4** condições gerais, hora a menos de 10 min em recibos), R20 Dext (aprovar/rejeitar; **14** campos editáveis), R21 Dext (regras por fornecedor; **7** campos). Hubdoc, TaxDome e Google Drive **não lidos**.
- **Comparação:** a deteção de duplicados do Dext usa campos extraídos por leitura automática; o RD não lê o conteúdo do documento. Aplicável só a metadados que o RD já tem (cliente, período, nome, tamanho).
- **DEV:**
  - **P2** Aviso (não bloqueio) ao enviar ficheiro com mesmo cliente + período + nome ou tamanho. Mostrar a lista e deixar continuar.
  - **P2** «Rejeitar com motivo» obrigatório e visível ao cliente (R20, R08 para a redação).
  - **P3** Filtro mês/ano/tipo e pré-visualização lateral, **se** ainda não existirem (R18); não verifiquei.
- **Decisão:** **Adaptar** R19 (só metadados) e R20; **Rejeitar** R21 (regras por fornecedor, fora do âmbito).

### 3.8 Pedidos de documentos
- **ERP hoje:** estados do pedido em modo real: aberto, recebido, validado, cancelado (**4**), com transições «Marcar como recebido», «Validar documentos», «Reabrir», «Cancelar pedido» (`app.js:3713`); pedido ligado a obrigação coloca-a em impedimento (`app.js:2165`). Texto de lembretes D+3 e D+6 existe no ecrã demonstrativo e marca «Envio simulado» (`app.js:2165`, `app.js:2173`); **não confirmei envio real**.
- **Referências:** R20 Dext (estados Pendente/Aprovado; rejeitado volta à caixa), R15 Karbon e R29 Canopy (ligação do ficheiro ao item, lembretes automáticos; ambos **D**), R16 Karbon (pedidos nascem no modelo do trabalho; D). TaxDome Requests e Financial Cents **não lidos** (403 / não pesquisado).
- **Comparação:** a única fonte B aplicável é R20. As características citadas por Karbon e Canopy (ligação automática ficheiro-item) são afirmações comerciais; sem outra fonte, **não** se adotam.
- **DEV:**
  - **P2** Estado individual por item pedido (hoje o estado é do pedido): **só** se a pesquisa adicional (TaxDome/Financial Cents) o confirmar; até lá, registar como lacuna.
  - **P2** Rejeição fundamentada de um ficheiro, comum com Documentação (3.7).
- **Decisão:** **Sem decisão** para o desenho completo; **Adaptar** só a rejeição com motivo.

### 3.9 Cofre de acessos
- **ERP hoje:** revelar exige motivo e palavra-passe do utilizador, válida 15 min na sessão (`app.js:2043`, `app.js:4648`); consulta rápida agrupada por plataforma com palavra-passe mascarada, ver e copiar (`app.js:2001`); estados «ativo», «a migrar para delegação», «revogado» (`app.js:3245`).
- **Referências:** R22 Bitwarden (re-pedido por item; «não é encriptação»), R24 Bitwarden (registo de eventos: visualização até **367** dias, exportação CSV/JSON; «Viewed item» auditado), R25 1Password (expiração de ligações, **5** valores). Dashlane **não lido** (403).
- **Comparação:** o ERP iguala o padrão (re-pedido + motivo) e acrescenta o motivo, que as páginas lidas não mencionam. O registo de revelação está em linha com R24.
- **DEV (P3):** confirmar que a **revelação** é registada na auditoria com utilizador, cliente e motivo, e que há exportação do registo (R24). Não verifiquei.
- **Decisão:** **Preservar.**

### 3.10 Comunicação
- **ERP hoje:** contactos por cliente com **4** tipos (nota, conversa, contacto, solicitação), **5** canais (telefone, email, presencial, portal, outro) e **3** estados (Aberto, Em curso, Resolvido) (`app.js:3714-3716`); entram na cronologia do cliente (`app.js:3912`).
- **Referências:** R30 Front (um responsável por conversa; comentários só visíveis à equipa; **20** artigos em «Work together»), R31 Intercom (fila «Unassigned»; atribuição em lote por atalho; **117** artigos), R14 Karbon (D). TaxDome **não lido**.
- **Comparação:** o ERP regista contactos, não faz correio partilhado; Front e Intercom resolvem outro problema (caixa de entrada). Só se transfere a ideia de responsável único e de «sem responsável».
- **DEV (P3):** filtro «Sem responsável» nos contactos, se houver volume. Sem integração de email.
- **Decisão:** **Preservar**; **Adaptar** só o filtro (R31).

### 3.11 Portal do cliente
- **ERP hoje:** ecrãs `s28` a `s32`; `worker/portal.mjs` (219 linhas); **não inspecionado em navegador** (documento `02`: sem conta de portal nas contas de ensaio).
- **Referências:** R15 Karbon (ligação mágica sem palavra-passe, **4** idiomas, 2FA opcional; D), R29 Canopy (D), R18 TOConline (apenas arquivo). TaxDome **não lido** (403).
- **Comparação:** só nível D para o portal. A ligação mágica é uma decisão de **segurança** que o anexo manda não alterar sem aprovação (secção 13): não proponho adotar.
- **DEV:** nenhuma alteração por benchmarking. Pedido à UX/Integração QA: verificar o portal a 360, 390, 430 e 768 px e o isolamento entre clientes (R35) antes de qualquer melhoria.
- **Decisão:** **Sem decisão** (evidência insuficiente). Lacuna principal da pesquisa.

### 3.12 Gestão de horas
- **ERP hoje:** cronómetro global na barra do topo com painel flutuante (`app.js:376-384`), tarefas associáveis do cliente escolhido (`app.js:439`), horas com precisão (suite `horas-precisas-ui.test.mjs`), ecrã `s19`.
- **Referências:** R26 Toggl (modo manual com `M`; fim depois do início), R27 Toggl (edição em linha, lote de **4** campos, exportação PDF/CSV/Excel), R28 Clockify (só índice), R17 Karbon (D). Harvest **não lido** (403).
- **Comparação:** o cronómetro com associação a tarefa já cobre o essencial. Lacunas possíveis: correção em linha por período, e validação fim > início (R26). Não verifiquei nenhuma das duas no ERP.
- **DEV:** **P3** confirmar validação fim > início no registo manual; **P3** correção em linha na consulta por período.
- **Decisão:** **Preservar**; **Adaptar** R26/R27 se a verificação mostrar falta.

### 3.13 Utilizadores e permissões
- **ERP hoje:** separadores Utilizadores, Desativadas e Cargos e permissões (documento `02`); cargos e permissões em `worker/perfis.mjs`, `worker/permissoes.mjs`, `worker/cargos.mjs`; auditoria (`worker/auditoria.mjs`).
- **Referências:** R35 OWASP Authorization (**11** cabeçalhos; «validar permissões em cada pedido»; «nunca confiar em controlos do cliente»), R34 GitHub (**7** papéis de organização; auditoria só para owners; owners não menos de dois), R23 Bitwarden (**3** papéis; custom com **14** permissões), R36 OWASP Sessões (≥64 bits; durações **não verificadas**), R37 Entra (parcial). Google Workspace e Slack **não lidos**.
- **Comparação:** a UX QA reporta que o perfil «sem edição» vê um formulário editável e o servidor aceita guardar (documento `06`, UX-001). R35 diz que o servidor decide, nunca a interface: é um desvio concreto face à referência.
- **DEV:**
  - **P1** Verificação de permissão **no servidor** em guardar cliente (R35), com teste de regressão por perfil; a interface deve apenas refletir essa decisão.
  - **P2** Garantir pelo menos dois administradores ativos como aviso (R34; fonte: página «Roles in an organization»).
  - **P3** Durações de sessão: sem decisão nova; seguir a decisão já tomada do projeto.
- **Decisão:** **Adotar** R35 como critério; **Preservar** modelo de cargos (R23/R34 não o contradizem).

### 3.14 Formulários, erros e modais (transversal)
- **ERP hoje:** modal com `role="dialog"`, `aria-modal`, `aria-labelledby`, ciclo de foco com Tab/Shift+Tab e devolução do foco ao invocador (`app.js:229-249`); 35 usos de `role="alert"`; 10 de `aria-invalid`; wizard de novo cliente com passo «Revisão» no ecrã demonstrativo (`app.js:1114`).
- **Referências:** R06 W3C (**4** técnicas; **4** regras da lista de erros), R07 e R08 GOV.UK (resumo de erros com foco, ligações, texto igual; **6** coisas a evitar), R09 APG (**3** interações), R05 GOV.UK check-answers, R13 Primer (**5** elementos de estado vazio).
- **Comparação:** modais e estados vazios já cumprem R09 e R13 (**Preservar**). Não encontrei resumo de erros no topo do formulário com ligações aos campos; a verificação foi por pesquisa de texto e **não** por teste em navegador.
- **DEV:**
  - **P1** Resumo de erros no topo dos formulários principais (cliente, pedido, tarefa): título fixo, ligação a cada campo, foco no resumo, texto igual ao da mensagem junto ao campo, valores preservados (R06, R07, R08). Reutilizar `role="alert"` e `aria-describedby` existentes.
  - **P2** Rever textos de erro contra a lista de evitar de R08 (por favor, desculpe, «inválido», «proibido»).
  - **P3** «Verificar antes de confirmar» (R05) só em ações críticas (inativar cliente).
- **Decisão:** **Adotar** R06, R07, R08; **Adaptar** R05; **Preservar** R09 e R13.

## 4. Prioridades concretas para DEV (consolidado)

| # | Prio | Mudança mínima | Módulo | Referências B | Componente já existente | Risco | Teste |
|---|---|---|---|---|---|---|---|
| 1 | P1 | Recusar no servidor o guardar de cliente sem permissão de edição | Utilizadores (3.13) | R35 | Verificação de permissão do servidor | Baixo | Teste por perfil (AF2) a devolver 403 |
| 2 | P1 | Resumo de erros no topo de formulários | Transversal (3.14) | R06, R07, R08 | `role="alert"`, `aria-describedby` | Baixo | Teste com leitor de ecrã e teclado |
| 3 | P1 | Conferir regras fiscais com o quadro oficial (24 linhas) | Obrigações (3.5) | R32, R33 | `OBRIGACOES-REGRAS.md`, `regras-fiscais.test.mjs` | Nenhum no código | Registo das divergências em `08` |
| 4 | P2 | Filtros no hash da rota (Carteira e Tarefas) | Carteira, Tarefas | R01 | Persistência de sessão (`app.js:30`) | Baixo | Recarregar e partilhar ligação |
| 5 | P2 | Seleção múltipla e «Reatribuir responsável» na Carteira | Carteira | R04 | `renderBulk` do Mapa | Médio (permissões, auditoria) | Teste de lote com perfil sem edição |
| 6 | P2 | Aviso de possível duplicado no envio | Documentação | R19 | Nome padronizado (`documentos-nome.mjs`) | Baixo | Mesmo ficheiro enviado duas vezes |
| 7 | P2 | Rejeição de documento com motivo visível ao cliente | Documentação, Pedidos | R20, R08 | Transições de estado (`app.js:3713`) | Médio (estado novo) | Fluxo rejeitar-reenviar-validar |
| 8 | P3 | Esconder grupos vazios em «O meu trabalho» | O meu trabalho | R02 | `GRUPOS` (`app.js:702`) | Baixo | Captura com e sem itens |
| 9 | P3 | Confirmação para ações críticas | Ficha | R05 | `confirmModal` | Baixo | Inativar com e sem confirmar |
| 10 | P3 | Registo/exportação da revelação do cofre | Cofre | R24 | Auditoria | Baixo | Revelar e consultar o registo |

**Não fazer** (evidência insuficiente ou contrária ao âmbito): painel personalizável (R11), «O meu dia» (R10), regras por fornecedor (R21), vistas guardadas (R03), densidade selecionável (R12), ligação mágica no portal (R15), integração de correio (R30/R31), dependências de tarefas (sem fonte B lida).

## 5. Decisões de reutilização

| Tema | Reutilizar do ERP | Adaptar de referência | Rejeitar |
|---|---|---|---|
| Pesquisa global | Ctrl K (`app.js:3014`), pesquisa por NIF (`app.js:1081`) | — | Atalhos fixos do Stripe |
| Lote | `renderBulk` e `confirmModal` do Mapa | Regras de R04 | Novo componente de tabela |
| Modais | `openLayer` (`app.js:233`) | — | Biblioteca externa |
| Erros | `role="alert"`, `aria-describedby` | R06, R07, R08 | — |
| Estados vazios | `vazio()` | R13 como lista de verificação | — |
| Filtros | Helper de URL e sessão | R01 | Vistas guardadas por agora |
| Documentos | Nomeação padronizada | R19 (metadados), R20 (motivo) | R21 |
| Tecnologias | JS sem framework, Workers, D1 | — | React/Radix/shadcn/TanStack/React Aria: **não pesquisados** nesta ronda, **sem licenças verificadas**, **nenhuma proposta** |

## 6. Lacunas e trabalho seguinte (sem alterar código)

1. **TaxDome** não lido (403 nas 3 tentativas); é o principal concorrente do anexo. Tentar com navegador autenticado ou demonstração do produto para obter nível A.
2. **Software português** (Sage, Primavera, PHC, TOConline portal) e **Financial Cents**: não lidos. Sem eles, «Obrigações fiscais» e «Pedidos de documentos» ficam sem 3 fontes B.
3. **Portal do cliente** só com nível D e não inspecionado no ERP. Prioridade para a próxima ronda.
4. **Asana, ClickUp, Linear (dependências), Microsoft To Do (restante), Harvest, Dashlane, Google Workspace, Slack**: não lidos.
5. **Sem nível A ou C** em todo o documento. Qualquer decisão operacional deve ser confirmada por teste com utilizadores do gabinete.
6. As afirmações «o ERP já tem X» baseiam-se em pesquisa de texto no código, não em execução. A UX QA e a Integração QA devem confirmar antes de fechar.
7. **Dependem do responsável pelo produto:** adotar ou não ligação mágica no portal; dependências de tarefas; vistas guardadas; reatribuição em lote da Carteira.
